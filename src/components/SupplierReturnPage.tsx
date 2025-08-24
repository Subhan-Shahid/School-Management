import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { getInventory } from '@/utils/inventoryService';
import { returnService } from '@/services/returnService';

interface Props { isUrdu: boolean }

interface Supplier {
  _id: string;
  name: string;
}

interface PurchaseItem {
  _id: string;
  medicineName: string;
  medicine: string;
  quantity: number;
  packQuantity: number;
  totalItems: number;
  buyPricePerUnit: number;
}

interface Purchase {
  _id: string;
  purchaseDate: string;
  items: PurchaseItem[];
}

const SupplierReturnPage: React.FC<Props> = ({ isUrdu }) => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);
  const [selection, setSelection] = useState<Record<string, number>>({});
  const { toast } = useToast();

  // load suppliers
  useEffect(()=>{
    fetch('http://localhost:5000/api/suppliers').then(r=>r.json()).then(setSuppliers).catch(()=>{});
  },[]);

  // load purchases when supplier selected (with fallback to Add-Stock by supplier)
  useEffect(()=>{
    if(!supplierId) return;
    (async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/purchases?supplier=${supplierId}`);
        if (res.ok) {
          const list = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            setPurchases(list);
            return;
          }
        }
      } catch {}

      // Fallback: use approved Add-Stock records for this supplier
      try {
        const asRes = await fetch(`http://localhost:5000/api/add-stock/by-supplier/${supplierId}`);
        if (asRes.ok) {
          const records = await asRes.json();
          const mapped: Purchase[] = (records || []).map((r: any) => {
            // derive per-unit buy price
            const packQty = r.packQuantity || (r.totalItems && r.quantity ? Math.round(r.totalItems / r.quantity) : 1);
            const unitBuy = r.unitBuyPrice ?? (r.buyPricePerPack && packQty ? r.buyPricePerPack / packQty : 0);
            return {
              _id: r._id,
              purchaseDate: r.date || r.createdAt || r.updatedAt || new Date().toISOString(),
              items: [{
                _id: r._id,
                medicineName: r.itemName || r.medicine?.name || r.name || 'Item',
                medicine: r.medicine?._id || r.inventoryId || '',
                quantity: r.quantity || 0,
                packQuantity: packQty,
                totalItems: r.totalItems ?? ((r.quantity || 0) * (packQty || 1)),
                buyPricePerUnit: unitBuy || 0,
              }],
            } as Purchase;
          });
          setPurchases(mapped);
        }
      } catch {}
    })();
  },[supplierId]);

  const refund = () => {
    if(!selectedPurchase) return 0;
    return Object.entries(selection).reduce((sum,[id,qty])=>{
      const item= selectedPurchase.items.find(i=>i._id===id);
      return sum + (item? qty*item.buyPricePerUnit:0);
    },0);
  };

  const processReturn = async () => {
    if(!selectedPurchase) return;
    const items = Object.entries(selection)
      .filter(([, q]) => q > 0)
      .map(([purchaseItemId, quantity]) => ({ purchaseItemId, quantity }));
    if(items.length===0) return;

    // --- Send to backend ---
    try {
      await fetch('http://localhost:5000/api/supplier-returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purchaseId: selectedPurchase._id, items }),
      });
    } catch (err) {
      console.error('Failed to record supplier return on server', err);
    }

    // local inventory fallback / optimistic update
    const inventory = await getInventory();
    items.forEach(({ purchaseItemId, quantity }) => {
      const purchaseItem = selectedPurchase.items.find(i => i._id === purchaseItemId);
      if (!purchaseItem) return;
      const idx = inventory.findIndex((inv: any) => inv.name === purchaseItem.medicineName);
      if(idx>=0){
        inventory[idx].stock = Math.max(0, (inventory[idx].stock || 0) - quantity);
      }
    });
    localStorage.setItem('pharmacy_inventory',JSON.stringify(inventory));

    returnService.addReturn({
      type:'supplier',
      medicineId:'bulk',
      medicineName:'supplier bulk',
      quantity:refund(),
      reason:'Supplier return',
      reasonCategory:'other',
      processedBy:'admin'
    });
    window.dispatchEvent(new Event('inventoryUpdated'));
    window.dispatchEvent(new Event('supplierUpdated'));
    window.dispatchEvent(new Event('returnProcessed'));
    window.dispatchEvent(new Event('storage'));
    toast({title:'Supplier return processed',description:`Refund ${refund()}`});
    setSupplierId('');
    setSelectedPurchase(null);
    setPurchases([]);
    setSelection({});
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Select Supplier</CardTitle></CardHeader>
        <CardContent>
          <Select value={supplierId} onValueChange={setSupplierId}>
            <SelectTrigger className="w-60"><SelectValue placeholder="Supplier"/></SelectTrigger>
            <SelectContent>
              {suppliers.map(s=><SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {supplierId && !selectedPurchase && (
        <Card>
          <CardHeader><CardTitle>Purchases</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="min-w-full text-sm border"><thead><tr><th className="border px-2">Date</th><th className="border px-2">Purchase ID</th><th className="border px-2"></th></tr></thead><tbody>
              {purchases.map(p=>(
                <tr key={p._id} className="odd:bg-gray-50"><td className="border px-2">{new Date(p.purchaseDate).toLocaleDateString()}</td><td className="border px-2">{p._id}</td><td className="border px-2"><Button size="sm" onClick={async()=>{
                  try{
                    const res=await fetch(`http://localhost:5000/api/purchases/${p._id}`);
                    let full= res.ok? await res.json(): p;
                    if(!full.items){
                      full = { ...full, items: [{
                        _id: full._id,
                        medicineName: full.medicineName || full.name || 'Medicine',
                        totalItems: full.totalItems || full.quantity || 0,
                        buyPricePerUnit: full.buyPricePerUnit || full.unitBuyPrice || 0,
                      }]};
                    }
                    setSelectedPurchase(full);
                  }catch{setSelectedPurchase(p);} }}>Select</Button></td></tr>
              ))}
            </tbody></table>
          </CardContent>
        </Card>
      )}

      {selectedPurchase && (
        <Card>
          <CardHeader><CardTitle>Return Items</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto space-y-4">
            <table className="min-w-full text-sm border"><thead><tr><th className="border px-2">Product</th><th className="border px-2">Qty Purchased</th><th className="border px-2">Buy Price</th><th className="border px-2">Qty Return</th></tr></thead><tbody>
              {selectedPurchase.items?.length ? selectedPurchase.items.map(it=>(
                <tr key={it._id} className="odd:bg-gray-50"><td className="border px-2">{it.medicineName}</td><td className="border px-2 text-center">{it.totalItems}</td><td className="border px-2 text-right">{it.buyPricePerUnit}</td><td className="border px-2"><Input type="number" className="w-24" min={0} max={it.totalItems} value={selection[it._id]||0} onChange={e=>setSelection({...selection,[it._id]:Number(e.target.value)})}/></td></tr>
              )) : <tr><td colSpan={4} className="text-center p-4">No item list available</td></tr>}
            </tbody></table>
            <div className="flex justify-between items-center pt-4"><p>Refund: {refund()}</p><div className="space-x-2"><Button variant="outline" onClick={()=>setSelectedPurchase(null)}>Back</Button><Button onClick={processReturn} disabled={refund()<=0}>Process Return</Button></div></div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
export default SupplierReturnPage; 