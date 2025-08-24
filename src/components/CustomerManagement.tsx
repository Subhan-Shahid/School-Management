import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Search, 
  Plus, 
  User, 
  Phone, 
  Mail,
  MapPin,
  Calendar,
  Edit,
  Trash2,
  Eye,
  Gift,
  Download,
  Star, 
  Building
} from 'lucide-react';
import CustomerForm from './CustomerForm';
import { customerApi } from '@/api/customerApi';
import { loyaltyManager } from '../utils/loyaltyManager';
import { reportExporter } from '../utils/reportExporter';

interface CustomerManagementProps {
  isUrdu: boolean;
}

const CustomerManagement: React.FC<CustomerManagementProps> = ({ isUrdu }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  // Adjust credit sale modal state
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [creditSales, setCreditSales] = useState<any[]>([]);
  const [selectedSaleId, setSelectedSaleId] = useState<string>('');
  const [newAmount, setNewAmount] = useState<string>('');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [savingAdjust, setSavingAdjust] = useState(false);
// Customers will be fetched from backend on mount

  const text = {
    en: {
      title: 'Customer Management',
      searchPlaceholder: 'Search customers...',
      addCustomer: 'Add Customer',
      exportReport: 'Export Report',
      name: 'Name',
      phone: 'Phone',
      email: 'Email',
      address: 'Address',
      cnic: 'CNIC',
      notes: 'Notes',
      edit: 'Edit',
      delete: 'Delete',
      view: 'View',
      customerSince: 'Customer Since',
      loyaltyPoints: 'Loyalty Points',
      totalPurchases: 'Total Purchases',
      viewLoyalty: 'View Loyalty',
      mrNumber: 'Roll Number'
    },
    ur: {
      title: 'کسٹمر منیجمنٹ',
      searchPlaceholder: 'کسٹمر تلاش کریں...',
      addCustomer: 'کسٹمر شامل کریں',
      exportReport: 'رپورٹ ایکسپورٹ',
      name: 'نام',
      phone: 'فون',
      email: 'ای میل',
      address: 'پتہ',
      cnic: 'شناختی کارڈ',
      notes: 'نوٹس',
      edit: 'تبدیل کریں',
      delete: 'حذف کریں',
      view: 'دیکھیں',
      customerSince: 'کسٹمر بننے کی تاریخ',
      loyaltyPoints: 'لائلٹی پوائنٹس',
      totalPurchases: 'کل خریداریاں',
      viewLoyalty: 'لائلٹی دیکھیں',
      mrNumber: 'رول نمبر'
    }
  };

  const t = isUrdu ? text.ur : text.en;

  // Load customers from offline storage on mount
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const data = await customerApi.getAll();
        setCustomers(data.map((c: any) => ({ ...c, id: c._id })));
      } catch (err) {
        console.error('Error fetching customers', err);
      }
    };

    // initial load
    fetchCustomers();

    // refresh on return/customer updates
    const handler = () => fetchCustomers();
    window.addEventListener('customerUpdated', handler);
    window.addEventListener('returnProcessed', handler);

    return () => {
      window.removeEventListener('customerUpdated', handler);
      window.removeEventListener('returnProcessed', handler);
    };
  }, []);

  // Save customers to offline storage whenever customers change
  

  const filteredCustomers = customers.filter(customer =>
    ( (customer.studentName || customer.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ) ||
    customer.phone.includes(searchTerm) ||
    (customer.rollNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAdjustModal = async (cust: any) => {
    try {
      setSelectedCustomer(cust);
      const res = await fetch('http://localhost:5000/api/sales');
      const all = res.ok ? await res.json() : [];
      const custId = cust._id || cust.id;
      const credits = (all || []).filter((s: any) => (s.paymentMethod === 'credit') && ((s.customerId === custId) || (s.customer?._id === custId)));
      setCreditSales(credits);
      setSelectedSaleId(credits[0]?._id || '');
      setNewAmount(credits[0]?.totalAmount?.toString?.() || '');
      setShowAdjustModal(true);
    } catch (e) {
      console.error('Failed loading credit sales', e);
    }
  };

  const submitAdjust = async () => {
    if (!selectedSaleId) return;
    setSavingAdjust(true);
    try {
      const payload = { newAmount: Number(newAmount), reason: adjustReason };
      await fetch(`http://localhost:5000/api/sales/${selectedSaleId}/adjust-credit`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      // Invalidate local caches used by reports/dashboards
      try {
        localStorage.removeItem('pharmacy_sales');
      } catch {}
      window.dispatchEvent(new Event('salesAdjusted'));
      setShowAdjustModal(false);
    } catch (e) {
      console.error('Adjust credit failed', e);
    } finally {
      setSavingAdjust(false);
    }
  };

  const handleSaveCustomer = async (customerData: any) => {
    try {
      if (editingCustomer) {
        await customerApi.update(editingCustomer._id || editingCustomer.id, customerData);
      } else {
        await customerApi.create(customerData);
      }
      const data = await customerApi.getAll();
      setCustomers(data.map((c: any) => ({ ...c, id: c._id })));
    } catch (err) {
      console.error('Error saving customer', err);
    }
    setEditingCustomer(null);
    setShowForm(false);
  };

  const handleEditCustomer = (customer: any) => {
    setEditingCustomer(customer);
    setShowForm(true);
  };

  const handleDeleteCustomer = async (customerId: string) => {
    try {
      await customerApi.remove(customerId);
      setCustomers(customers.filter(c => c.id !== customerId));
    } catch (err) {
      console.error('Error deleting customer', err);
    }
    if (selectedCustomer?.id === customerId) {
      setSelectedCustomer(null);
    }
  };

  const handleExportReport = () => {
    const exportData = reportExporter.exportCustomerReport(customers);
    reportExporter.exportToExcel(exportData);
  };

  const getLoyaltyTier = (points: number) => {
    if (points >= 2000) return { tier: 'Platinum', color: 'bg-purple-500' };
    if (points >= 1000) return { tier: 'Gold', color: 'bg-yellow-500' };
    if (points >= 500) return { tier: 'Silver', color: 'bg-gray-400' };
    return { tier: 'Bronze', color: 'bg-orange-600' };
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-headline font-poppins text-gray-900">{t.title}</h1>
        <div className="flex space-x-2">
          <Button onClick={handleExportReport} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            {t.exportReport}
          </Button>
          <Button onClick={() => setShowForm(true)} className="touch-target">
            <Plus className="h-4 w-4 mr-2" />
            {t.addCustomer}
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
        <Input
          placeholder={t.searchPlaceholder}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 font-poppins"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCustomers.map((customer) => {
          const loyaltyTier = getLoyaltyTier(customer.loyaltyPoints);
          
          return (
            <Card key={customer.id} className="hover:shadow-md transition-all animate-slide-in">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                      <User className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg font-poppins">{customer.studentName}</h3>
                      <p className="text-sm text-gray-600">Class: {customer.className}</p>
                      <div className="flex items-center space-x-2 mt-1">
                        <Badge variant="outline" className={`${loyaltyTier.color} text-white text-xs`}>
                          <Star className="h-3 w-3 mr-1" />
                          {loyaltyTier.tier}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center space-x-2">
                    <Phone className="h-4 w-4 text-gray-400" />
                    <span className="font-poppins">{customer.phone}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <MapPin className="h-4 w-4 text-gray-400" />
                    <span className="truncate font-poppins">{customer.address}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-gray-400" />
                    <span className="font-poppins">{t.customerSince}: {customer.createdAt}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-gray-600 font-poppins">Roll Number:</span>
                    <span className="font-poppins">{customer.rollNumber}</span>
                  </div>
                </div>

                {/* Loyalty and Purchase Stats */}
                <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-600 font-poppins">{t.totalPurchases}:</span>
                      <p className="font-semibold font-poppins">{customer.totalPurchases}</p>
                    </div>
                    <div>
                      <span className="text-gray-600 font-poppins">{t.loyaltyPoints}:</span>
                      <p className="font-semibold text-primary font-poppins">
                        <Gift className="h-3 w-3 inline mr-1" />
                        {customer.loyaltyPoints}
                      </p>
                    </div>
                  </div>
                </div>

                {customer.notes && (
                  <div className="mt-3 p-2 bg-gray-50 rounded text-sm">
                    <strong className="font-poppins">{t.notes}:</strong> 
                    <span className="font-poppins">{customer.notes}</span>
                  </div>
                )}

                <div className="flex justify-between items-center mt-4 pt-4 border-t">
                  <span className="text-xs text-gray-500 font-poppins">ID: {customer.id}</span>
                  <div className="flex space-x-1">
                    <Button size="sm" variant="outline" onClick={() => setSelectedCustomer(customer)} className="touch-target">
                      <Eye className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleEditCustomer(customer)} className="touch-target">
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDeleteCustomer(customer.id)} className="touch-target">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {selectedCustomer && (
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <User className="h-4 w-4 text-gray-500" />
            <span className="font-medium">{selectedCustomer.studentName}</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">{t.mrNumber}:</span>
            <span>{selectedCustomer.rollNumber}</span>
          </div>
          <div className="flex items-center space-x-2">
            <Phone className="h-4 w-4 text-gray-500" />
            <span>{selectedCustomer.phone}</span>
          </div>
          <div>
            <Button size="sm" variant="outline" onClick={() => openAdjustModal(selectedCustomer)}>
              Adjust Credit
            </Button>
          </div>
        </div>
      )}

      {/* Adjust Credit Modal */}
      {showAdjustModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-md shadow-lg w-full max-w-md p-4 space-y-3">
            <div className="text-lg font-semibold">Adjust Credit Sale</div>
            <div className="space-y-2">
              <label className="block text-sm">Select Credit Sale</label>
              <select
                className="w-full border rounded px-3 py-2"
                value={selectedSaleId}
                onChange={e => {
                  const id = e.target.value; setSelectedSaleId(id);
                  const s = creditSales.find(cs => cs._id === id);
                  setNewAmount(s?.totalAmount?.toString?.() || '');
                }}
              >
                {creditSales.map(cs => (
                  <option key={cs._id} value={cs._id}>
                    {new Date(cs.date).toLocaleDateString()} — PKR {(cs.totalAmount||0).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm">New Amount</label>
              <input
                type="number"
                min="0"
                className="w-full border rounded px-3 py-2"
                value={newAmount}
                onChange={e => setNewAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm">Reason (optional)</label>
              <input
                type="text"
                className="w-full border rounded px-3 py-2"
                value={adjustReason}
                onChange={e => setAdjustReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowAdjustModal(false)} disabled={savingAdjust}>Cancel</Button>
              <Button onClick={submitAdjust} disabled={savingAdjust || !selectedSaleId}>Save</Button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <CustomerForm
          isUrdu={isUrdu}
          onClose={() => {
            setShowForm(false);
            setEditingCustomer(null);
          }}
          onSave={handleSaveCustomer}
          customer={editingCustomer}
        />
      )}
    </div>
  );
};

export default CustomerManagement;
