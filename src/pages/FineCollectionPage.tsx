import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import studentService, { Student } from '@/utils/studentService';
import fineService from '@/utils/fineService';
import { ThermalPrinter, PRINTER_CONFIGS } from '@/utils/thermalPrinter';
import { format } from 'date-fns';
import { useSettings } from '@/contexts/SettingsContext';

const todayISO = () => format(new Date(), 'yyyy-MM-dd');

const FineCollectionPage: React.FC = () => {
  const qc = useQueryClient();
  const { settings } = useSettings();
  const [from, setFrom] = useState<string>(todayISO());
  const [to, setTo] = useState<string>(todayISO());

  // Form state
  const [studentId, setStudentId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [date, setDate] = useState<string>(todayISO());

  // Data
  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ['students'],
    queryFn: () => studentService.list(),
  });

  const { data: fines = [], isFetching } = useQuery({
    queryKey: ['fines', { from, to }],
    queryFn: () => fineService.list({ from, to }),
  });

  const { data: summary } = useQuery({
    queryKey: ['fines-summary', { from, to }],
    queryFn: () => fineService.summary({ from, to }),
  });

  const createMutation = useMutation({
    mutationFn: fineService.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fines'] });
      qc.invalidateQueries({ queryKey: ['fines-summary'] });
      setAmount('');
      setRemarks('');
    },
  });

  const onAddFine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !amount) return;
    createMutation.mutate({ studentId, amount: Number(amount), remarks, date });
  };

  const onPrint = (fine: any) => {
    const student = typeof fine.student === 'object' ? fine.student : students.find(s => s._id === fine.student);
    const printer = new ThermalPrinter(PRINTER_CONFIGS['thermal_80mm']);
    const invoiceNumber = `FINE-${fine._id?.slice(-6) || Math.random().toString().slice(2, 8)}`;
    const dt = new Date(fine.date || new Date());

    printer.printReceipt({
      invoiceNumber,
      date: format(dt, 'yyyy-MM-dd'),
      time: format(dt, 'HH:mm'),
      pharmacyName: settings.companyName || 'Pharmacy',
      pharmacyAddress: settings.companyAddress || '',
      pharmacyPhone: settings.companyPhone || '',
      customerName: student ? `${student.name}${student.rollNumber ? ' (' + student.rollNumber + ')' : ''}` : undefined,
      items: [
        { name: fine.remarks || 'Fine', quantity: 1, price: Number(fine.amount), total: Number(fine.amount) },
      ],
      subtotal: Number(fine.amount),
      discount: 0,
      tax: 0,
      total: Number(fine.amount),
      paymentMethod: 'Cash',
      cashier: 'Cashier',
    });
  };

  const totalAmount = useMemo(() => (summary?.total ?? 0), [summary]);
  const totalCount = useMemo(() => (summary?.count ?? 0), [summary]);

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-semibold">Fine Collection</h1>

      {/* Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 border rounded-lg bg-white dark:bg-gray-900 dark:border-gray-700">
          <div className="text-sm text-gray-500 dark:text-gray-400">Total Fines (Selected Dates)</div>
          <div className="text-2xl font-bold">{totalAmount.toFixed(2)}</div>
        </div>
        <div className="p-4 border rounded-lg bg-white dark:bg-gray-900 dark:border-gray-700">
          <div className="text-sm text-gray-500 dark:text-gray-400">No. of Fines</div>
          <div className="text-2xl font-bold">{totalCount}</div>
        </div>
        <div className="p-4 border rounded-lg bg-white dark:bg-gray-900 dark:border-gray-700">
          <div className="text-sm text-gray-500 dark:text-gray-400">Average Fine</div>
          <div className="text-2xl font-bold">{totalCount ? (totalAmount / totalCount).toFixed(2) : '0.00'}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-sm">From</label>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100 dark:border-gray-700" />
        </div>
        <div>
          <label className="block text-sm">To</label>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} className="border rounded px-2 py-1 dark:bg-gray-900 dark:text-gray-100 dark:border-gray-700" />
        </div>
        <button onClick={() => { qc.invalidateQueries({ queryKey: ['fines'] }); qc.invalidateQueries({ queryKey: ['fines-summary'] }); }} className="px-3 py-2 bg-blue-600 text-white rounded">Apply</button>
      </div>

      {/* Add Fine */}
      <form onSubmit={onAddFine} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end bg-white dark:bg-gray-900 p-3 rounded border dark:border-gray-700">
        <div className="md:col-span-2">
          <label className="block text-sm">Student</label>
          <select value={studentId} onChange={e => setStudentId(e.target.value)} className="w-full border rounded px-2 py-2 dark:bg-gray-900 dark:text-gray-100 dark:border-gray-700">
            <option value="">Select student</option>
            {students.map(s => (
              <option value={s._id} key={s._id}>{s.name}{s.rollNumber ? ` (${s.rollNumber})` : ''}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm">Amount</label>
          <input type="number" min={0} step={0.01} value={amount} onChange={e => setAmount(e.target.value)} className="w-full border rounded px-2 py-2 dark:bg-gray-900 dark:text-gray-100 dark:border-gray-700" />
        </div>
        <div>
          <label className="block text-sm">Date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border rounded px-2 py-2 dark:bg-gray-900 dark:text-gray-100 dark:border-gray-700" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm">Remarks</label>
          <input type="text" value={remarks} onChange={e => setRemarks(e.target.value)} className="w-full border rounded px-2 py-2 dark:bg-gray-900 dark:text-gray-100 dark:border-gray-700" placeholder="Reason for fine" />
        </div>
        <div>
          <button disabled={createMutation.isPending} className="px-3 py-2 bg-green-600 text-white rounded">{createMutation.isPending ? 'Saving...' : 'Add Fine'}</button>
        </div>
      </form>

      {/* List */}
      <div className="bg-white dark:bg-gray-900 rounded border dark:border-gray-700">
        <div className="p-3 border-b dark:border-gray-700 flex justify-between items-center">
          <div className="font-medium">Fines</div>
          {isFetching && <div className="text-xs text-gray-500 dark:text-gray-400">Refreshing...</div>}
        </div>
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800">
                <th className="text-left p-2">Date</th>
                <th className="text-left p-2">Student</th>
                <th className="text-right p-2">Amount</th>
                <th className="text-left p-2">Remarks</th>
                <th className="text-right p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {fines.map((f: any) => {
                const dt = new Date(f.date || f.createdAt);
                const stu = typeof f.student === 'object' ? f.student : students.find(s => s._id === f.student);
                return (
                  <tr key={f._id} className="border-t dark:border-gray-700">
                    <td className="p-2">{format(dt, 'yyyy-MM-dd')}</td>
                    <td className="p-2">{stu ? `${stu.name}${stu.rollNumber ? ' (' + stu.rollNumber + ')' : ''}` : '-'}</td>
                    <td className="p-2 text-right">{Number(f.amount).toFixed(2)}</td>
                    <td className="p-2">{f.remarks || ''}</td>
                    <td className="p-2 text-right">
                      <button className="px-2 py-1 text-blue-600 dark:text-blue-400 hover:underline" onClick={() => onPrint(f)}>Print Bill</button>
                    </td>
                  </tr>
                );
              })}
              {fines.length === 0 && (
                <tr>
                  <td className="p-4 text-center text-gray-500 dark:text-gray-400" colSpan={5}>No fines found for selected dates</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FineCollectionPage;
