import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getInventory, updateItemUnits } from '@/utils/inventoryService';
import { returnService, ReturnReason } from '@/services/returnService';

interface CustomerReturnPageProps {
  isUrdu: boolean;
}

interface SaleItem {
  _id: string;
  medicineId: string;
  medicineName: string;
  quantity: number;
  price: number; // price per unit
}

interface SaleRecord {
  _id: string;
  customerName?: string;
  customerId?: string;
  date: string;
  totalAmount: number;
  items: SaleItem[];
  paymentMethod?: 'cash' | 'credit';
}

const RETURN_WINDOW_DAYS = 14;

const reasonOptions: { value: ReturnReason; label: string }[] = [
  { value: 'expired', label: 'Expired' },
  { value: 'wrong-item', label: 'Wrong Item' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'other', label: 'Other' },
];

const CustomerReturnPage: React.FC<CustomerReturnPageProps> = ({ isUrdu }) => {
  /* ------------------------- search state ------------------------- */
  const [invoiceId, setInvoiceId] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const [dateRange, setDateRange] = useState({ from: today, to: today });
  const [searchResults, setSearchResults] = useState<SaleRecord[]>([]);
  const [selectedSale, setSelectedSale] = useState<SaleRecord | null>(null);
  const { toast } = useToast();

  /* --------------------- item selection state --------------------- */
  type SelectedItem = {
    saleItemId: string;
    qtyReturn: number;
    reason: ReturnReason;
  };
  const [selection, setSelection] = useState<SelectedItem[]>([]);

  /* ------------------------ helpers ------------------------ */
  const inWindow = (saleDate: string) => {
    const diff = Date.now() - new Date(saleDate).getTime();
    return diff <= RETURN_WINDOW_DAYS * 864e5;
  };

  const findSelected = (id: string) => selection.find((s) => s.saleItemId === id);

  const updateSelection = (id: string, patch: Partial<SelectedItem>) => {
    setSelection((prev) => {
      const existing = prev.find((s) => s.saleItemId === id);
      if (existing) {
        return prev.map((s) => (s.saleItemId === id ? { ...s, ...patch } : s));
      }
      return [...prev, { saleItemId: id, qtyReturn: 0, reason: 'other', ...patch }];
    });
  };

  const refundAmount = () => {
    if (!selectedSale) return 0;
    return selection.reduce((sum, sel) => {
      const item = selectedSale.items.find((i) => i._id === sel.saleItemId);
      if (!item) return sum;
      return sum + sel.qtyReturn * item.price;
    }, 0);
  };

  /* ------------------------- search logic ------------------------- */
  const sameDay = (d1: Date, d2: Date) => {
    return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
  };

  const inRange = (d: Date) => {
    const start = new Date(dateRange.from);
    const end = new Date(dateRange.to);
    // clear time for comparison
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return d >= start && d <= end;
  };

  const handleRefresh = () => {
    searchSales();
    setSelectedSale(null);
    setSelection([]);
  };

  const searchSales = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/sales');
      if (!res.ok) throw new Error('Network');
      let data: SaleRecord[] = await res.json();

      if (invoiceId.trim()) {
        data = data.filter((s) => s._id.toLowerCase().includes(invoiceId.trim().toLowerCase()));
      }
      if (customerQuery.trim()) {
        const q = customerQuery.trim().toLowerCase();
        data = data.filter((s) => `${s.customerName || ''}`.toLowerCase().includes(q) || `${s.customerId || ''}`.toLowerCase().includes(q));
      }
      if (dateRange.from && dateRange.to) {
        data = data.filter((s) => inRange(new Date(s.date)));
      }

      setSearchResults(data);
    } catch (err) {
      toast({ title: 'Search failed', description: 'Could not fetch sales', variant: 'destructive' });
    }
  };

  /* ---------------------- process return ---------------------- */
  const processReturn = async () => {
    if (!selectedSale) return;
    const itemsToReturn = selection.filter((s) => s.qtyReturn > 0);
    if (itemsToReturn.length === 0) return;

    // --- Backend return processing ---
    try {
      // 1. Call backend /api/returns to handle sale, aggregates, inventory, customer profile
      try {
        await fetch('http://localhost:5000/api/returns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            saleId: selectedSale._id,
            items: itemsToReturn.map((it) => ({ saleItemId: it.saleItemId, quantity: it.qtyReturn, reason: it.reason }))
          })
        });
      } catch (err) {
        console.error('Failed to record return on server', err);
      }

      // 2. Still patch AddStock in backend to keep totals in sync (idempotent)
      await Promise.all(itemsToReturn.map(async (sel) => {
        const saleItem = selectedSale.items.find((i) => i._id === sel.saleItemId);
        if (!saleItem) return;
        try {
          await updateItemUnits(String(saleItem.medicineId), sel.qtyReturn);
        } catch (err) {
          console.error('Inventory update failed', err);
        }
      }));
    } catch (err) {
      console.error('Bulk inventory adjustment failed', err);
    }

    // --- Notify backend of the return to adjust sale + summary ---
    try {
      await fetch('http://localhost:5000/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          saleId: selectedSale._id,
          items: itemsToReturn.map((it) => ({
            saleItemId: it.saleItemId,
            quantity: it.qtyReturn,
            reason: it.reason,
          })),
        }),
      });
    } catch (err) {
      console.error('Failed to record return on server', err);
    }

    // LocalStorage fallback still kept for offline/dev mode
    const inventory = await getInventory();
    itemsToReturn.forEach((sel) => {
      const saleItem = selectedSale.items.find((i) => i._id === sel.saleItemId);
      if (!saleItem) return;
      const invIdx = inventory.findIndex((it: any) => String(it.id) === String(saleItem.medicineId));
      if (invIdx >= 0) {
        inventory[invIdx].stock = (inventory[invIdx].stock || 0) + sel.qtyReturn;
      }
    });
    localStorage.setItem('pharmacy_inventory', JSON.stringify(inventory));

    // Record return locally
    itemsToReturn.forEach((sel) => {
      returnService.addReturn({
        type: 'customer',
        medicineId: sel.saleItemId,
        medicineName: selectedSale.items.find((i) => i._id === sel.saleItemId)?.medicineName || '',
        quantity: sel.qtyReturn,
        reason: reasonOptions.find((r) => r.value === sel.reason)?.label || '',
        reasonCategory: sel.reason,
        processedBy: 'admin',
      });
    });

    /* ----------- adjust cached sales & customer credit ---------- */
    try {
      const salesLS = JSON.parse(localStorage.getItem('pharmacy_sales') || '[]');
      const idx = salesLS.findIndex((s: any) => s._id === selectedSale._id);
      if (idx >= 0) {
        const saleRec = salesLS[idx];
        // decrement totals per return
        saleRec.items = saleRec.items.map((it: any) => {
          const sel = itemsToReturn.find((s) => s.saleItemId === it._id);
          if (sel) {
            it.quantity -= sel.qtyReturn;
          }
          return it;
        });
        saleRec.totalAmount -= refundAmount();
        if (saleRec.totalAmount < 0) saleRec.totalAmount = 0;
        salesLS[idx] = saleRec;
        localStorage.setItem('pharmacy_sales', JSON.stringify(salesLS));
      }

      // update customer credit if needed
      if (selectedSale.paymentMethod === 'credit' && selectedSale.customerId) {
        const customersLS = JSON.parse(localStorage.getItem('pharmacy_customers') || '[]');
        const cIdx = customersLS.findIndex((c: any) => c._id === selectedSale.customerId);
        if (cIdx >= 0) {
          customersLS[cIdx].totalPurchases -= refundAmount();
          if (customersLS[cIdx].totalPurchases < 0) customersLS[cIdx].totalPurchases = 0;
          localStorage.setItem('pharmacy_customers', JSON.stringify(customersLS));
        }
      }
    } catch (err) {
      console.error('Failed adjusting local sales/customer cache', err);
    }

    // notify other pages/widgets
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('returnProcessed'));
    window.dispatchEvent(new Event('inventoryUpdated'));
  window.dispatchEvent(new Event('customerUpdated'));

    toast({ title: 'Return processed', description: `Refund PKR ${refundAmount().toLocaleString()}` });
    // reset flow
    setSelectedSale(null);
    setSelection([]);
  };

  /* ------------------------- rendering ------------------------- */
  const t = {
    search: 'Search',
    invoice: 'Invoice ID',
    customer: 'Customer',
    from: 'From',
    to: 'To',
    select: 'Select',
    reason: 'Reason',
    qtyReturn: 'Qty to return',
    refund: 'Refund',
    process: 'Process Return',
    outOfWindow: 'Return period expired',
  };

  return (
    <div className="p-6 space-y-6">
      {/* Search Form */}
      <Card>
        <CardHeader>
          <CardTitle>{t.search}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="space-y-1">
            <Label>{t.invoice}</Label>
            <Input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t.customer}</Label>
            <Input value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t.from}</Label>
            <Input type="date" value={dateRange.from} onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>{t.to}</Label>
            <Input type="date" value={dateRange.to} onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })} />
          </div>
          <div className="flex gap-2 mt-6">
            <Button onClick={searchSales}>{t.search}</Button>
            <Button variant="outline" onClick={handleRefresh} title="Refresh">
              <RefreshCw size={16} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Search Results */}
      {searchResults.length > 0 && !selectedSale && (
        <Card>
          <CardHeader>
            <CardTitle>Results</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="min-w-full text-sm border">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border px-2 py-1">Invoice</th>
                  <th className="border px-2 py-1">Customer</th>
                  <th className="border px-2 py-1">Date</th>
                  <th className="border px-2 py-1">Total</th>
                  <th className="border px-2 py-1"></th>
                </tr>
              </thead>
              <tbody>
                {searchResults.map((s) => (
                  <tr key={s._id} className="odd:bg-gray-50">
                    <td className="border px-2 py-1 whitespace-nowrap">{s._id}</td>
                    <td className="border px-2 py-1 whitespace-nowrap">{s.customerName || s.customerId}</td>
                    <td className="border px-2 py-1 whitespace-nowrap">{new Date(s.date).toLocaleDateString()}</td>
                    <td className="border px-2 py-1 text-right">{s.totalAmount.toLocaleString()}</td>
                    <td className="border px-2 py-1 text-center">
                      <Button size="sm" onClick={() => setSelectedSale(s)}>{t.select}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Sale & Return UI */}
      {selectedSale && (
        <div className="space-y-6">
          {/* Overview */}
          <Card>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:justify-between gap-4">
              <div>
                <p>Invoice: <span className="font-semibold">{selectedSale._id}</span></p>
                <p>Customer: <span className="font-semibold">{selectedSale.customerName || selectedSale.customerId}</span></p>
                <p>Date: {new Date(selectedSale.date).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <p>Original Total: PKR {selectedSale.totalAmount.toLocaleString()}</p>
                {!inWindow(selectedSale.date) && (
                  <p className="text-red-600 font-semibold">{t.outOfWindow}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Items table */}
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="min-w-full text-sm border">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border px-2 py-1">Product</th>
                    <th className="border px-2 py-1">Qty Purchased</th>
                    <th className="border px-2 py-1">Unit Price</th>
                    <th className="border px-2 py-1">{t.qtyReturn}</th>
                    <th className="border px-2 py-1">{t.reason}</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSale.items.map((it) => {
                    const sel = findSelected(it._id);
                    return (
                      <tr key={it._id} className="odd:bg-gray-50">
                        <td className="border px-2 py-1 whitespace-nowrap">{it.medicineName}</td>
                        <td className="border px-2 py-1 text-center">{it.quantity}</td>
                        <td className="border px-2 py-1 text-right">{it.price.toLocaleString()}</td>
                        <td className="border px-2 py-1">
                          <Input
                            type="number"
                            className="w-24"
                            min={0}
                            max={it.quantity}
                            value={sel?.qtyReturn ?? 0}
                            disabled={!inWindow(selectedSale.date)}
                            onChange={(e) => updateSelection(it._id, { qtyReturn: Number(e.target.value) })}
                          />
                        </td>
                        <td className="border px-2 py-1">
                          <Select
                            disabled={!inWindow(selectedSale.date)}
                            value={sel?.reason ?? 'other'}
                            onValueChange={(v) => updateSelection(it._id, { reason: v as ReturnReason })}
                          >
                            <SelectTrigger className="w-40">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {reasonOptions.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Summary & action */}
          <Card>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:justify-between items-center gap-4">
              <p className="text-lg font-semibold">Refund: PKR {refundAmount().toLocaleString()}</p>
              <div className="space-x-2">
                <Button variant="outline" onClick={() => { setSelectedSale(null); setSelection([]); }}>Back</Button>
                <Button onClick={processReturn} disabled={refundAmount() <= 0 || !inWindow(selectedSale.date)}>
                  {t.process}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default CustomerReturnPage;
