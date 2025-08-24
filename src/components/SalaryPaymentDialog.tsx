import React, { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface SalaryPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  staff: any;
  month: string; // YYYY-MM
  reportData: {
    basicSalary: number;
    totalDeductions: number;
    totalBonus: number;
    netSalary: number;
    lateDays?: number; leaveDays?: number; earlyOuts?: number; bonusHours?: number;
  } | null;
  currentPaidTotal?: number; // already paid this month
  onPaid: (payload: { slip: any, totals: { totalPaid: number, balance: number } }) => void;
}

const methods = ['Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa'] as const;

const SalaryPaymentDialog: React.FC<SalaryPaymentDialogProps> = ({ open, onClose, staff, month, reportData, currentPaidTotal = 0, onPaid }) => {
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const net = reportData?.netSalary || 0;
  const balance = Math.max(0, net - (currentPaidTotal || 0));

  React.useEffect(() => {
    if (open) {
      setPaymentMethod('Cash');
      setPaidAmount(balance ? String(balance) : String(net));
      setRemarks('');
    }
  }, [open, balance, net]);

  const lineItems = useMemo(() => {
    if (!reportData) return [] as any[];
    const items: any[] = [];
    if (reportData.lateDays) items.push({ type: 'late', label: 'Late Arrivals', quantity: reportData.lateDays, rate: 0, amount: -(reportData.totalDeductions || 0) });
    if (reportData.leaveDays) items.push({ type: 'leave', label: 'Leaves', quantity: reportData.leaveDays, rate: 0, amount: 0 });
    if (reportData.earlyOuts) items.push({ type: 'earlyOut', label: 'Early Outs', quantity: reportData.earlyOuts, rate: 0, amount: 0 });
    if (reportData.bonusHours) items.push({ type: 'bonus', label: 'Bonus Hours', quantity: reportData.bonusHours, rate: 0, amount: (reportData.totalBonus || 0) });
    return items;
  }, [reportData]);

  const handleSubmit = async () => {
    if (!reportData) return;
    const amt = Number(paidAmount);
    if (!amt || amt <= 0) return;
    setSubmitting(true);
    try {
      const res = await fetch('http://localhost:5000/api/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId: staff._id || staff.id,
          month,
          basicSalary: reportData.basicSalary,
          totalDeductions: reportData.totalDeductions,
          totalBonus: reportData.totalBonus,
          netSalary: reportData.netSalary,
          paidAmount: amt,
          paymentMethod,
          remarks,
          lineItems,
        }),
      });
      if (!res.ok) throw new Error('Failed to record payment');
      const data = await res.json();
      onPaid(data);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v)=>{ if(!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pay Salary - {staff?.name} ({month})</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Net Salary</span>
            <span>{net.toLocaleString()} PKR</span>
          </div>
          <div className="flex justify-between text-sm text-gray-600">
            <span>Already Paid</span>
            <span>{(currentPaidTotal||0).toLocaleString()} PKR</span>
          </div>
          <div className="flex justify-between font-medium">
            <span>Balance</span>
            <span>{balance.toLocaleString()} PKR</span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-sm mb-1">Payment Method</label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue placeholder="Select method" />
                </SelectTrigger>
                <SelectContent>
                  {methods.map(m => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-sm mb-1">Paid Amount</label>
              <Input type="number" value={paidAmount} onChange={(e)=>setPaidAmount(e.target.value)} min={0} />
            </div>
            <div>
              <label className="block text-sm mb-1">Remarks</label>
              <Input value={remarks} onChange={(e)=>setRemarks(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={submitting || !reportData}>Confirm Payment</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SalaryPaymentDialog;
