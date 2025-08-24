import React, { useState, useEffect } from 'react';
import { getSuppliers, addSupplier, updateSupplier, deleteSupplier, UISupplier } from '@/utils/supplierService';
import { getInventory, InventoryItem } from '@/utils/inventoryService';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import { useAuditLog } from '@/contexts/AuditLogContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Search, 
  Plus, 
  Building, 
  Phone, 
  Mail,
  MapPin,
  DollarSign,
  Package,
  Calendar,
  Edit,
  Trash2,
  Eye,
  AlertCircle
} from 'lucide-react';
import SupplierForm from './SupplierForm';

interface SupplierManagementProps {
  isUrdu: boolean;
}

const SupplierManagement: React.FC<SupplierManagementProps> = ({ isUrdu }) => {
  const { logAction } = useAuditLog();



  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<UISupplier[]>([]);
  const [supplierInventoryItems, setSupplierInventoryItems] = useState<InventoryItem[]>([]);

  // Load suppliers from backend on component mount
  useEffect(() => {
    const loadBackendSuppliers = async () => {
      try {
        const list = await getSuppliers();
        setSuppliers(list);
      } catch (err) {
        console.error('Failed to fetch suppliers from backend:', err);
      }
    };
    loadBackendSuppliers();
  }, []);

  // Save suppliers to localStorage whenever they change
  useEffect(() => {
    if (suppliers.length > 0) {
      localStorage.setItem('pharmacy_suppliers', JSON.stringify(suppliers));
    }
  }, [suppliers]);

  // Fetch inventory items and purchase data for the selected supplier
  useEffect(() => {
    const fetchSupplierData = async () => {
      if (!selectedSupplier) {
        setSupplierInventoryItems([]);
        return;
      }

      // 1. Try using the embedded supplies array that now exists on the supplier document
      if (selectedSupplier.supplies && selectedSupplier.supplies.length > 0) {
        const mapped = selectedSupplier.supplies.map((supply: any) => ({
          id: supply.inventoryId || supply._id || Math.random().toString(36).substring(2, 9),
          name: supply.name,
          genericName: '',
          price: supply.cost,
          purchasePrice: supply.cost,
          salePrice: supply.cost,
          unitBuyPrice: supply.cost,
          unitSalePrice: supply.cost,
          stock: supply.quantity,
          category: '',
          expiryDate: null,
          supplier: { name: selectedSupplier.companyName },
          minStock: 0,
        }));
        setSupplierInventoryItems(mapped);
        return; // supplies found, no need to hit purchases endpoint
      }

      try {
        // 2. If supplies not present, fetch purchase records for this supplier
        const purchaseResponse = await fetch(`/api/purchases/supplier/${selectedSupplier.id}`);
        const purchaseData = await purchaseResponse.json();
        
        // Map purchases to inventory item-like objects
        const supplierItems = (purchaseData?.purchases || []).map((purchase: any) => ({
          id: purchase._id,
          name: purchase.medicineName,
          genericName: purchase.medicine?.genericName || '',
          price: purchase.unitSalePrice ?? purchase.salePricePerUnit ?? purchase.buyPricePerUnit ?? 0,
          purchasePrice: purchase.buyPricePerUnit,
          salePrice: purchase.salePricePerUnit,
          unitBuyPrice: purchase.unitBuyPrice ?? purchase.buyPricePerUnit,
          unitSalePrice: purchase.unitSalePrice ?? purchase.salePricePerUnit,
          stock: purchase.totalItems,
          category: purchase.medicine?.category || '',
          expiryDate: purchase.expiryDate,
          supplier: { name: purchase.supplierName },
          minStock: purchase.minStock || 0,
        }));

        // If purchases exist, show them; otherwise fall back to inventory records associated to this supplier
        if (supplierItems.length > 0) {
          setSupplierInventoryItems(supplierItems);
        } else {
          try {
            const allInventory = await getInventory();
            const normalize = (s?: string) => (s || '').trim().toLowerCase();
            const selId = selectedSupplier.id;
            const selName = normalize(selectedSupplier.companyName || selectedSupplier.name);
            const itemsFromInventory = allInventory.filter((item) => {
              const sup = item.supplier;
              const itemName = normalize(item.supplierName || sup?.name || (item as any).manufacturer);
              const itemId = (sup?._id || (sup as any)?.id) as string | undefined;
              return (itemId && selId && itemId === selId) || (itemName && selName && itemName === selName);
            });
            setSupplierInventoryItems(itemsFromInventory);
          } catch (fallbackErr) {
            console.error('Inventory fallback after empty purchases failed:', fallbackErr);
            setSupplierInventoryItems([]);
          }
        }

        // Update supplier's total purchases if needed
        if (purchaseData.totalAmount !== selectedSupplier.totalPurchases) {
          setSelectedSupplier(prev => ({
            ...prev,
            totalPurchases: purchaseData.totalAmount,
          }));
        }
      } catch (error) {
        console.error('Failed to fetch supplier purchase data:', error);
        // 3. Final fallback to inventory-based approach
        try {
          const allInventory = await getInventory();
          const normalize = (s?: string) => (s || '').trim().toLowerCase();
          const selId = selectedSupplier.id;
          const selName = normalize(selectedSupplier.companyName || selectedSupplier.name);
          const supplierItems = allInventory.filter(item => {
            const sup = item.supplier;
            const supplierName = normalize(item.supplier?.name || item.supplierName || (item as any).manufacturer);
            const supplierId = (sup?._id || (sup as any)?.id) as string | undefined;
            return (supplierId && selId && supplierId === selId) || (supplierName && supplierName === selName);
          });
          setSupplierInventoryItems(supplierItems);
        } catch (fallbackError) {
          console.error('Fallback inventory fetch also failed:', fallbackError);
          setSupplierInventoryItems([]);
        }
      }
    };

    fetchSupplierData();
  }, [selectedSupplier]);

  const text = {
    en: {
      title: 'Supplier Management',
      searchPlaceholder: 'Search suppliers...',
      addSupplier: 'Add Supplier',
      supplierProfile: 'Supplier Profile',
      purchaseHistory: 'Purchase History',
      outstandingDues: 'Outstanding Dues',
      companyName: 'Company Name',
      contactPerson: 'Contact Person',
      phone: 'Phone',
      email: 'Email',
      address: 'Address',
      taxId: 'Tax ID',
      totalPurchases: 'Total Purchases',
      pendingPayments: 'Pending Payments',
      lastOrder: 'Last Order',
      status: 'Status',
      active: 'Active',
      inactive: 'Inactive',
      edit: 'Edit',
      delete: 'Delete',
      view: 'View'
    },
    ur: {
      title: 'سپلائر منیجمنٹ',
      searchPlaceholder: 'سپلائر تلاش کریں...',
      addSupplier: 'سپلائر شامل کریں',
      supplierProfile: 'سپلائر پروفائل',
      purchaseHistory: 'خریداری کی تاریخ',
      outstandingDues: 'باقی واجبات',
      companyName: 'کمپنی کا نام',
      contactPerson: 'رابطہ کار',
      phone: 'فون',
      email: 'ای میل',
      address: 'پتہ',
      taxId: 'ٹیکس آئی ڈی',
      totalPurchases: 'کل خریداری',
      pendingPayments: 'بقایا ادائیگیاں',
      lastOrder: 'آخری آرڈر',
      status: 'حالت',
      active: 'فعال',
      inactive: 'غیر فعال',
      edit: 'تبدیل کریں',
      delete: 'حذف کریں',
      view: 'دیکھیں'
    }
  };

  const t = isUrdu ? text.ur : text.en;

  const filteredSuppliers = suppliers.filter(supplier =>
    (supplier.companyName && supplier.companyName.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (supplier.contactPerson && supplier.contactPerson.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (supplier.phone && supplier.phone.includes(searchTerm))
  );

  const handleSaveSupplier = async (supplierData: any) => {
    if (editingSupplier) {
      // Update existing supplier via backend
      try {
        await updateSupplier(editingSupplier.id, supplierData);
        const refreshed = await getSuppliers();
        setSuppliers(refreshed);
      } catch (err) {
        console.error('Failed to update supplier:', err);
        window.alert('Error updating supplier.');
      }
      logAction('EDIT_SUPPLIER', 
        isUrdu ? `سپلائر اپ ڈیٹ کیا گیا: ${supplierData.companyName}` : `Updated supplier: ${supplierData.companyName}`,
        'supplier',
        editingSupplier.id
      );
    } else {
      // Add new supplier via backend
      try {
        await addSupplier(supplierData);
        const refreshed = await getSuppliers();
        setSuppliers(refreshed);
      } catch (err) {
        console.error('Failed to add supplier:', err);
        window.alert('Error adding supplier.');
      }
      
      logAction('ADD_SUPPLIER', 
        isUrdu ? `نیا سپلائر شامل کیا گیا: ${supplierData.companyName}` : `Added new supplier: ${supplierData.companyName}`,
        'supplier'
      );
    }
    
    setEditingSupplier(null);
    setShowForm(false);
  };

  // Delete dialog state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UISupplier | null>(null);

  const handleEditSupplier = (supplier: any) => {
    setEditingSupplier(supplier);
    setShowForm(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    try {
      await deleteSupplier(id);
      const refreshed = await getSuppliers();
      setSuppliers(refreshed);
      logAction('DELETE_SUPPLIER',
        isUrdu ? `سپلائر حذف کیا گیا: ${deleteTarget.companyName}` : `Deleted supplier: ${deleteTarget.companyName}`,
        'supplier',
        id);
      if (selectedSupplier?.id === id) setSelectedSupplier(null);
    } catch (err) {
      console.error('Failed to delete supplier:', err);
      window.alert('Error deleting supplier.');
    }
    setShowDeleteDialog(false);
    setDeleteTarget(null);
  };

  const handleDeleteSupplier = (supplier: UISupplier) => {
    setDeleteTarget(supplier);
    setShowDeleteDialog(true);
  };





  // --- Handler for "View in Inventory" ---
  const handleViewInInventory = (item: any) => {
    // For demo/local: just alert the user. In a full app, would scroll or highlight in inventory UI.
    window.alert('View in Inventory: ' + item.name);
  };

  // --- Handler for "Add to Inventory" ---
  const handleAddToInventory = (item: any) => {
    try {
      const { getInventory, saveInventory } = require('@/utils/inventoryService');
      let inventory = getInventory();
      const existing = inventory.find((inv: any) => inv.name.toLowerCase() === item.name.toLowerCase());
      if (existing) {
        existing.stock += item.quantity;
        existing.price = item.cost;
        saveInventory([...inventory]);
        window.alert('Inventory updated: Stock increased for ' + item.name);
      } else {
        const newItem = {
          id: Date.now(),
          name: item.name,
          genericName: '',
          category: '',
          stock: item.quantity,
          minStock: 0,
          maxStock: 0,
          purchasePrice: item.cost,
          price: item.cost,
          barcode: '',
          manufacturer: selectedSupplier ? selectedSupplier.companyName : '',
          expiryDate: '',
          manufacturingDate: '',
        };
        saveInventory([...inventory, newItem]);
        window.alert('New item added to inventory: ' + item.name);
      }
    } catch (err) {
      window.alert('Error updating inventory.');
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">{t.title}</h1>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-2" />
          {t.addSupplier}
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
        <Input
          placeholder={t.searchPlaceholder}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="space-y-4">
            {filteredSuppliers.map((supplier) => (
              <Card key={supplier.id} className="cursor-pointer hover:shadow-md transition-all">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                          <Building className="h-6 w-6 text-green-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg">{supplier.companyName}</h3>
                          <p className="text-sm text-gray-600">{supplier.contactPerson}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div className="flex items-center space-x-2">
                          <Phone className="h-4 w-4 text-gray-400" />
                          <span>{supplier.phone}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Mail className="h-4 w-4 text-gray-400" />
                          <span>{supplier.email}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <MapPin className="h-4 w-4 text-gray-400" />
                          <span className="truncate">{supplier.address}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span>{t.lastOrder}: {supplier.lastOrder}</span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-4 mt-4">
                        <Badge variant="secondary">
                          {t.totalPurchases}: PKR {supplier.totalPurchases.toLocaleString()}
                        </Badge>
                        {supplier.pendingPayments > 0 ? (
                          <Badge variant="destructive">
                            <AlertCircle className="h-3 w-3 mr-1" />
                            Due: PKR {supplier.pendingPayments.toLocaleString()}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Paid</Badge>
                        )}
                        <Badge variant={supplier.status === 'active' ? 'default' : 'secondary'}>
                          {supplier.status === 'active' ? t.active : t.inactive}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button size="sm" variant="outline" onClick={() => setSelectedSupplier(supplier)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleEditSupplier(supplier)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDeleteSupplier(supplier)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {selectedSupplier && (
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>{t.supplierProfile}</CardTitle>
              </CardHeader>
              <CardContent>
                <div>
                  
                  <div className="space-y-4">
                    <div className="text-center">
                      <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Building className="h-10 w-10 text-green-600" />
                      </div>
                      <h3 className="font-semibold text-lg">{selectedSupplier.companyName}</h3>
                      <p className="text-sm text-gray-600">{selectedSupplier.contactPerson}</p>
                    </div>

                    <div className="space-y-3 text-sm">
                      <div>
                        <label className="font-medium">{t.phone}:</label>
                        <p>{selectedSupplier.phone}</p>
                      </div>
                      <div>
                        <label className="font-medium">{t.email}:</label>
                        <p>{selectedSupplier.email}</p>
                      </div>
                      <div>
                        <label className="font-medium">{t.address}:</label>
                        <p>{selectedSupplier.address}</p>
                      </div>
                      <div>
                        <label className="font-medium">{t.taxId}:</label>
                        <p>{selectedSupplier.taxId}</p>
                      </div>
                    </div>

                    {/* Supplied Items Section */}
                    <div className="mt-6">
                      <h4 className="font-semibold mb-3">Items Supplied by this Supplier</h4>
                      <div className="space-y-3">
                        {supplierInventoryItems && supplierInventoryItems.length > 0 ? (
                          supplierInventoryItems.map((item: InventoryItem, idx: number) => (
                            <div key={idx} className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <Package className="h-4 w-4 text-blue-600" />
                                    <span className="font-semibold text-gray-800">{item.name}</span>
                                    {item.genericName && (
                                      <span className="text-xs text-gray-500">({item.genericName})</span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div className="flex items-center gap-1">
                                      <DollarSign className="h-3 w-3 text-green-600" />
                                      <span className="text-gray-600">Buy Unit Price:</span>
                                      <span className="font-medium text-green-600">PKR {(item.unitBuyPrice !== undefined ? item.unitBuyPrice : (item.purchasePrice !== undefined ? item.purchasePrice : item.price)).toFixed(2)}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <span className="text-gray-600">Sell Unit Price:</span>
                                      <span className="font-medium text-orange-600">PKR {(item.unitSalePrice !== undefined ? item.unitSalePrice : (item.salePrice !== undefined ? item.salePrice : item.price)).toFixed(2)}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <span className="text-gray-600">Current Stock:</span>
                                      <span className="font-medium text-blue-600">{item.stock} units</span>
                                    </div>
                                    {item.category && (
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-600">Category:</span>
                                        <span className="font-medium text-purple-600">{item.category}</span>
                                      </div>
                                    )}
                                    {item.expiryDate && (
                                      <div className="flex items-center gap-1">
                                        <Calendar className="h-3 w-3 text-orange-600" />
                                        <span className="text-gray-600">Expires:</span>
                                        <span className="font-medium text-orange-600">{new Date(item.expiryDate).toLocaleDateString()}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex flex-col gap-2">
                                  <Badge variant={item.stock > 0 ? "default" : "destructive"} className="ml-4">
                                    {item.stock > 0 ? "In Stock" : "Out of Stock"}
                                  </Badge>
                                  {item.stock < (item.minStock || 10) && item.stock > 0 && (
                                    <Badge variant="secondary" className="ml-4 text-xs">
                                      Low Stock
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-8">
                            <Package className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                            <p className="text-gray-500 text-sm">No items have been supplied by this supplier yet.</p>
                            <p className="text-gray-400 text-xs mt-1">Items will appear here when orders are placed with this supplier.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {showDeleteDialog && deleteTarget && (
        <ConfirmDeleteDialog
          isOpen={showDeleteDialog}
          supplierName={deleteTarget.companyName}
          isUrdu={isUrdu}
          onCancel={() => { setShowDeleteDialog(false); setDeleteTarget(null); }}
          onConfirm={confirmDelete}
        />
      )}

      {showForm && (
        <SupplierForm
          isUrdu={isUrdu}
          onClose={() => {
            setShowForm(false);
            setEditingSupplier(null);
          }}
          onSave={handleSaveSupplier}
          supplier={editingSupplier}
        />
      )}
    </div>
  );
};

export default SupplierManagement;
