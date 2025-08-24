import { ThermalPrinter, PRINTER_CONFIGS, InvoiceData } from '@/utils/thermalPrinter';

export type StudentSlipType = 'monthly' | 'paper_fund' | 'notes';

interface StudentInfo {
  name: string;
  className?: string;
  phone?: string;
}

interface PrintSlipParams {
  type: StudentSlipType;
  amount: number;
  dateISO?: string; // yyyy-mm-dd
  remarks?: string;
  student: StudentInfo;
  cashier?: string;
  org?: {
    name?: string;
    address?: string;
    phone?: string;
  };
}

function formatDateTime(dateISO?: string) {
  const d = dateISO ? new Date(dateISO) : new Date();
  return {
    date: d.toLocaleDateString(),
    time: d.toLocaleTimeString(),
  };
}

function titleForType(type: StudentSlipType) {
  if (type === 'monthly') return 'Monthly Fee';
  if (type === 'paper_fund') return 'Paper Fund';
  return 'Notes Purchase';
}

export async function printStudentSlip(params: PrintSlipParams) {
  const { type, amount, dateISO, remarks, student, cashier, org } = params;
  const { date, time } = formatDateTime(dateISO);

  // Build a single-line item for this slip
  const itemName = `${titleForType(type)}${student.className ? ` (${student.className})` : ''}`;

  const invoice: InvoiceData = {
    invoiceNumber: `${type.toUpperCase()}-${Date.now()}`,
    date,
    time,
    pharmacyName: org?.name || 'School Store',
    pharmacyAddress: org?.address || 'Campus',
    pharmacyPhone: org?.phone || '',
    customerName: student.name,
    customerPhone: student.phone,
    items: [
      { name: itemName, quantity: 1, price: amount, total: amount }
    ],
    subtotal: amount,
    discount: 0,
    tax: 0,
    total: amount,
    paymentMethod: 'Cash',
    cashier: cashier || 'Cashier'
  };

  const printer = new ThermalPrinter(PRINTER_CONFIGS.thermal_80mm);
  await printer.printReceipt(invoice);
}
