import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { X, Save } from 'lucide-react';

interface StudentFormProps {
  isUrdu: boolean;
  onClose: () => void;
  onSave: (customer: any) => void;
  customer?: any;
}

const StudentForm: React.FC<StudentFormProps> = ({ isUrdu, onClose, onSave, customer }) => {
  const generateMRNumber = () => {
    const prefix = 'MR-';
    const randomNum = Math.floor(1000 + Math.random() * 9000); // Generates 4-digit number
    return `${prefix}${randomNum}`;
  };

  const [formData, setFormData] = useState({
    studentName: customer?.studentName || '',
    fatherName: customer?.fatherName || '',
    className: customer?.className || '',
    rollNumber: customer?.rollNumber || '',
    phone: customer?.phone || '',
    address: customer?.address || '',
    notes: customer?.notes || '',
  });

  const text = {
    en: {
      title: customer ? 'Edit Student' : 'Add Student',
      studentName: 'Student Name',
      fatherName: 'Father Name',
      className: 'Class',
      rollNumber: 'Roll Number',
      phone: 'Phone Number',
      address: 'Address',
      notes: 'Notes',
      save: 'Save',
      cancel: 'Cancel',
    },
    ur: {
      title: customer ? 'طالب علم میں تبدیلی' : 'طالب علم شامل کریں',
      studentName: 'طالب علم کا نام',
      fatherName: 'والد کا نام',
      className: 'کلاس',
      rollNumber: 'رول نمبر',
      phone: 'فون نمبر',
      address: 'پتہ',
      notes: 'نوٹس',
      save: 'محفوظ کریں',
      cancel: 'منسوخ',
    },
  };

  const t = isUrdu ? text.ur : text.en;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...formData,
      createdAt: customer?.createdAt || new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{t.title}</span>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>{t.studentName}</Label>
              <Input
                value={formData.studentName}
                onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                required
              />
            </div>

            <div>
              <Label>{t.fatherName}</Label>
              <Input
                value={formData.fatherName}
                onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
              />
            </div>

            <div>
              <Label>{t.className}</Label>
              <Input
                value={formData.className}
                onChange={(e) => setFormData({ ...formData, className: e.target.value })}
                required
              />
            </div>

            <div>
              <Label>{t.rollNumber}</Label>
              <Input
                value={formData.rollNumber}
                onChange={(e) => setFormData({ ...formData, rollNumber: e.target.value })}
              />
            </div>

            <div>
              <Label>{t.phone}</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>

            <div>
              <Label>{t.address}</Label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>{t.notes}</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>

            <div className="flex space-x-2">
              <Button type="submit" className="flex-1">
                <Save className="h-4 w-4 mr-2" />
                {t.save}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                {t.cancel}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentForm;
