import React, {
  // ... existing imports
 useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Package, 
  AlertTriangle, 
  TrendingDown, 
  Calendar,
  Search,
  Filter,
  Download,
  RefreshCw,
  Plus,
  Barcode,
  Printer,
  Trash2
} from 'lucide-react';
import BarcodeScanner from './BarcodeScanner';
import BulkImportDialog from './BulkImportDialog';
import UpdateStockDialog from './UpdateStockDialog';
import { format } from 'date-fns';
import { useToast } from '@/components/ui/use-toast';
import { DoubleConfirmDialog } from './ui/DoubleConfirmDialog';
import { InventoryItem } from '@/utils/inventoryService';
import axios from 'axios';
import { useInventory } from '@/contexts/InventoryContext';
import InventoryTable, { InventoryRow } from './InventoryTable';
import { useNotifications } from '@/contexts/NotificationsContext';

interface InventoryControlProps {
  isUrdu: boolean;
}

// Removed internal AddStockDialog, using external component
import AddStockDialog from './AddStockDialog';

export type SupplierType = { _id?: string; id?: string; name: string };

import { getMedicines } from '@/utils/medicineService';
import { getSuppliers } from '@/utils/supplierService';
const InventoryControl: React.FC<InventoryControlProps> = ({ isUrdu }) => {
  // --- Add Medicine Dialog State ---
  const [isAddMedicineDialogOpen, setIsAddMedicineDialogOpen] = useState(false);
  const [isUpdateStockOpen, setIsUpdateStockOpen] = useState(false);
  const [medicineForm, setMedicineForm] = useState({ name: '' });
  const { toast } = useToast();
  const { addNotification } = useNotifications();


  // Handler for submitting new medicine
  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicineForm.name.trim()) {
      toast({ title: 'Error', description: 'Name is required', variant: 'destructive' });
      return;
    }
    try {
      await axios.post('/api/medicines', { name: medicineForm.name.trim() });
      toast({ title: 'Success', description: 'Medicine added successfully' });
      setMedicineForm({ name: '' });
      setIsAddMedicineDialogOpen(false);
    } catch (error: any) {
      toast({ title: 'Error', description: error?.response?.data?.error || 'Failed to add medicine', variant: 'destructive' });
    }
  };

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  // Edit dialog state
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    expiryDate: '',
  });

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  // Reference for printing
  const tableRef = useRef<HTMLDivElement>(null);
  // Initialize all state at the top
  const [searchTerm, setSearchTerm] = useState('');
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  // Use inventory from context
  const { inventory, addItemToInventory, refreshInventory, lastRefreshedAt } = useInventory();

  // Low stock notification (once per distinct count)
  const lastLowStockCountRef = useRef<number>(-1);
  // Expiring soon notification (once per distinct count)
  const lastExpiringCountRef = useRef<number>(-1);
  useEffect(() => {
    const count = (inventory || []).filter(i => (i.stock ?? 0) <= (i.minStock ?? 0)).length;
    if (count > 0 && count !== lastLowStockCountRef.current) {
      addNotification(
        isUrdu
          ? `کم از کم اسٹاک کی حد میں ${count} آئٹمز ہیں`
          : `${count} items are at or below minimum stock`
      );
      lastLowStockCountRef.current = count;
    }
  }, [inventory, addNotification, isUrdu]);

  // Pending inventory state (status = 'pending')
  const [pendingInventory, setPendingInventory] = useState<InventoryItem[]>([]);

  // Transform backend AddStock record into InventoryItem
  const mapRecord = (record: any): InventoryItem => ({
    id: record._id,
    name: record.itemName ?? record.medicine?.name ?? record.name ?? '',
    genericName: record.medicine?.genericName || record.genericName || '',
    price: record.unitSalePrice ?? record.salePrice ?? 0, // legacy unit price for compatibility
  unitSalePrice: record.unitSalePrice ?? record.salePrice ?? record.unitPrice ?? record.price ?? (record.salePricePerPack && (record.packQuantity || (record.totalItems && record.quantity ? Math.round(record.totalItems / record.quantity) : undefined)) ? record.salePricePerPack / (record.packQuantity || Math.round((record.totalItems ?? 0)/(record.quantity || 1))) : undefined),
  unitBuyPrice: record.unitBuyPrice ?? record.unitPrice ?? (record.buyPricePerPack && (record.packQuantity || (record.totalItems && record.quantity ? Math.round(record.totalItems / record.quantity) : undefined)) ? record.buyPricePerPack / (record.packQuantity || Math.round((record.totalItems ?? 0)/(record.quantity || 1))) : undefined),
    quantity: record.quantity || 0,
    packQuantity: record.packQuantity || (record.totalItems && record.quantity ? Math.round(record.totalItems / record.quantity) : 1),
    stock: record.quantity ? (record.quantity * (record.packQuantity || 1)) : (record.stock || 0),
    barcode: record.medicine?.barcode || record.barcode,
    category: record.medicine?.category || record.category,
    manufacturer: record.medicine?.manufacturer || record.manufacturer,
    minStock: record.minStock,
    maxStock: record.maxStock,
    buyPricePerPack: record.buyPricePerPack ?? (record.unitBuyPrice && (record.packQuantity || (record.totalItems && record.quantity)) ? record.unitBuyPrice * (record.packQuantity || Math.round(record.totalItems / record.quantity)) : undefined),
  salePricePerPack: record.salePricePerPack ?? (record.unitSalePrice && (record.packQuantity || (record.totalItems && record.quantity)) ? record.unitSalePrice * (record.packQuantity || Math.round(record.totalItems / record.quantity)) : undefined),
  purchasePrice: record.unitBuyPrice ?? record.unitPrice,
    profitPerUnit: record.profitPerUnit ?? undefined,
  totalItems: record.totalItems ?? (record.quantity && record.packQuantity ? record.quantity * record.packQuantity : undefined),
    salePrice: record.unitSalePrice ?? record.salePrice ?? record.unitPrice ?? record.price,
    batchNo: record.batchNo || record.batchNumber,
    expiryDate: record.expiryDate,
    manufacturingDate: undefined,
    invoiceNumber: record.invoiceNumber,
    supplierName: (typeof record.supplier === 'string')
      ? record.supplier
      : (record.supplier?.name || 'Unknown Supplier'),
    status: record.status ?? 'approved',
    date: record.date ?? record.createdAt ?? (record._id ? new Date(parseInt(String(record._id).substring(0,8),16)*1000).toISOString() : undefined)
  });

  const loadPending = async () => {
    try {
      const res = await axios.get('/api/add-stock/pending');
      setPendingInventory(res.data.map(mapRecord));
    } catch (err) {
      console.error('Failed to load pending inventory', err);
    }
  };

  // initial load
  useEffect(() => {
    loadPending();
  }, []);

  // (removed old print helper to avoid duplication)
  // deprecated helper
  const generatePrintTableAll = (rows: InventoryRow[]) => {
    const cells = (content: string | number | undefined) => `<td>${content ?? '-'}</td>`;
    const header = `
      <thead><tr>
        <th>Item</th><th>Packs</th><th>Units/Pack</th><th>Buy/Pack</th><th>Sale/Pack</th>
        <th>Unit Buy</th><th>Unit Sale</th><th>Total Items</th><th>Min Stock</th>
        <th>Expiry</th><th>Invoice #</th><th>Supplier</th><th>Status</th><th>Date</th>
      </tr></thead>`;
    const bodyRows = rows.map(r => `
      <tr>
        ${cells(r.name)}
        ${cells(r.quantity)}
        ${cells(r.packQuantity)}
        ${cells(r.buyPricePerPack?.toFixed?.(2))}
        ${cells(r.salePricePerPack?.toFixed?.(2))}
        ${cells(r.unitBuyPrice?.toFixed?.(2))}
        ${cells(((r as any).unitSalePrice ?? (r as any).price)?.toFixed?.(2))}
        ${cells(r.totalItems ?? (r.quantity && r.packQuantity ? r.quantity * r.packQuantity : undefined))}
        ${cells(r.minStock)}
        ${cells(r.expiryDate ? new Date(r.expiryDate).toISOString().split('T')[0] : undefined)}
        ${cells(r.invoiceNumber)}
        ${cells(r.supplierName)}
        ${cells(r.status)}
        ${cells(r.date ? new Date(r.date).toLocaleDateString() : undefined)}
      </tr>`).join('');
    return `<table>${header}<tbody>${bodyRows}</tbody></table>`;
  };


  const handlePrintAll = () => {
    // Combine approved and pending so user gets everything
    const allRows = [...inventory, ...pendingInventory] as any[];
    const tableHtml = generatePrintTableAll(allRows);
    const printWin = window.open('', '', 'width=900,height=650');
    if (!printWin) return;

    printWin.document.open();
    printWin.document.write(`<!DOCTYPE html><html><head><title>${isUrdu ? 'انوینٹری' : 'Inventory'}</title>
      <style>
        @media print { body { margin:0; } }
        body { font-family: Arial, sans-serif; padding: 20px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ccc; padding: 4px; text-align: left; font-size: 12px; }
        thead { background: #f3f3f3; }
      </style>
    </head><body>${tableHtml}</body></html>`);
    printWin.document.close();

    printWin.onload = () => {
      printWin.focus();
      printWin.print();
    };
  };

  const refreshAll = async () => {
    await refreshInventory();
    await loadPending();
  };

  const loadInventory = async () => {
    await refreshAll();
    toast({
      title: 'Inventory Refreshed',
      description: `Refreshed at ${format(new Date(), 'PPpp')}`,
    });
  };

  const approveInventory = async (id: string) => {
    try {
      await axios.patch(`/api/add-stock/${id}/approve`);
      toast({ title: 'Approved', description: 'Item moved to inventory' });
      await refreshAll();
      addNotification(isUrdu ? 'اسٹاک آئٹم منظور ہو گیا' : 'Stock item approved');
    } catch (e) {
      toast({ title: 'Error', description: 'Failed to approve item', variant: 'destructive' });
    }
  };

  

  const rejectInventory = async (id: string) => {
    if (!confirm('Delete this pending item?')) return;
    try {
      await axios.delete(`/api/add-stock/${id}`);
      toast({ title: 'Deleted', description: 'Pending item removed' });
      await refreshAll();
    } catch (e) {
      toast({ title: 'Error', description: 'Failed to delete item', variant: 'destructive' });
    }
  };

  const [formData, setFormData] = useState({
    name: '',
    genericName: '',
    category: '',
    batchNo: '',
    stock: '0',
    minStock: '10',
    maxStock: '100',
    purchasePrice: '0',
    salePrice: '0',
    totalStockPrice: '0',
    barcode: '',
    manufacturer: '',
    supplierName: '',
    expiryDate: '',
    manufacturingDate: '',
    _lastChanged: '', // tracks which field was last edited for auto-calc
  });

  // Supplier state for dropdown and add-new
  const [suppliers, setSuppliers] = useState<SupplierType[]>([]);
  const [showAddSupplierDialog, setShowAddSupplierDialog] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState('');

  // Load suppliers for dropdown on mount
  useEffect(() => {
    const fetchSuppliers = async () => {
      try {
        // Replace with actual supplier fetching logic
        const suppliersData = await fetch('/api/suppliers').then(res => res.json());
        setSuppliers(suppliersData);
      } catch (error) {
        console.error('Failed to fetch suppliers:', error);
      }
    };
    
    fetchSuppliers();
  }, []);

  const [showBarcodeScannerInForm, setShowBarcodeScannerInForm] = useState(false);
  
  // No need to fetch inventory here; handled by context

  
  // Auto-calculate totalStockPrice or purchasePrice based on user input
  useEffect(() => {
    const stock = Number(formData.stock) || 0;
    const purchasePrice = Number(formData.purchasePrice) || 0;
    // Only auto-calculate if user is editing stock or purchasePrice directly
    if (formData._lastChanged === 'stock' || formData._lastChanged === 'purchasePrice') {
      const totalStockPrice = (stock * purchasePrice).toFixed(2);
      if (formData.totalStockPrice !== totalStockPrice) {
        setFormData(prev => ({
          ...prev,
          totalStockPrice,
        }));
      }
    }
    // If user is editing totalStockPrice directly, update purchasePrice
    if (formData._lastChanged === 'totalStockPrice') {
      if (stock > 0) {
        const calculatedPurchasePrice = (Number(formData.totalStockPrice) / stock).toFixed(2);
        if (formData.purchasePrice !== calculatedPurchasePrice) {
          setFormData(prev => ({
            ...prev,
            purchasePrice: calculatedPurchasePrice,
          }));
        }
      }
    }
  }, [formData.stock, formData.purchasePrice, formData.totalStockPrice, formData._lastChanged]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    // Handle auto-calculation triggers
    if (name === 'stock' || name === 'purchasePrice') {
      setFormData(prev => ({
        ...prev,
        [name]: value,
        _lastChanged: name
      }));
    } else if (name === 'totalStockPrice') {
      setFormData(prev => ({
        ...prev,
        totalStockPrice: value,
        _lastChanged: 'totalStockPrice'
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };
  
  // Add new inventory item via backend API
  const handleSaveInventory = async (item: InventoryItem) => {
    try {
      await axios.post('/api/inventory', item);
      await loadInventory();
      setIsAddDialogOpen(false);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to add inventory', variant: 'destructive' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newItem: InventoryItem = {
      id: Date.now().toString(),
      name: formData.name,
      genericName: formData.genericName,
      category: formData.category,
      batchNo: formData.batchNo,
      stock: Number(formData.stock) || 0,
      minStock: Number(formData.minStock) || 10,
      maxStock: Number(formData.maxStock) || 100,
      purchasePrice: Number(formData.purchasePrice) || 0,
      salePrice: Number(formData.salePrice) || 0,
      price: Number(formData.salePrice) || 0, // For compatibility
      barcode: formData.barcode,
      manufacturer: formData.manufacturer,
      supplierName: formData.supplierName,
      expiryDate: formData.expiryDate,
      manufacturingDate: formData.manufacturingDate
    };

    handleSaveInventory(newItem);
    
    // Reset form
    setFormData({
      name: '',
      genericName: '',
      category: '',
      batchNo: '',
      stock: '0',
      minStock: '10',
      maxStock: '100',
      purchasePrice: '0',
      salePrice: '0',
      totalStockPrice: '0',
      barcode: '',
      manufacturer: '',
      supplierName: '',
      expiryDate: '',
      manufacturingDate: '',
      _lastChanged: '',
    });
    
    setIsAddDialogOpen(false);
  };

  // Add new supplier handler
  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierName.trim()) return;
    const newSup = { id: Date.now().toString(), name: newSupplierName.trim() };
    setSuppliers((prev) => [...prev, newSup]);
    setFormData(prev => ({ ...prev, supplierName: newSup.name }));
    setShowAddSupplierDialog(false);
    setNewSupplierName('');
  };

  const handleBarcodeScanned = (barcode: string) => {
    setSearchTerm(barcode);
    setShowBarcodeScanner(false);
    
    // If we find a matching product, select it
    const matchingItem = inventory.find(item => 
      item.barcode?.toLowerCase() === barcode.toLowerCase()
    );
    
    if (matchingItem) {
      // You might want to handle the matching item (e.g., select it in the UI)
      console.log('Found matching item:', matchingItem);
      
      // Show a toast notification
      toast({
        title: isUrdu ? 'مصنوعات ملی' : 'Product Found',
        description: isUrdu 
          ? `${matchingItem.name} - ${matchingItem.stock || 0} دستیاب`
          : `${matchingItem.name} - ${matchingItem.stock || 0} in stock`,
        variant: 'default' as const
      });
    } else {
      // If no matching item found, offer to add it
      if (confirm(isUrdu 
        ? 'کوئی مماثل مصنوعات نہیں ملی۔ کیا آپ اسے نئی مصنوعات کے طور پر شامل کرنا چاہیں گے؟' 
        : 'No matching product found. Would you like to add it as a new item?')) {
        setFormData(prev => ({
          ...prev,
          barcode: barcode,
          name: '',
          stock: '0',
          price: '0',
          purchasePrice: '0',
          minStock: '0',
          maxStock: '0'
        }));
        setIsAddDialogOpen(true);
      }
    }
  };

  // Open edit dialog and populate form
  const handleEditItem = (row: InventoryRow) => {
    // find full item with extra fields if available
    const full = inventory.find(i => String(i.id) === String(row.id)) as InventoryItem | undefined;
    const item = full ?? (row as unknown as InventoryItem);
    setEditItem(item);
    setEditForm({
      name: String(item.name ?? ''),
      expiryDate: item.expiryDate ? new Date(item.expiryDate).toISOString().split('T')[0] : '',
    });
  };

  const handleEditFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const handleUpdateItem = async () => {
    if (!editItem) return;
    try {
      // Normalize expiry date to yyyy-mm-dd
      let expiryNormalized: string | undefined = undefined;
      if (editForm.expiryDate) {
        const v = editForm.expiryDate.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
          expiryNormalized = v;
        } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v)) {
          const [m, d, y] = v.split('/').map((x) => Number(x));
          const mm = String(m).padStart(2, '0');
          const dd = String(d).padStart(2, '0');
          expiryNormalized = `${y}-${mm}-${dd}`;
        }
      }
      const payload: any = {};
      if (editForm.name && editForm.name.trim() !== '') payload.name = editForm.name.trim();
      if (expiryNormalized) payload.expiryDate = expiryNormalized;
      await axios.put(`/api/inventory/${editItem.id}`, payload);
      toast({ title: 'Success', description: 'Item updated' });
      setEditItem(null);
      await refreshInventory();
    } catch (e: any) {
      console.error('Update item failed:', e?.response?.data || e);
      const message =
        (e?.response?.data?.error && e?.response?.data?.details
          ? `${e.response.data.error}: ${e.response.data.details}`
          : e?.response?.data?.error) || e?.message || 'Failed to update item';
      toast({ title: 'Error', description: message, variant: 'destructive' });
    }
  };

  const categories = [
    'Tablets',
    'Syrups',
    'Capsules',
    'Injections',
    'Ointments',
    'Drops',
    'Inhalers',
    'Suppositories',
    'Analgesic',
    'Antibiotic',
    'Antacid',
    'Antihistamine',
    'Antidepressant',
    'Antidiabetic',
    'Antihypertensive',
    'Antiviral',
    'Antiseptic',
    'Antipyretic',
    'Other'
  ];

  const text = {
    en: {
      title: 'Inventory Control',
      searchPlaceholder: 'Search inventory...',
      all: 'All Items',
      lowStock: 'Low Stock',
      expiring: 'Expiring Soon',
      outOfStock: 'Out of Stock',
      review: 'Pending Review',
      stockValue: 'Total Stock Value',
      lowStockItems: 'Low Stock Items',
      expiringItems: 'Expiring Soon',
      outOfStockItems: 'Out of Stock',
      refresh: 'Refresh',
      export: 'Export',
      filter: 'Filter',
      medicine: 'Medicine',
      category: 'Category',
      stock: 'Stock',
      expiry: 'Expiry',
      value: 'Value',
      status: 'Status'
    },
    ur: {
      title: 'انوینٹری کنٹرول',
      searchPlaceholder: 'انوینٹری تلاش کریں...',
      all: 'تمام اشیاء',
      lowStock: 'کم اسٹاک',
      expiring: 'ختم ہونے والی',
      outOfStock: 'اسٹاک ختم',
      review: 'زیرِ جائزہ',
      stockValue: 'کل اسٹاک کی قیمت',
      lowStockItems: 'کم اسٹاک کی اشیاء',
      expiringItems: 'ختم ہونے والی اشیاء',
      outOfStockItems: 'ختم شدہ اشیاء',
      refresh: 'تازہ کریں',
      export: 'ایکسپورٹ',
      filter: 'فلٹر',
      medicine: 'دوا',
      category: 'قسم',
      stock: 'اسٹاک',
      expiry: 'ختم ہونے کی تاریخ',
      value: 'قیمت',
      status: 'حالت'
    }
  };

  const t = isUrdu ? text.ur : text.en;

  // Helper functions
  // Consider an item "expiring soon" if it's within thresholdDays (default 30)
  const isExpiringSoon = (expiryDate: string, thresholdDays: number = 30) => {
    if (!expiryDate) return false;
    const expiry = new Date(expiryDate);
    if (isNaN(expiry.getTime())) return false;
    const today = new Date();
    const threshold = new Date(today.getTime() + (thresholdDays * 24 * 60 * 60 * 1000));
    return expiry <= threshold;
  };

  const getStockStatus = (stock: number, minStock: number) => {
    if (stock === 0) return { status: 'Out of Stock', color: 'destructive', icon: AlertTriangle };
    if (stock <= minStock) return { status: 'Low Stock', color: 'secondary', icon: TrendingDown };
    return { status: 'In Stock', color: 'default', icon: Package };
  };

  // Notify on expiring soon (includes already expired)
  useEffect(() => {
    const count = (inventory || []).filter(item => isExpiringSoon(item.expiryDate)).length;
    if (count > 0 && count !== lastExpiringCountRef.current) {
      addNotification(
        isUrdu
          ? `${count} آئٹمز کی میعاد ختم ہو چکی ہے یا اگلے 30 دنوں میں ختم ہونے والی ہیں`
          : `${count} items are expired or expiring within 30 days`
      );
      lastExpiringCountRef.current = count;
    }
  }, [inventory, addNotification, isUrdu]);

  // Calculate inventory metrics
  const inventoryValue = inventory.reduce((sum, item) => sum + ((item.price || 0) * (item.stock || 0)), 0);
  const lowStockCount = inventory.filter(item => (item.stock ?? 0) > 0 && (item.stock ?? 0) <= (item.minStock ?? 0)).length;
  const expiringCount = inventory.filter(item => isExpiringSoon(item.expiryDate)).length;
  const outOfStockCount = inventory.filter(item => (item.stock ?? 0) === 0).length;

  const filterInventory = () => {
    // Base list depends on active tab
    const baseList = activeTab === 'review' ? pendingInventory : inventory;
    const filteredItems = baseList.filter(item => {
            const lowerSearch = searchTerm.trim().toLowerCase();
      const matchesSearch = lowerSearch === '' || (
        (item.name ?? '').toLowerCase().includes(lowerSearch) ||
        (item.genericName ?? '').toLowerCase().includes(lowerSearch) ||
        (item.category ?? '').toLowerCase().includes(lowerSearch) ||
        (item.barcode ?? '').toLowerCase().includes(lowerSearch)
      );
      
      if (activeTab === 'review') return matchesSearch && (item.status ?? 'approved') === 'pending';
      if (activeTab === 'lowStock') return matchesSearch && (item.stock ?? 0) <= (item.minStock ?? 0);
      if (activeTab === 'expiring') return matchesSearch && isExpiringSoon(item.expiryDate ?? '');
      if (activeTab === 'outOfStock') return matchesSearch && (item.stock ?? 0) === 0;
      if (activeTab === 'pending') return matchesSearch && (item.status ?? 'approved') === 'pending';
      
      return matchesSearch;
    });
    return filteredItems;
  };

  const filteredInventory = filterInventory();

  // Build a printable HTML table from currently filtered rows with full detail columns
  const buildPrintTable = (rows: typeof filteredInventory) => {
    const header = `
      <thead>
        <tr>
          <th>Item</th><th>Packs</th><th>Units/Pack</th><th>Buy/Pack</th><th>Sale/Pack</th>
          <th>Unit Buy</th><th>Unit Sale</th><th>Profit/Unit</th><th>Total Items</th><th>Unit Price</th>
          <th>Invoice #</th><th>Category</th><th>Supplier</th><th>Expiry</th><th>Min Stock</th><th>Date</th>
        </tr>
      </thead>`;
    const body = rows.map(r => {
      const expiry = r.expiryDate ? new Date(r.expiryDate).toISOString().split('T')[0] : '-';
      return `<tr>
        <td>${r.name}</td>
        <td style="text-align:center">${r.quantity ?? '-'}</td>
        <td style="text-align:center">${r.packQuantity ?? '-'}</td>
        <td style="text-align:center">${r.buyPricePerPack ?? '-'}</td>
        <td style="text-align:center">${r.salePricePerPack ?? '-'}</td>
        <td style="text-align:center">${r.unitBuyPrice ?? '-'}</td>
        <td style="text-align:center">${r.unitSalePrice ?? (r.price ?? '-') }</td>
        <td style="text-align:center">${r.profitPerUnit ?? '-'}</td>
        <td style="text-align:center">${r.totalItems ?? '-'}</td>
        <td style="text-align:center">${(r.unitSalePrice ?? r.price ?? (r.salePricePerPack && r.packQuantity ? (r.salePricePerPack / r.packQuantity).toFixed?.(2) : '-'))}</td>
        <td>${r.invoiceNumber ?? '-'}</td>
        <td>${r.category ?? '-'}</td>
        <td>${r.supplierName ?? '-'}</td>
        <td style="text-align:center">${expiry}</td>
        <td style="text-align:center">${r.minStock ?? '-'}</td>
        <td>${r.date ? new Date(r.date).toLocaleDateString() : '-'}</td>
      </tr>`;}).join('');
    return `<table style="width:100%;border-collapse:collapse;font-size:12px">${header}<tbody>${body}</tbody></table>`;
  };

  const handlePrint = () => {
    const htmlContent = `<!DOCTYPE html><html><head><title>Inventory Print</title>
      <style>@media print { body{ margin:0 } table{ border-collapse:collapse; width:100% } th,td{ border:1px solid #ddd; padding:4px; font-size:12px; } th{ background:#f3f4f6; } }</style>
    </head><body>${buildPrintTable(filteredInventory)}</body></html>`;

    const w = window.open('', '_blank', 'width=900,height=600');
    if (!w) return;

    // Write content and wait for the new window to finish loading before printing
    w.document.open();
    w.document.write(htmlContent);
    w.document.close();

    w.onload = () => {
      w.focus();
      w.print();
      // Give the browser some time to show the print dialog before closing the tab
      setTimeout(() => w.close(), 500);
    };
  };

  // Double confirmation dialog for deletion
  const deleteChecklist = [
    isUrdu ? 'میں تصدیق کرتا ہوں کہ یہ عمل ناقابل واپسی ہے۔' : 'I understand this action cannot be undone.',
    isUrdu ? 'میں نے اس اسٹاک آئٹم کو چیک کر لیا ہے اور مستقل طور پر حذف کرنا چاہتا ہوں۔' : 'I have reviewed the item and wish to permanently delete it.'
  ];

  const handleDeleteInventory = (id: string | number) => {
    setDeleteTargetId(String(id));
    setShowDeleteDialog(true);
  };

  const confirmDeleteInventory = () => {
    if (deleteTargetId === null) return;
    const updatedInventory = inventory.filter(item => String(item.id) !== String(deleteTargetId));
    
    // Hide inventory item via backend API (non-destructive; keeps purchases intact)
    axios.patch(`/api/add-stock/${deleteTargetId}/hide`)
      .then(() => {
        loadInventory();
        setShowDeleteDialog(false);
        setDeleteTargetId(null);
        toast({
          title: isUrdu ? 'کامیابی' : 'Success',
          description: isUrdu 
            ? 'آئٹم اب انوینٹری میں نظر نہیں آئے گا (خریداری متاثر نہیں ہوگی)' 
            : 'Item is now hidden from inventory (purchases unaffected)',
        });
      })
      .catch((e: any) => {
        const msg = e?.response?.data?.error || e?.message || 'Failed to hide item';
        toast({ title: 'Error', description: msg, variant: 'destructive' });
        console.error('Hide item failed:', e?.response?.data || e);
      });
  };

  const cancelDeleteInventory = () => {
    setShowDeleteDialog(false);
    setDeleteTargetId(null);
  };



  return (
    <React.Fragment>
      <div>
        {/* Header */}
        <div className="flex justify-between items-center">
  <h1 className="text-3xl font-bold text-gray-900">{t.title}</h1>
  <div className="flex space-x-2">
    {/* Add New Stock Button */}
    <Button variant="default" onClick={() => setIsUpdateStockOpen(true)}>
      {isUrdu ? 'اسٹاک اپ ڈیٹ کریں' : 'Update Stock'}
    </Button>

    {/* Add New Stock Dialog */}
    <Dialog open={isAddMedicineDialogOpen} onOpenChange={setIsAddMedicineDialogOpen}>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isUrdu ? 'نئی دوا شامل کریں' : 'Add New Medicine'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleAddMedicine} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="medicineName">{isUrdu ? 'ادویات کا نام' : 'Medicine Name'} <span className="text-red-500">*</span></Label>
            <Input
              id="medicineName"
              name="medicineName"
              value={medicineForm.name}
              onChange={e => setMedicineForm({ ...medicineForm, name: e.target.value })}
              placeholder={isUrdu ? 'ادویات کا نام درج کریں' : 'Enter medicine name'}
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setIsAddMedicineDialogOpen(false)}>
              {isUrdu ? 'منسوخ' : 'Cancel'}
            </Button>
            <Button type="submit">{isUrdu ? 'محفوظ کریں' : 'Save'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    {/* Add Inventory Button */}
    <AddStockDialog 
      onStockAdded={loadInventory}
      onCancel={() => setIsAddDialogOpen(false)}
    />
    <BulkImportDialog onImported={refreshAll} />
    <Button variant="outline" onClick={loadInventory}>
      <RefreshCw className="h-4 w-4 mr-2" />
      {t.refresh}
    </Button>
    <Button 
      variant="outline" 
      onClick={async () => {
        try {
                  // Get the button element to update its state
                  const exportButton = document.querySelector('button:has(> svg.download-icon)') as HTMLButtonElement;
                  if (exportButton) {
                    exportButton.disabled = true;
                    const originalContent = exportButton.innerHTML;
                    exportButton.innerHTML = isUrdu 
                      ? '<svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-current inline" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download h-4 w-4 mr-1"><path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> برآمد ہو رہا ہے...'
                      : '<svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-current inline" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download h-4 w-4 mr-1"><path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Exporting...';
                
                  // Get the current date for the filename
                  const today = new Date().toISOString().split('T')[0];
                  
                  // Define CSV headers to match AddStock collection
                  const headers = [
                    '_id',
                    'itemName',
                    'quantity',
                    'packQuantity',
                    'buyPricePerPack',
                    'salePricePerPack',
                    'unitBuyPrice',
                    'unitSalePrice',
                    'profitPerUnit',
                    'totalItems',
                    'unitPrice',
                    'totalPrice',
                    'invoiceNumber',
                    'category',
                    'supplier',
                    'expiryDate',
                    'minStock',
                    'status',
                    'date'
                  ];

                  // Format data for CSV based on current filtered rows with sensible fallbacks
                  const rows = filteredInventory.map((item: any) => {
                    const id = item.id ?? item._id ?? '';
                    const name = item.itemName ?? item.name ?? '';
                    const quantity = item.quantity ?? item.stock ?? 0; // packs
                    const packQuantity = item.packQuantity ?? (item.totalItems && item.quantity ? Math.round(item.totalItems / item.quantity) : undefined);
                    const unitBuyPrice = item.unitBuyPrice ?? (item.buyPricePerPack && packQuantity ? item.buyPricePerPack / packQuantity : undefined) ?? undefined;
                    const unitSalePrice = item.unitSalePrice ?? item.price ?? (item.salePricePerPack && packQuantity ? item.salePricePerPack / packQuantity : undefined) ?? undefined;
                    const buyPricePerPack = item.buyPricePerPack ?? (unitBuyPrice !== undefined && packQuantity ? unitBuyPrice * packQuantity : undefined);
                    const salePricePerPack = item.salePricePerPack ?? (unitSalePrice !== undefined && packQuantity ? unitSalePrice * packQuantity : undefined);
                    const totalItems = item.totalItems ?? (quantity && packQuantity ? quantity * packQuantity : undefined);
                    const profitPerUnit = item.profitPerUnit ?? ((unitSalePrice !== undefined && unitBuyPrice !== undefined) ? (unitSalePrice - unitBuyPrice) : undefined);
                    const unitPrice = item.unitPrice ?? unitSalePrice ?? item.price ?? undefined;
                    const totalPrice = item.totalPrice ?? (
                      (salePricePerPack !== undefined && quantity !== undefined) ? salePricePerPack * quantity :
                      (unitSalePrice !== undefined && totalItems !== undefined) ? unitSalePrice * totalItems : undefined
                    );
                    const invoiceNumber = item.invoiceNumber ?? '';
                    const category = item.category ?? '';
                    // Always export supplier as a plain string name
                    const supplierNameStr = (item as any).supplierName ?? (item as any).supplier?.name ?? '';
                    const expiryDate = item.expiryDate ?? '';
                    const minStock = item.minStock ?? '';
                    const status = item.status ?? '';
                    const date = item.date ?? item.createdAt ?? '';

                    // CSV-safe quoting for textual values
                    const q = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                    const nf = (v: any) => v === undefined || v === null || v === '' || isNaN(Number(v)) ? '' : Number(v).toFixed(2);

                    return [
                      id,
                      q(name),
                      quantity ?? '',
                      packQuantity ?? '',
                      nf(buyPricePerPack),
                      nf(salePricePerPack),
                      nf(unitBuyPrice),
                      nf(unitSalePrice),
                      nf(profitPerUnit),
                      totalItems ?? '',
                      nf(unitPrice),
                      nf(totalPrice),
                      q(invoiceNumber),
                      q(category),
                      q(supplierNameStr),
                      expiryDate ? new Date(expiryDate).toISOString() : '',
                      minStock,
                      q(status),
                      date ? new Date(date).toISOString() : ''
                    ];
                  });

                  // Create CSV content with BOM for Excel
                  const csvContent = [
                    '\uFEFF' + headers.join(','),
                    ...rows.map(cols => cols.join(','))
                  ].join('\r\n');

                  // Create and trigger download
                  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.setAttribute('href', url);
                  link.setAttribute('download', `inventory_export_${today}.csv`);
                  link.style.visibility = 'hidden';
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  
                  // Clean up
                  setTimeout(() => URL.revokeObjectURL(url), 100);

                  // Show success message
                  toast({
                    title: isUrdu ? 'برآمدگی کامیاب' : 'Export Successful',
                    description: isUrdu 
                      ? `انوینٹری کی ${rows.length} اشیاء کامیابی سے برآمد ہو گئی ہیں` 
                      : `Successfully exported ${rows.length} items`,
                    duration: 3000
                  });

                  // Notification for CSV export
                  addNotification(
                    isUrdu
                      ? `CSV ایکسپورٹ مکمل: ${rows.length} آئٹمز`
                      : `CSV export completed: ${rows.length} items`
                  );

                  // Reset button state
                  if (exportButton) {
                    setTimeout(() => {
                      if (exportButton) {
                        exportButton.disabled = false;
                        exportButton.innerHTML = originalContent;
                      }
                    }, 500);
                  }
                }
              } catch (error) {
                console.error('Export failed:', error);
                toast({
                  title: isUrdu ? 'برآمدگی میں خرابی' : 'Export Failed',
                  description: isUrdu 
                    ? 'انوینٹری ڈیٹا برآمد کرتے وقت خرابی آئی ہے' 
                    : 'Failed to export inventory data',
                  variant: 'destructive',
                  duration: 3000
                });
                
                // Reset button state on error
                const exportButton = document.querySelector<HTMLButtonElement>('button:has(> svg.download-icon)');
                if (exportButton) {
                  exportButton.disabled = false;
                  exportButton.innerHTML = isUrdu 
                    ? '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download h-4 w-4 mr-1"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>برآمد کریں'
                    : '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download h-4 w-4 mr-1"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>Export';
                }
              }
            }}
          >
            <Download className="h-4 w-4 mr-2 download-icon" />
            {t.export}
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.stockValue}</p>
                <p className="text-2xl font-bold text-green-600">PKR {inventoryValue.toLocaleString()}</p>
              </div>
              <Package className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.lowStockItems}</p>
                <p className="text-2xl font-bold text-yellow-600">{lowStockCount}</p>
              </div>
              <TrendingDown className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.expiringItems}</p>
                <p className="text-2xl font-bold text-orange-600">{expiringCount}</p>
              </div>
              <Calendar className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.outOfStockItems}</p>
                <p className="text-2xl font-bold text-red-600">{outOfStockCount}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <div className="flex space-x-4">
        <div className="relative flex items-center w-full">
          <Input
            placeholder={isUrdu ? 'ادویات تلاش کریں یا بار کوڈ اسکین کریں...' : 'Search medicines or scan barcode...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pr-10"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-0 h-8 w-8"
            onClick={() => setShowBarcodeScanner(!showBarcodeScanner)}
            title={isUrdu ? 'بار کوڈ اسکین کریں' : 'Scan Barcode'}
          >
            <Barcode className="h-4 w-4" />
          </Button>
        </div>
        {showBarcodeScanner && (
          <div className="mt-2 p-3 border rounded-md bg-muted/20">
            <BarcodeScanner 
              onScan={handleBarcodeScanned} 
              isUrdu={isUrdu} 
            />
          </div>
        )}
        <Button variant="outline" onClick={handlePrint}>
           <Printer className="h-4 w-4 mr-2" />
           {isUrdu ? 'پرنٹ' : 'Print'}
         </Button>
         <Button variant="outline">
           <Filter className="h-4 w-4 mr-2" />
          {t.filter}
        </Button>
      </div>
      {showBarcodeScanner && (
        <div className="mt-2 p-3 border rounded-md bg-muted/20">

          <BarcodeScanner 
            onScan={handleBarcodeScanned} 
            isUrdu={isUrdu} 
          />
        </div>
      )}
      <Button variant="outline">
        <Filter className="h-4 w-4 mr-2" />
        {t.filter}
      </Button>
    </div>
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList>
        {[
          { id: 'all', label: t.all },
          { id: 'review', label: t.review },
          { id: 'lowStock', label: t.lowStock },
          { id: 'expiring', label: t.expiring },
          { id: 'outOfStock', label: t.outOfStock }
        ].map(tab => (
          <TabsTrigger 
            key={`tab-${tab.id}`} 
            value={tab.id}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value={activeTab} className="mt-6">
        <div ref={tableRef}>
          <InventoryTable
          items={filteredInventory.map(item => ({
            id: item.id,
            name: item.name,
            quantity: item.quantity ?? item.packs ?? item.stock ?? 0,
            totalItems: item.totalItems ?? item.stock ?? 0,
            minStock: item.minStock,
            price: item.price,
            unitSalePrice: item.unitSalePrice, // pass correct sell unit price
            expiryDate: item.expiryDate, // pass expiry date
            invoiceNumber: item.invoiceNumber,
            category: item.category,
             supplierName: item.supplier?.name ?? item.supplierName ?? '',
            status: item.status
          }))}
          {...(activeTab === 'review'
            ? { onApprove: approveInventory, onReject: rejectInventory }
            : { onEdit: handleEditItem, onDelete: handleDeleteInventory })}
        />
        </div>
         
      </TabsContent>

    </Tabs>
    
    {/* Edit Item Dialog */}
      {editItem && (
        <Dialog open={!!editItem} onOpenChange={(open) => { if (!open) setEditItem(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{isUrdu ? 'آئٹم ترمیم کریں' : 'Edit Item'}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4 bg-gray-50 rounded-md p-3 hover:bg-gray-100 transition">
                <Label className="text-right">{isUrdu ? 'آئٹم نام' : 'Item Name'}</Label>
                <Input name="name" type="text" value={editForm.name} onChange={handleEditFormChange} className="sm:col-span-3" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4 bg-gray-50 rounded-md p-3 hover:bg-gray-100 transition">
                <Label className="text-right">{isUrdu ? 'معیاد ختم ہونے کی تاریخ' : 'Expiry Date'}</Label>
                <Input name="expiryDate" type="date" value={editForm.expiryDate} onChange={handleEditFormChange} className="sm:col-span-3" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditItem(null)}>
                {isUrdu ? 'منسوخ' : 'Cancel'}
              </Button>
              <Button onClick={handleUpdateItem}>
                {isUrdu ? 'محفوظ کریں' : 'Save'}
              </Button>
            </div>
          </DialogContent>
          <DialogClose />
        </Dialog>
      )}

      {/* Update Stock Dialog */}
      <UpdateStockDialog open={isUpdateStockOpen} onOpenChange={setIsUpdateStockOpen} onStockUpdated={refreshAll} />

      {/* Add Supplier Dialog */}
    <Dialog open={showAddSupplierDialog} onOpenChange={setShowAddSupplierDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isUrdu ? 'نیا سپلائر شامل کریں' : 'Add New Supplier'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleAddSupplier}>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newSupplierName">{isUrdu ? 'سپلائر کا نام' : 'Supplier Name'} <span className="text-red-500">*</span></Label>
              <Input
                id="newSupplierName"
                name="newSupplierName"
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                placeholder={isUrdu ? 'سپلائر کا نام درج کریں' : 'Enter supplier name'}
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setShowAddSupplierDialog(false)}>
              {isUrdu ? 'منسوخ' : 'Cancel'}
            </Button>
            <Button type="submit">
              {isUrdu ? 'سپلائر شامل کریں' : 'Add Supplier'}
            </Button>
          </div>
        </form>
      </DialogContent>
      <DialogClose />
    </Dialog>
    {/* Double Confirm Dialog for Deletion */}
    <DoubleConfirmDialog
      open={showDeleteDialog}
      title={isUrdu ? 'کیا آپ واقعی یہ اسٹاک آئٹم حذف کرنا چاہتے ہیں؟' : 'Are you sure you want to delete this inventory item?'}
      description={isUrdu ? 'یہ عمل ناقابل واپسی ہے۔ براہ کرم تصدیق کریں کہ آپ اس اسٹاک آئٹم کو مستقل طور پر حذف کرنا چاہتے ہیں۔' : 'This action is irreversible. Please confirm you want to permanently delete this inventory item.'}
      checklist={deleteChecklist}
      confirmLabel={isUrdu ? 'حذف کریں' : 'Delete'}
      cancelLabel={isUrdu ? 'منسوخ' : 'Cancel'}
      onConfirm={confirmDeleteInventory}
      onCancel={cancelDeleteInventory}
    />
  </React.Fragment>
  );
};
export default InventoryControl;
