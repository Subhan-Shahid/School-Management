import React, { useEffect, useMemo, useState } from 'react';
import studentService, { Student } from '@/utils/studentService';
import { createFeeEntry, listFeeEntries } from '@/utils/feesService';
import { printStudentSlip } from '@/utils/slipPrinter';

const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23,59,59,999); return x; };

const MonthlyFeePage: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(isoDate(new Date()));
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);
  const [list, setList] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Unpaid filter state
  const [from, setFrom] = useState(isoDate(new Date()));
  const [to, setTo] = useState(isoDate(new Date()));
  const [unpaid, setUnpaid] = useState<Student[]>([]);

  useEffect(() => {
    studentService.list().then(setStudents).catch(() => {});
  }, []);

  const loadToday = async () => {
    const fromISO = startOfDay(new Date()).toISOString();
    const toISO = endOfDay(new Date()).toISOString();
    try {
      const res = await listFeeEntries({ type: 'monthly', from: fromISO, to: toISO });
      setList(res.items);
    } catch {}
  };

  useEffect(() => { loadToday(); }, []);

  const loadUnpaid = async () => {
    try {
      const fromISO = startOfDay(new Date(from)).toISOString();
      const toISO = endOfDay(new Date(to)).toISOString();
      const res = await listFeeEntries({ type: 'monthly', from: fromISO, to: toISO });
      const paidIds = new Set(
        res.items.map((x: any) => typeof x.student === 'object' ? x.student?._id : x.student)
      );
      const unpaidStudents = students.filter(s => !paidIds.has(s._id));
      setUnpaid(unpaidStudents);
    } catch {}
  };

  const onPrint = (entry: any) => {
    const stu = typeof entry.student === 'object' ? entry.student : students.find(s => s._id === entry.student);
    printStudentSlip({
      type: 'monthly',
      amount: Number(entry.amount || 0),
      dateISO: entry.date,
      remarks: entry.remarks,
      student: { name: stu?.name || String(entry.student || 'Student'), className: (stu as any)?.className, phone: (stu as any)?.phone }
    });
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!studentId) return setError('Select student');
    const amt = Number(amount);
    if (!amt || amt <= 0) return setError('Enter valid amount');
    try {
      setLoading(true);
      await createFeeEntry({ studentId, amount: amt, type: 'monthly', date, remarks });
      // Print slip
      const s = students.find(st => st._id === studentId);
      try {
        await printStudentSlip({
          type: 'monthly',
          amount: amt,
          dateISO: date,
          remarks,
          student: { name: s?.name || 'Student', className: (s as any)?.className, phone: (s as any)?.phone }
        });
      } catch {}
      setAmount(''); setRemarks('');
      await loadToday();
      alert('Monthly fee recorded');
    } catch (err: any) {
      setError(err?.message || 'Failed to save');
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-white dark:bg-gray-800 p-4 rounded border">
        <div className="md:col-span-2">
          <label className="block text-xs text-gray-500 dark:text-gray-400">Student</label>
          <select className="w-full border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={studentId} onChange={e=>setStudentId(e.target.value)}>
            <option value="">Select student…</option>
            {students.map(s => (<option key={s._id} value={s._id}>{s.name} {s.className ? `(${s.className})` : ''}</option>))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 dark:text-gray-400">Amount</label>
          <input type="number" className="w-full border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={amount} onChange={e=>setAmount(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs text-gray-500 dark:text-gray-400">Date</label>
          <input type="date" className="w-full border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={date} onChange={e=>setDate(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs text-gray-500 dark:text-gray-400">Remarks</label>
          <input className="w-full border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={remarks} onChange={e=>setRemarks(e.target.value)} />
        </div>
        <div className="md:col-span-5">
          {error && <div className="text-red-600 text-sm mb-1">{error}</div>}
          <button disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded">
            {loading ? 'Saving…' : 'Add Monthly Fee'}
          </button>
        </div>
      </form>

      {/* Unpaid students filter */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded border">
        <div className="flex items-end gap-3 flex-wrap">
          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400">From</label>
            <input type="date" className="border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={from} onChange={e=>setFrom(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-500 dark:text-gray-400">To</label>
            <input type="date" className="border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100" value={to} onChange={e=>setTo(e.target.value)} />
          </div>
          <button type="button" onClick={loadUnpaid} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-2 rounded">Show Unpaid</button>
          <div className="ml-auto text-sm text-gray-600 dark:text-gray-300">Unpaid count: <strong>{unpaid.length}</strong></div>
        </div>
        {unpaid.length > 0 && (
          <div className="mt-3 max-h-64 overflow-auto text-sm">
            <table className="min-w-full">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="p-2">Student</th>
                  <th className="p-2">Class</th>
                </tr>
              </thead>
              <tbody>
                {unpaid.map(s => (
                  <tr key={s._id} className="border-t">
                    <td className="p-2">{s.name}{(s as any)?.rollNumber ? ` (${(s as any).rollNumber})` : ''}</td>
                    <td className="p-2">{(s as any)?.className || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 p-4 rounded border">
        <div className="font-semibold mb-2">Today&apos;s Monthly Fee</div>
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="p-2">Date</th>
                <th className="p-2">Student</th>
                <th className="p-2">Amount</th>
                <th className="p-2">Remarks</th>
                <th className="p-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x, i) => (
                <tr key={x._id || i} className="border-t">
                  <td className="p-2">{new Date(x.date).toLocaleString()}</td>
                  <td className="p-2">{x.student?.name || x.student}</td>
                  <td className="p-2">PKR {Number(x.amount || 0).toFixed(2)}</td>
                  <td className="p-2">{x.remarks || ''}</td>
                  <td className="p-2 text-right">
                    <button className="px-2 py-1 text-blue-600" onClick={() => onPrint(x)}>Print Slip</button>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr><td className="p-2 text-gray-500" colSpan={5}>No entries today</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MonthlyFeePage;
