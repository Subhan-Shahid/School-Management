import React, { useEffect, useMemo, useState } from 'react';
import { getDiarySummary, DiarySummary } from '@/utils/dailyDiaryService';

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23,59,59,999); return x; };

const Card: React.FC<{ title: string; count: number; amount: number; color?: string }>=({ title, count, amount, color })=>{
  return (
    <div className="rounded-lg shadow-sm border bg-white dark:bg-gray-800 p-4">
      <div className="text-sm text-gray-500 dark:text-gray-400">{title}</div>
      <div className="mt-2 flex items-baseline gap-4">
        <div className="text-2xl font-semibold text-gray-900 dark:text-white">{count}</div>
        <div className={`text-lg ${color || 'text-emerald-600'} dark:text-emerald-400`}>PKR {amount.toFixed(2)}</div>
      </div>
    </div>
  );
};

const DailyDiaryPage: React.FC = () => {
  const [from, setFrom] = useState<string>(isoDate(new Date()));
  const [to, setTo] = useState<string>(isoDate(new Date()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DiarySummary | null>(null);

  const load = async () => {
    try {
      setLoading(true); setError(null);
      const fromISO = startOfDay(new Date(from)).toISOString();
      const toISO = endOfDay(new Date(to)).toISOString();
      const res = await getDiarySummary(fromISO, toISO);
      setData(res);
    } catch (e: any) {
      console.error(e);
      setError(e?.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* auto load on first render */ }, []);

  const totals = useMemo(()=>({
    count: (data?.monthly.count || 0) + (data?.paperFund.count || 0) + (data?.notes.count || 0) + (data?.fines.count || 0),
    amount: (data?.monthly.totalAmount || 0) + (data?.paperFund.totalAmount || 0) + (data?.notes.totalAmount || 0) + (data?.fines.totalAmount || 0)
  }), [data]);

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2 flex-wrap">
        <div>
          <label className="block text-xs text-gray-500 dark:text-gray-400">From</label>
          <input type="date" className="border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={from} onChange={e=>setFrom(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs text-gray-500 dark:text-gray-400">To</label>
          <input type="date" className="border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={to} onChange={e=>setTo(e.target.value)} />
        </div>
        <button onClick={load} className="ml-2 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded disabled:opacity-60" disabled={loading}>
          {loading ? 'Loading…' : 'Apply'}
        </button>
        {error && <span className="text-red-600 text-sm ml-2">{error}</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card title="Monthly Fee (students/total)" count={data?.monthly.count || 0} amount={data?.monthly.totalAmount || 0} color="text-blue-600" />
        <Card title="Paper Fund (students/total)" count={data?.paperFund.count || 0} amount={data?.paperFund.totalAmount || 0} color="text-indigo-600" />
        <Card title="Notes Purchased (buyers/total)" count={data?.notes.count || 0} amount={data?.notes.totalAmount || 0} color="text-amber-600" />
        <Card title="Fines (count/total)" count={data?.fines.count || 0} amount={data?.fines.totalAmount || 0} color="text-rose-600" />
      </div>

      <div className="rounded-lg border p-4 bg-white dark:bg-gray-800">
        <div className="text-sm text-gray-500 dark:text-gray-400">Total amount (all)</div>
        <div className="text-2xl font-semibold text-gray-900 dark:text-white">PKR {totals.amount.toFixed(2)}</div>
      </div>
    </div>
  );
};

export default DailyDiaryPage;
