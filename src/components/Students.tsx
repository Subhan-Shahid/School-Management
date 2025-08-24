import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DoubleConfirmDialog } from '@/components/ui/DoubleConfirmDialog';
import { Users, Plus, Edit, Trash2, Receipt, Search } from 'lucide-react';
import { studentService, type Student, type FeePayment } from '@/utils/studentService';
import { useToast } from '@/components/ui/use-toast';

interface StudentsProps {
  isUrdu: boolean;
}

const emptyStudent: Student = {
  name: '',
  className: '',
  section: '',
  rollNumber: '',
  dateOfBirth: '',
  guardianName: '',
  guardianPhone: '',
  address: '',
  admissionFee: 0,
  monthlyFee: 0,
  discountPercent: 0,
  admissionDate: ''
};

const Students: React.FC<StudentsProps> = ({ isUrdu }) => {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<Student>(emptyStudent);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [paySaving, setPaySaving] = useState(false);
  const [newPayment, setNewPayment] = useState<Partial<FeePayment>>({ type: 'monthly', direction: 'credit', amount: 0, month: '' });

  const t = useMemo(() => ({
    title: isUrdu ? 'طلبہ مینجمنٹ' : 'Student Management',
    search: isUrdu ? 'طلبہ تلاش کریں...' : 'Search students...',
    add: isUrdu ? 'طالب علم شامل کریں' : 'Add Student',
    name: isUrdu ? 'نام' : 'Name',
    class: isUrdu ? 'کلاس' : 'Class',
    section: isUrdu ? 'سیکشن' : 'Section',
    roll: isUrdu ? 'رول نمبر' : 'Roll No',
    monthlyFee: isUrdu ? 'ماہانہ فیس' : 'Monthly Fee',
    admissionFee: isUrdu ? 'داخلہ فیس' : 'Admission Fee',
    discount: isUrdu ? 'ڈسکاؤنٹ (%)' : 'Discount (%)',
    guardian: isUrdu ? 'سرپرست' : 'Guardian',
    phone: isUrdu ? 'فون' : 'Phone',
    address: isUrdu ? 'پتہ' : 'Address',
    actions: isUrdu ? 'اعمال' : 'Actions',
    save: isUrdu ? 'محفوظ کریں' : 'Save',
    cancel: isUrdu ? 'منسوخ کریں' : 'Cancel',
    edit: isUrdu ? 'ترمیم' : 'Edit',
    del: isUrdu ? 'حذف' : 'Delete',
    payments: isUrdu ? 'ادائیگی/فیس' : 'Payments/Fees',
    addPayment: isUrdu ? 'ادائیگی شامل کریں' : 'Add Payment/Charge',
    amount: isUrdu ? 'رقم' : 'Amount',
    type: isUrdu ? 'قسم' : 'Type',
    direction: isUrdu ? 'ڈائریکشن' : 'Direction',
    month: isUrdu ? 'مہینہ' : 'Month (YYYY-MM)',
    remarks: isUrdu ? 'ریمارکس' : 'Remarks',
    balance: isUrdu ? 'بقایا' : 'Balance',
  }), [isUrdu]);

  const filtered = students.filter(s =>
    (s.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.rollNumber || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.className || '').toLowerCase().includes(search.toLowerCase())
  );

  const loadStudents = async () => {
    setLoading(true);
    try {
      const data = await studentService.list();
      setStudents(data);
    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Failed to load students' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyStudent, admissionFee: 0, monthlyFee: 0, discountPercent: 0 });
    setFormOpen(true);
  };
  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({ ...s });
    setFormOpen(true);
  };

  const saveStudent = async () => {
    setSaving(true);
    try {
      if (editing && editing._id) {
        const updated = await studentService.update(editing._id, form);
        setStudents(prev => prev.map(s => s._id === updated._id ? updated : s));
        toast({ title: 'Updated', description: 'Student updated' });
      } else {
        const created = await studentService.create(form);
        setStudents(prev => [created, ...prev]);
        toast({ title: 'Created', description: 'Student added' });
      }
      setFormOpen(false);
      setEditing(null);
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Error', description: e?.response?.data?.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (id: string) => {
    setDeleteId(id);
    setDeleteOpen(true);
  };

  const performDelete = async () => {
    if (!deleteId) return;
    try {
      await studentService.remove(deleteId);
      setStudents(prev => prev.filter(s => s._id !== deleteId));
      toast({ title: 'Deleted', description: 'Student removed' });
    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Delete failed' });
    } finally {
      setDeleteOpen(false);
      setDeleteId(null);
    }
  };

  const openPayments = async (s: Student) => {
    setActiveStudent(s);
    setPaymentsOpen(true);
    try {
      const list = await studentService.listPayments(s._id!);
      setPayments(list);
    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Failed to load payments' });
    }
  };

  const addPayment = async () => {
    if (!activeStudent?._id) return;
    setPaySaving(true);
    try {
      const payload = { ...newPayment } as any;
      // Ensure numeric
      payload.amount = Number(payload.amount || 0);
      const res = await studentService.addPayment(activeStudent._id, payload);
      setPayments(prev => [res.payment, ...prev]);
      // refresh student balance in list
      setStudents(prev => prev.map(s => s._id === activeStudent._id ? { ...s, balance: res.balance } : s));
      toast({ title: 'Success', description: 'Entry added' });
      setNewPayment({ type: 'monthly', direction: 'credit', amount: 0, month: '' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Error', description: e?.response?.data?.message || 'Failed to add entry' });
    } finally {
      setPaySaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-semibold">{t.title}</h2>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" /> {t.add}
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input className="pl-8" placeholder={t.search} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map(s => (
          <Card key={s._id} className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center justify-between">
                <span>{s.name}</span>
                <span className="text-xs font-normal text-gray-500">{t.balance}: {(s.balance || 0).toLocaleString()}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex gap-2 text-gray-600">
                <span>{t.class}: {s.className}</span>
                {s.section ? <span>• {t.section}: {s.section}</span> : null}
              </div>
              <div className="text-gray-600">{t.roll}: {s.rollNumber || '-'}</div>
              <div className="text-gray-600">{t.guardian}: {s.guardianName || '-'} — {t.phone}: {s.guardianPhone || '-'}</div>
              <Separator />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => openPayments(s)}>
                  <Receipt className="h-3.5 w-3.5 mr-1" /> {t.payments}
                </Button>
                <Button size="sm" variant="outline" onClick={() => openEdit(s)}>
                  <Edit className="h-3.5 w-3.5 mr-1" /> {t.edit}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => confirmDelete(s._id!)}>
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> {t.del}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {!loading && filtered.length === 0 && (
          <div className="text-sm text-gray-500 p-4">No students found</div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={(v) => { if (!v) { setFormOpen(false); setEditing(null); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? t.edit : t.add}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 py-2">
            <div>
              <Label>{t.name}</Label>
              <Input value={form.name || ''} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>{t.class}</Label>
              <Input value={form.className || ''} onChange={e => setForm({ ...form, className: e.target.value })} />
            </div>
            <div>
              <Label>{t.section}</Label>
              <Input value={form.section || ''} onChange={e => setForm({ ...form, section: e.target.value })} />
            </div>
            <div>
              <Label>{t.roll}</Label>
              <Input value={form.rollNumber || ''} onChange={e => setForm({ ...form, rollNumber: e.target.value })} />
            </div>
            <div>
              <Label>{t.admissionFee}</Label>
              <Input type="number" value={form.admissionFee || 0} onChange={e => setForm({ ...form, admissionFee: Number(e.target.value) })} />
            </div>
            <div>
              <Label>{t.monthlyFee}</Label>
              <Input type="number" value={form.monthlyFee || 0} onChange={e => setForm({ ...form, monthlyFee: Number(e.target.value) })} />
            </div>
            <div>
              <Label>{t.discount}</Label>
              <Input type="number" value={form.discountPercent || 0} onChange={e => setForm({ ...form, discountPercent: Number(e.target.value) })} />
            </div>
            <div>
              <Label>{t.guardian}</Label>
              <Input value={form.guardianName || ''} onChange={e => setForm({ ...form, guardianName: e.target.value })} />
            </div>
            <div>
              <Label>{t.phone}</Label>
              <Input value={form.guardianPhone || ''} onChange={e => setForm({ ...form, guardianPhone: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Label>{t.address}</Label>
              <Input value={form.address || ''} onChange={e => setForm({ ...form, address: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{t.cancel}</Button>
            <Button onClick={saveStudent} disabled={saving}>{t.save}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payments Drawer/Dialog */}
      <Dialog open={paymentsOpen} onOpenChange={(v) => { if (!v) { setPaymentsOpen(false); setActiveStudent(null); setPayments([]); } }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t.payments} — {activeStudent?.name} <span className="text-xs text-gray-500">({t.balance}: {(activeStudent?.balance || 0).toLocaleString()})</span></DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label>{t.amount}</Label>
              <Input type="number" value={Number(newPayment.amount || 0)} onChange={e => setNewPayment(p => ({ ...p, amount: Number(e.target.value) }))} />
              <Label>{t.type}</Label>
              <select className="border rounded px-2 py-2 text-sm w-full" value={newPayment.type as any} onChange={e => setNewPayment(p => ({ ...p, type: e.target.value as any }))}>
                <option value="monthly">Monthly</option>
                <option value="admission">Admission</option>
                <option value="discount">Discount</option>
                <option value="charge">Charge</option>
                <option value="other">Other</option>
              </select>
              <Label>{t.direction}</Label>
              <select className="border rounded px-2 py-2 text-sm w-full" value={newPayment.direction as any} onChange={e => setNewPayment(p => ({ ...p, direction: e.target.value as any }))}>
                <option value="credit">Credit (Payment/Discount)</option>
                <option value="debit">Debit (Charge)</option>
              </select>
              <Label>{t.month}</Label>
              <Input placeholder="YYYY-MM" value={newPayment.month || ''} onChange={e => setNewPayment(p => ({ ...p, month: e.target.value }))} />
              <Label>{t.remarks}</Label>
              <Input value={newPayment.remarks || ''} onChange={e => setNewPayment(p => ({ ...p, remarks: e.target.value }))} />
              <Button onClick={addPayment} disabled={paySaving || !newPayment.amount}>{t.addPayment}</Button>
            </div>
            <div className="md:col-span-2">
              <div className="text-sm font-medium mb-2">History</div>
              <ScrollArea className="h-72 border rounded">
                <div className="p-2 space-y-2 text-sm">
                  {payments.map(p => (
                    <div key={p._id} className="flex items-center justify-between border rounded px-2 py-1">
                      <div className="space-x-2">
                        <span className="font-medium">{p.type}</span>
                        <span className={p.direction === 'debit' ? 'text-red-600' : 'text-green-600'}>
                          {p.direction === 'debit' ? '-' : '+'}{Number(p.amount || 0).toLocaleString()}
                        </span>
                        {p.month ? <span className="text-gray-500">[{p.month}]</span> : null}
                      </div>
                      <div className="text-xs text-gray-500">{p.date ? new Date(p.date).toLocaleString() : ''}</div>
                    </div>
                  ))}
                  {payments.length === 0 && (
                    <div className="text-gray-500 text-sm p-2">No records</div>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete double confirm */}
      <DoubleConfirmDialog 
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={performDelete}
        title={isUrdu ? 'حذف کی تصدیق' : 'Confirm Deletion'}
        description={isUrdu ? 'یہ عمل ناقابلِ واپسی ہے۔ کیا آپ واقعی حذف کرنا چاہتے ہیں؟' : 'This action is irreversible. Are you sure?'}
        confirmLabel={t.del}
        cancelLabel={t.cancel}
      />
    </div>
  );
};

export default Students;
