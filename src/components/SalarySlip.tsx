import React from 'react';
import { Button } from '@/components/ui/button';

interface SalarySlipProps {
  slip: any; // backend Payroll document
  onClose: () => void;
}

const SalarySlip: React.FC<SalarySlipProps> = ({ slip, onClose }) => {
  if (!slip) return null;
  const {
    slipNo, month, staffName, designation, paidAt, paymentMethod,
    paidAmount, basicSalary, totalDeductions, totalBonus, netSalary,
    company,
  } = slip;

  const print = () => window.print();

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
      <div className="bg-white rounded-md w-[340px] max-w-full p-3">
        <style>{`
          @media print {
            @page { size: 80mm auto; margin: 4mm; }
            body * { visibility: hidden; }
            #slip-print, #slip-print * { visibility: visible; }
            #slip-print { position: absolute; left: 0; top: 0; width: 72mm; }
            .no-print { display: none !important; }
          }
        `}</style>
        <div id="slip-print" className="text-[12px]">
          <div className="text-center">
            {company?.logo ? (
              <img src={company.logo} alt="logo" className="mx-auto h-10 object-contain" />
            ) : null}
            <div className="font-bold text-sm mt-1">{company?.name || 'Company'}</div>
            <div className="text-[11px]">{company?.address}</div>
            <div className="text-[11px]">{company?.phone}</div>
          </div>
          <div className="my-2 border-t border-dashed" />
          <div className="flex justify-between">
            <div>
              <div>Slip No: {slipNo}</div>
              <div>Month: {month}</div>
            </div>
            <div className="text-right">
              <div>Date: {new Date(paidAt).toLocaleDateString()}</div>
              <div>Time: {new Date(paidAt).toLocaleTimeString()}</div>
            </div>
          </div>
          <div className="mt-2">
            <div>Staff: <span className="font-medium">{staffName}</span></div>
            {designation ? <div>Designation: {designation}</div> : null}
          </div>
          <div className="my-2 border-t border-dashed" />
          <div className="space-y-1">
            <div className="flex justify-between"><span>Basic Salary</span><span>{Number(basicSalary||0).toLocaleString()} PKR</span></div>
            <div className="flex justify-between"><span>Deductions</span><span>-{Number(totalDeductions||0).toFixed(2)} PKR</span></div>
            <div className="flex justify-between"><span>Bonus</span><span>+{Number(totalBonus||0).toFixed(2)} PKR</span></div>
            <div className="flex justify-between font-semibold border-t pt-1 mt-1"><span>Net Salary</span><span>{Number(netSalary||0).toLocaleString()} PKR</span></div>
            <div className="flex justify-between"><span>Paid Amount</span><span>{Number(paidAmount||0).toLocaleString()} PKR</span></div>
            <div className="flex justify-between"><span>Method</span><span>{paymentMethod}</span></div>
          </div>
          <div className="my-2 border-t border-dashed" />
          <div className="flex justify-between mt-6">
            <div>Receiver Signature</div>
            <div>Authorized</div>
          </div>
        </div>
        <div className="no-print flex justify-end gap-2 mt-3">
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button onClick={print}>Print</Button>
        </div>
      </div>
    </div>
  );
};

export default SalarySlip;
