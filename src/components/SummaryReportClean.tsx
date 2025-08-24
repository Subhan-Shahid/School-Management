import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Download, Filter, Printer } from 'lucide-react';
import { getTotalInventory, getLowStockItems, getOutOfStockItems } from '@/utils/dashboardService';
import { getInventory } from '@/utils/inventoryService';
import { reportExporter } from '@/utils/reportExporter';
import { useSettings } from '@/contexts/SettingsContext';

interface KPIValues {
  totalSales: number;
  totalPurchases: number;
  totalExpenses: number;
  totalProfit: number;
  // New metrics
  cashSales: number;
  creditSales: number;
  monthSales: number;
  totalInventory: number;
  lowStock: number;
  outOfStock: number;
  totalStockValue: number;
}

// Overview counters (non-currency)
interface OverviewCounters {
  totalItemsSold: number;
  activeCustomers: number;
  cashCustomers: number;
  creditCustomers: number;
}

interface SummaryReportProps {
  isUrdu: boolean;
}

// Small helper to fetch an endpoint and gracefully fall back to localStorage
async function fetchOrCache(urls: string | string[], localKey: string): Promise<any[]> {
  const list = Array.isArray(urls) ? urls : [urls];
  for (const url of list) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length === 0) {
          // fallback to localStorage if remote returns empty array
          try {
            return JSON.parse(localStorage.getItem(localKey) || '[]');
          } catch {
            return [];
          }
        }
        return Array.isArray(data) ? data : [];
      }
    } catch {
      /* ignore */
    }
  }
  // fallback
  try {
    return JSON.parse(localStorage.getItem(localKey) || '[]');
  } catch {
    return [];
  }
}

const SummaryReportClean: React.FC<SummaryReportProps> = ({ isUrdu }) => {
  const salesRef = useRef<HTMLDivElement>(null);
  const purchaseRef = useRef<HTMLDivElement>(null);
  const expenseRef = useRef<HTMLDivElement>(null);

  const printDiv = (ref: React.RefObject<HTMLDivElement>) => {
    if (!ref.current) return;
    const html = ref.current.innerHTML;
    const w = window.open('', '_blank', 'width=900,height=600');
    if (!w) return;
    const head = `<!DOCTYPE html><html><head><title>${t.title}</title>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" />
      <style>@media print{body{margin:0}}</style>
    </head>`;
    const hint = `<div style="position:sticky;top:0;background:#f8fafc;border-bottom:1px solid #e5e7eb;padding:8px 12px;font:14px system-ui;color:#334155">
      Press Ctrl+P to print. Close this tab when done.
    </div>`;
    w.document.write(`${head}<body class="p-4">${hint}${html}</body></html>`);
    w.document.close();
  };
  const reportRef = useRef<HTMLDivElement>(null);
  const { settings } = useSettings();

  // Non-currency counters used for widgets
  const [overview, setOverview] = useState<OverviewCounters>({
    totalItemsSold: 0,
    activeCustomers: 0,
    cashCustomers: 0,
    creditCustomers: 0,
  });

  /* -------------------- i18n strings -------------------- */
  const t = {
    en: {
      title: 'Daily Summary Report',
      totalSales: 'Total Sales',
      totalPurchases: 'Total Purchases',
      totalExpenses: 'Total Expenses',
      totalProfit: 'Total Profit',
      download: 'Download',
      print: 'Print',
      from: 'From',
      to: 'To',
      apply: 'Apply',
      salesDetails: 'Sales Details',
          customer: 'Customer',
          medicines: 'Item Name',
          quantity: 'Quantity',
      purchaseDetails: 'Purchase Details',
      expenseDetails: 'Expense Details',
      date: 'Date',
      amount: 'Amount',
      ref: 'Reference',
      empty: '-',
      cashSales: 'Cash Sales',
      creditSales: 'Credit Sales',
      monthSales: "This Month's Sales",
      totalInventory: 'Total Inventory',
      lowStock: 'Low Stock Items',
      outOfStock: 'Out of Stock Items',
      totalStockValue: 'Total Stock Value',
      totalProductsSold: 'Total Products Sold',
      activeCustomersLabel: 'Active Customers',
      cashCustomersLabel: 'Cash Customers',
      creditCustomersLabel: 'Credit Customers',
    },
    ur: {
      title: 'یومیہ خلاصہ رپورٹ',
      totalSales: 'کل فروخت',
      totalPurchases: 'کل خریداری',
      totalExpenses: 'کل اخراجات',
      totalProfit: 'کل منافع',
      download: 'ڈاؤن لوڈ',
      print: 'پرنٹ',
      from: 'سے',
      to: 'تک',
      apply: 'لاگو کریں',
      salesDetails: 'فروخت کی تفصیل',
          customer: 'گاہک',
          medicines: 'آئٹم نام',
          quantity: 'مقدار',
      purchaseDetails: 'خریداری کی تفصیل',
      expenseDetails: 'اخراجات کی تفصیل',
      date: 'تاریخ',
      amount: 'رقم',
      ref: 'حوالہ',
      empty: '-',
      cashSales: 'نقد فروخت',
      creditSales: 'قسط وار فروخت',
      monthSales: 'مہینے کی فروخت',
      totalInventory: 'کل انوینٹری',
      lowStock: 'کم انوینٹری',
      outOfStock: 'ختم ہو چکی انوینٹری',
      totalStockValue: 'کل انوینٹری کی قیمت',
      totalProductsSold: 'کل فروختہ آئٹمز',
      activeCustomersLabel: 'فعال صارفین',
      cashCustomersLabel: 'نقد صارفین',
      creditCustomersLabel: 'قرض صارفین',
    },
  }[isUrdu ? 'ur' : 'en'];

  /* -------------------- state -------------------- */
  const today = new Date().toISOString().split('T')[0];
  const [range, setRange] = useState({ from: today, to: today });
  const [kpi, setKpi] = useState<KPIValues>({
    totalSales: 0,
    totalPurchases: 0,
    totalExpenses: 0,
    totalProfit: 0,
    cashSales: 0,
    creditSales: 0,
    monthSales: 0,
    totalInventory: 0,
    lowStock: 0,
    outOfStock: 0,
    totalStockValue: 0,
  });
  const [detail, setDetail] = useState<{ sales: any[]; purchases: any[]; expenses: any[] }>({
    sales: [],
    purchases: [],
    expenses: [],
  });

  /* -------------------- helpers -------------------- */
  const API_BASE = (import.meta as any).env?.VITE_API_BASE || 'http://localhost:5000';
  // -------------------- API endpoints --------------------
  // Using dedicated Purchase model endpoint instead of legacy add-stock
  const endpoints = {
    sales: [`${API_BASE}/api/sales`],
    // Keep legacy purchases list for details table fallback
    purchases: [`${API_BASE}/api/purchases`],
    // New: authoritative purchases summary from AddStock.totalPrice
    purchasesSummary: (from: string, to: string) => `${API_BASE}/api/add-stock/summary?status=approved&from=${from}&to=${to}`,
    expenses: [`${API_BASE}/api/expenses`],
  };

  const inRange = (iso: string) => iso >= range.from && iso <= range.to;

  const recalc = async () => {
    const sales = await fetchOrCache(endpoints.sales, 'pharmacy_sales');
    // -------------------- PURCHASES --------------------
    const purchaseRaw = await fetchOrCache(endpoints.purchases, 'pharmacy_purchase_orders');
    // If no dedicated Purchase docs are present, fall back to approved AddStock records
    let purchases: any[] = purchaseRaw.map((p: any) => ({
      ...p,
      totalPurchaseAmount: p.totalPurchaseAmount ?? p.total ?? p.amount ?? 0,
    }));
    if (!purchases || purchases.length === 0) {
      try {
        const res = await fetch(`${API_BASE}/api/add-stock`);
        if (res.ok) {
          const addStock = await res.json();
          // Map AddStock shape to Purchase Details columns
          purchases = (Array.isArray(addStock) ? addStock : []).map((r: any) => ({
            medicineName: r.itemName,
            supplierName: r.supplier?.name ?? r.supplierName ?? 'Unknown',
            packQuantity: r.packQuantity,
            totalItems: r.totalItems,
            buyPricePerPack: r.buyPricePerPack,
            buyPricePerUnit: r.unitBuyPrice ?? (r.buyPricePerPack && r.packQuantity ? r.buyPricePerPack / r.packQuantity : undefined),
            totalPurchaseAmount: r.totalPrice ?? (r.buyPricePerPack && r.quantity ? r.buyPricePerPack * r.quantity : 0),
            salePricePerPack: r.salePricePerPack,
            salePricePerUnit: r.unitSalePrice ?? (r.salePricePerPack && r.packQuantity ? r.salePricePerPack / r.packQuantity : undefined),
            invoiceNumber: r.invoiceNumber,
            expiryDate: r.expiryDate,
            createdAt: r.createdAt || r.date,
            purchaseDate: r.date || r.createdAt,
          }));
        }
      } catch {
        // ignore and keep empty purchases
      }
    }
    const expenses = await fetchOrCache(endpoints.expenses, 'pharmacy_expenses');

    const filtSales = sales.filter((s) => inRange((s.date || s.createdAt || s.saleDate || '').slice(0, 10)));
    const filtPurch = purchases.filter((p) => inRange((p.purchaseDate || p.date || p.createdAt || '').slice(0, 10)));
    const filtExp = expenses.filter((e) => inRange((e.date || e.createdAt || e.expenseDate || '').slice(0, 10)));

    const totalSales = filtSales.reduce((sum, s) => sum + (s.total || s.totalAmount || 0), 0);
    // Use backend AddStock summary for accurate total purchases in range
    let totalPurch = 0;
    try {
      const res = await fetch(endpoints.purchasesSummary(range.from, range.to));
      if (res.ok) {
        const data = await res.json();
        totalPurch = data.totalPurchases || 0;
      } else {
        totalPurch = filtPurch.reduce((sum, p) => sum + (p.totalPurchaseAmount || 0), 0);
      }
    } catch {
      totalPurch = filtPurch.reduce((sum, p) => sum + (p.totalPurchaseAmount || 0), 0);
    }
    const totalExp = filtExp.reduce((sum, e) => sum + (e.amount || 0), 0);

    // Fetch extra KPI metrics in parallel
    let cashSales = 0,
      creditSales = 0,
      monthSales = 0,
      totalInventory = 0,
      lowStock = 0,
      outOfStock = 0,
      totalStockValue = 0;
    try {
      const [summaryRes, totalInv, lowStk, outStk, inventoryList] = await Promise.all([
        fetch(`${API_BASE}/api/sales/summary`),
        getTotalInventory(),
        getLowStockItems(),
        getOutOfStockItems(),
        getInventory(),
      ]);
      if (summaryRes.ok) {
        const s = await summaryRes.json();
        cashSales = s.cashToday ?? 0;
        creditSales = s.creditToday ?? 0;
        monthSales = s.month?.totalAmount ?? 0;
      }
      totalInventory = totalInv;
      lowStock = lowStk;
      outOfStock = outStk;
      totalStockValue = inventoryList.reduce((sum: number, item: any) => {
        const units = item.stock ?? item.totalItems ?? 0;
        const unitValue = item.salePrice ?? item.price ?? item.unitSalePrice ?? item.unitPrice ?? item.purchasePrice ?? 0;
        return sum + units * unitValue;
      }, 0);
    } catch (err) {
      console.error('Extra KPI fetch failed', err);
    }

    setKpi({
      totalSales,
      totalPurchases: totalPurch,
      totalExpenses: totalExp,
      totalProfit: totalSales - totalPurch - totalExp,
      cashSales,
      creditSales,
      monthSales,
      totalInventory,
      lowStock,
      outOfStock,
      totalStockValue,
    });
    setDetail({ sales: filtSales, purchases: filtPurch, expenses: filtExp });

    // Also fetch overview counters for widgets (respect page date range)
    try {
      const params = new URLSearchParams({ from: range.from, to: range.to });
      const res = await fetch(`/api/analytics/overview?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setOverview({
          totalItemsSold: Number(data.totalItemsSold || 0),
          activeCustomers: Number(data.activeCustomers || 0),
          cashCustomers: Number(data.cashCustomers || 0),
          creditCustomers: Number(data.creditCustomers || 0),
        });
      }
    } catch (err) {
      // non-fatal
    }
  };

  /* -------------------- effects -------------------- */
  useEffect(() => {
    recalc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  // realtime
  useEffect(() => {
    const fn = () => recalc();
    window.addEventListener('saleCompleted', fn);
    window.addEventListener('expenseChanged', fn);
    window.addEventListener('storage', fn);
    return () => {
      window.removeEventListener('saleCompleted', fn);
      window.removeEventListener('expenseChanged', fn);
      window.removeEventListener('storage', fn);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -------------------- actions -------------------- */
  const download = () => {
    // Download the summary as a spreadsheet (no print dialog)
    reportExporter.exportToExcel({
      title: `Summary_Report_${range.from}_${range.to}`,
      headers: ['Metric', 'Amount'],
      data: [
        [t.totalSales, `PKR ${kpi.totalSales.toLocaleString()}`],
        [t.totalPurchases, `PKR ${kpi.totalPurchases.toLocaleString()}`],
        [t.totalExpenses, `PKR ${kpi.totalExpenses.toLocaleString()}`],
        [t.totalProfit, `PKR ${kpi.totalProfit.toLocaleString()}`],
      ],
      metadata: { Pharmacy: settings.companyName, Period: `${range.from} → ${range.to}` },
    });
  };

  const print = () => {
    // Build the same summary that Download exports
    const rows = [
      [t.totalSales, `PKR ${kpi.totalSales.toLocaleString()}`],
      [t.totalPurchases, `PKR ${kpi.totalPurchases.toLocaleString()}`],
      [t.totalExpenses, `PKR ${kpi.totalExpenses.toLocaleString()}`],
      [t.totalProfit, `PKR ${kpi.totalProfit.toLocaleString()}`],
    ];
    const w = window.open('', '_blank');
    if (!w) return;
    const stylesheet = '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" />';
    const extra = '<style>@media print{body{margin:0}}</style>';
    const hint = '<div style="position:sticky;top:0;background:#f8fafc;border-bottom:1px solid #e5e7eb;padding:8px 12px;font:14px system-ui;color:#334155">Press Ctrl+P to print. Close this tab when done.</div>';
    const meta = `<div class="mb-4 text-sm text-gray-600">Pharmacy: ${settings.companyName} &nbsp; | &nbsp; Period: ${range.from} → ${range.to}</div>`;
    const tableHead = '<thead><tr class="bg-gray-100"><th class="px-4 py-2 border text-left">Metric</th><th class="px-4 py-2 border text-left">Amount</th></tr></thead>';
    const tableBody = `<tbody>${rows.map(r => `<tr class="odd:bg-gray-50"><td class="px-4 py-2 border">${r[0]}</td><td class="px-4 py-2 border">${r[1]}</td></tr>`).join('')}</tbody>`;
    const content = `<div class="max-w-xl mx-auto"><h2 class="text-2xl font-semibold mb-2">${t.title}</h2>${meta}<table class="min-w-full border text-sm">${tableHead}${tableBody}</table></div>`;
    w.document.write(`<html><head><title>${t.title}</title>${stylesheet}${extra}</head><body class="p-6 bg-white">${hint}${content}</body></html>`);
    w.document.close();
    w.focus();
  };

  /* -------------------- render helpers -------------------- */
  // Friendly reference resolver
  const getRef = (row: any): string => {
    // Expense -> show expense type / notes
    if (row.type) return row.type;
    // Purchase (add-stock) -> medicine name or invoice
    if (row.medicine?.name) return row.medicine.name;
    if (row.medicineName) return row.medicineName;
    if (row.invoiceNumber) return row.invoiceNumber;
    // Sale -> customer name or walk-in
    if (row.customerName) return row.customerName;
    if (row.customer?.name) return row.customer.name;
    if (row.customerId) return `Customer ${row.customerId}`;
    if (row.items) return 'Walk-in Customer';
    // fallback: description or short id
    if (row.description) return row.description;
    const id = row._id || row.id || '';
    return id ? id.toString().slice(0, 8) : t.empty;
  };

  // KPI card (colourful gradient)
  const Row = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <Card className={`shadow-md text-white bg-gradient-to-r ${color}`}>
      <CardContent className="p-6">
        <p className="text-sm opacity-90">{label}</p>
        <p className="text-2xl font-bold">PKR {value.toLocaleString()}</p>
      </CardContent>
    </Card>
  );

  // Plain numeric card (no currency)
  const CountRow = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <Card className={`shadow-md text-white bg-gradient-to-r ${color}`}>
      <CardContent className="p-6">
        <p className="text-sm opacity-90">{label}</p>
        <p className="text-2xl font-bold">{value.toLocaleString()}</p>
      </CardContent>
    </Card>
  );

  const Table = ({ data, title }: { data: any[]; title: string }) => (
    <div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <div className="overflow-x-auto">
        <table className="min-w-max border text-sm">
          <thead>
            <tr className="bg-gray-100 dark:bg-gray-800">
              <th className="px-4 py-2 border">{t.date}</th>
              <th className="px-4 py-2 border">{t.ref}</th>
              <th className="px-4 py-2 border">{t.medicines}</th>
                  <th className="px-4 py-2 border">{t.quantity}</th>
                  <th className="px-4 py-2 border">{t.amount}</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td className="px-4 py-2 border text-center" colSpan={3}>
                  {t.empty}
                </td>
              </tr>
            ) : (
              data.map((row, i) => (
                <tr key={i} className="odd:bg-gray-50 dark:odd:bg-gray-900">
                  <td className="px-4 py-2 border whitespace-nowrap">{new Date(row.date || row.createdAt || row.saleDate).toLocaleDateString()}</td>
                  <td className="px-4 py-2 border whitespace-nowrap">{getRef(row)}</td>
                  <td className="px-4 py-2 border text-right">PKR {(row.total || row.totalAmount || row.amount || 0).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  /* -------------------- JSX -------------------- */
  return (
    <div className="p-6 space-y-10 print:space-y-6" ref={reportRef}>
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            {settings.logo && <img src={settings.logo} alt="logo" className="h-8 w-8 object-contain" />}
            {settings.companyName}
          </h1>
          <p className="text-gray-600 dark:text-gray-300 font-semibold mt-1">{t.title}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={download}>
            <Download className="h-4 w-4 mr-2" /> {t.download}
          </Button>
          <Button variant="outline" onClick={print}>
            <Printer className="h-4 w-4 mr-2" /> {t.print}
          </Button>
        </div>
      </div>

      {/* filters */}
      <div className="flex items-center gap-4">
        <Filter className="h-4 w-4 text-gray-500" />
        <Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        <span>—</span>
        <Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        <Button variant="outline" onClick={recalc}>
          {t.apply}
        </Button>
      </div>

      {/* kpis */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-6 print:grid-cols-2">
        <Row label={t.totalSales} value={kpi.totalSales} color="from-green-400 to-green-600" />
        <Row label={t.totalPurchases} value={kpi.totalPurchases} color="from-blue-400 to-blue-600" />
        <Row label={t.totalExpenses} value={kpi.totalExpenses} color="from-red-400 to-red-600" />
        <Row label={t.totalProfit} value={kpi.totalProfit} color="from-purple-400 to-purple-600" />
        <Row label={t.cashSales} value={kpi.cashSales} color="from-green-200 to-green-500" />
        <Row label={t.creditSales} value={kpi.creditSales} color="from-orange-200 to-orange-500" />
        <Row label={t.monthSales} value={kpi.monthSales} color="from-purple-200 to-purple-500" />
        <Row label={t.totalInventory} value={kpi.totalInventory} color="from-blue-200 to-blue-500" />
        <Row label={t.lowStock} value={kpi.lowStock} color="from-amber-200 to-amber-500" />
        <Row label={t.outOfStock} value={kpi.outOfStock} color="from-red-200 to-red-500" />
        <Row label={t.totalStockValue} value={kpi.totalStockValue} color="from-teal-200 to-teal-500" />
        {/* New overview counters */}
        <CountRow label={t.totalProductsSold} value={overview.totalItemsSold} color="from-indigo-200 to-indigo-500" />
        <CountRow label={t.activeCustomersLabel} value={overview.activeCustomers} color="from-cyan-200 to-cyan-500" />
        <CountRow label={t.cashCustomersLabel} value={overview.cashCustomers} color="from-emerald-200 to-emerald-500" />
        <CountRow label={t.creditCustomersLabel} value={overview.creditCustomers} color="from-rose-200 to-rose-500" />
      </div>

      {/* detail tables */}
      <div className="space-y-10 print:space-y-6">
        {/* Sales Section */}
        <div ref={salesRef}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold">{t.salesDetails}</h3>
            <Button size="sm" variant="outline" onClick={() => printDiv(salesRef)}>
              <Printer className="h-4 w-4 mr-1" />{t.print}
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-max border text-sm">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-800">
                  <th className="px-4 py-2 border">{t.date}</th>
                  <th className="px-4 py-2 border">{t.ref}</th>
                  <th className="px-4 py-2 border">{t.medicines}</th>
                  <th className="px-4 py-2 border">{t.quantity}</th>
                  <th className="px-4 py-2 border">{t.amount}</th>
                </tr>
              </thead>
              <tbody>
                {detail.sales.length === 0 ? (
                  <tr><td className="px-4 py-2 border text-center" colSpan={6}>{t.empty}</td></tr>
                ) : (
                  detail.sales.map((row,i)=>(
                    <tr key={i} className="odd:bg-gray-50 dark:odd:bg-gray-900">
                      <td className="px-4 py-2 border whitespace-nowrap">{new Date(row.date || row.createdAt || row.saleDate).toLocaleDateString()}</td>
                      <td className="px-4 py-2 border whitespace-nowrap">{row.customerName || row.customer?.name || 'Walk-in'}</td>
                      <td className="px-4 py-2 border max-w-xs truncate" title={(row.items || []).map((it: any) => it.medicineName || it.medicineId?.name || 'Unknown').join(', ')}>
                        {(row.items || []).map((it: any) => it.medicineName || it.medicineId?.name || 'Unknown').join(', ')}
                      </td>
                      <td className="px-4 py-2 border text-center">{(row.items || []).reduce((sum: number, it: any) => sum + (it.quantity || 0), 0)}</td>
                      <td className="px-4 py-2 border text-right">PKR {(row.total || row.totalAmount || 0).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        {/* Purchase details (selected columns only) */}
        <div ref={purchaseRef}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold">{t.purchaseDetails}</h3>
            <Button size="sm" variant="outline" onClick={() => printDiv(purchaseRef)}>
              <Printer className="h-4 w-4 mr-1" />{t.print}
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-max border text-sm">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-800">
                  {[
                    'Item Name',
                    'supplier',
                    'packs',
                    'totalItems',
                    'buyPricePerPack',
                    'buyPricePerUnit',
                    'totalAmount',
                    'salePricePerPack',
                    'salePricePerUnit',
                    'invoiceNumber',
                    'expiryDate',
                    'createdAt',
                  ].map((col) => (
                    <th key={col} className="px-4 py-2 border whitespace-nowrap">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {detail.purchases.length === 0 ? (
                  <tr>
                    <td className="px-4 py-2 border text-center" colSpan={11}>{t.empty}</td>
                  </tr>
                ) : (
                  detail.purchases.map((row, i) => (
                    <tr key={i} className="odd:bg-gray-50 dark:odd:bg-gray-900">
                      {[
                        'medicineName',
                        'supplierName',
                        'packQuantity',
                        'totalItems',
                        'buyPricePerPack',
                        'buyPricePerUnit',
                        'totalPurchaseAmount',
                        'salePricePerPack',
                        'salePricePerUnit',
                        'invoiceNumber',
                        'expiryDate',
                        'createdAt',
                      ].map((col) => (
                        <td key={col} className="px-4 py-2 border whitespace-nowrap">
                          {(() => {
                            const v = row[col];
                            if ((col === 'createdAt' || col === 'purchaseDate') && v) {
                              return new Date(v).toLocaleString(); // date + time
                            }
                            if (col === 'expiryDate' && v) {
                              return new Date(v).toLocaleDateString(); // date only
                            }
                            if (typeof v === 'number') {
                              return v.toLocaleString();
                            }
                            return String(v ?? t.empty);
                          })()}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        {/* Expenses Section */}
        <div ref={expenseRef}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold">{t.expenseDetails}</h3>
            <Button size="sm" variant="outline" onClick={() => printDiv(expenseRef)}>
              <Printer className="h-4 w-4 mr-1" />{t.print}
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-max border text-sm">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-800">
                  <th className="px-4 py-2 border">{t.date}</th>
                  <th className="px-4 py-2 border">{t.ref}</th>
                  {/* <th className="px-4 py-2 border">{t.medicines}</th> */}
                  {/* <th className="px-4 py-2 border">{t.quantity}</th> */}
                  <th className="px-4 py-2 border">{t.amount}</th>
                </tr>
              </thead>
              <tbody>
                {detail.expenses.length === 0 ? (
                  <tr><td className="px-4 py-2 border text-center" colSpan={3}>{t.empty}</td></tr>
                ) : (
                  detail.expenses.map((row,i)=>(
                    <tr key={i} className="odd:bg-gray-50 dark:odd:bg-gray-900">
                      <td className="px-4 py-2 border whitespace-nowrap">{new Date(row.date).toLocaleDateString()}</td>
                      <td className="px-4 py-2 border whitespace-nowrap">{getRef(row)}</td>
                      <td className="px-4 py-2 border text-right">PKR {(row.amount || 0).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SummaryReportClean;
