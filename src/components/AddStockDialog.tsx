import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Package, Plus } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import api from '@/services/api';
import BarcodeScanner from './BarcodeScanner';

import { getSuppliers } from '@/utils/supplierService';

export type SupplierType = { _id?: string; id?: string; name: string };

interface AddStockDialogProps {
  onStockAdded: () => void;
  onCancel: () => void;
}

const AddStockDialog: React.FC<AddStockDialogProps> = ({ onStockAdded, onCancel }) => {
  const [open, setOpen] = useState(false);
  
  
  
  const [itemName, setItemName] = useState<string>('');
  const [suppliers, setSuppliers] = useState<SupplierType[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [barcode, setBarcode] = useState<string>('');
  const [numPacks, setNumPacks] = useState<string>('');
  const [packQuantity, setPackQuantity] = useState<string>('');
  const [buyPricePerPack, setBuyPricePerPack] = useState<string>('');
  const [salePricePerPack, setSalePricePerPack] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [newSupplierName, setNewSupplierName] = useState<string>('');
  const [showNewSupplierField, setShowNewSupplierField] = useState<boolean>(false);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [purchaseDate, setPurchaseDate] = useState<string>('');
  const [minStock, setMinStock] = useState<string>('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const itemNameInputRef = useRef<HTMLInputElement | null>(null);

  const { toast } = useToast();

  const totalItems = useMemo(() => {
    const packs = parseInt(numPacks);
    const pq = parseInt(packQuantity);
    if (!isNaN(packs) && !isNaN(pq)) return packs * pq;
    return '';
  }, [numPacks, packQuantity]);

  const unitPrice = useMemo(() => {
    const pq = parseFloat(packQuantity);
    const sp = parseFloat(salePricePerPack);
    if (!isNaN(pq) && pq > 0 && !isNaN(sp)) return (sp / pq).toFixed(2);
    return '';
  }, [packQuantity, salePricePerPack]);

  const unitBuyPrice = useMemo(() => {
    const pq = parseFloat(packQuantity);
    const bp = parseFloat(buyPricePerPack);
    if (!isNaN(pq) && pq > 0 && !isNaN(bp)) return (bp / pq).toFixed(2);
    return '';
  }, [packQuantity, buyPricePerPack]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const sups = await getSuppliers();
        setSuppliers(sups as SupplierType[]);
      } catch (e) {
        toast({ title: 'Error', description: 'Failed to fetch suppliers', variant: 'destructive' });
      }
    };
    fetchData();
  }, [toast]);

  // Keyboard-wedge scanner support: capture fast keystrokes and fill barcode
  useEffect(() => {
    if (!open) return;
    let buffer = '';
    let lastTime = 0;
    const threshold = 50; // ms between keys to consider as scanner
    let scanning = false;
    let inactivityTimer: number | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      const now = Date.now();
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      // If user is typing into the barcode field, don't intercept
      if (activeEl && barcodeInputRef.current && activeEl === barcodeInputRef.current) return;

      if (e.key === 'Enter') {
        if (scanning && buffer.length >= 6) {
          e.preventDefault();
          e.stopPropagation();
          setBarcode(buffer);
          setTimeout(() => barcodeInputRef.current?.focus(), 0);
        }
        buffer = '';
        lastTime = 0;
        scanning = false;
        if (inactivityTimer) { window.clearTimeout(inactivityTimer); inactivityTimer = null; }
        return;
      }

      if (e.key.length === 1) {
        const isDigit = /[0-9]/.test(e.key);
        const isInput = tag === 'input' || tag === 'textarea';
        const isSelect = tag === 'select';
        const delta = now - lastTime;

        // Start scanning when first char is a digit and focus is Item Name or non-input/select
        if (!scanning && isDigit && buffer === '' && ((itemNameInputRef.current && activeEl === itemNameInputRef.current) || isSelect || !isInput)) {
          e.preventDefault();
          e.stopPropagation();
          scanning = true;
          buffer = e.key;
          lastTime = now;
          setBarcode(buffer);
          setTimeout(() => barcodeInputRef.current?.focus(), 0);
          if (inactivityTimer) window.clearTimeout(inactivityTimer);
          inactivityTimer = window.setTimeout(() => { scanning = false; buffer = ''; }, 600);
          return;
        }

        if (scanning) {
          if (delta < threshold && lastTime !== 0) {
            e.preventDefault();
            e.stopPropagation();
            buffer += e.key;
            setBarcode(prev => (prev || '') + e.key);
            lastTime = now;
            if (inactivityTimer) window.clearTimeout(inactivityTimer);
            inactivityTimer = window.setTimeout(() => { scanning = false; buffer = ''; }, 600);
            return;
          } else {
            // too slow -> end scanning and allow normal typing
            scanning = false;
            buffer = '';
            if (inactivityTimer) { window.clearTimeout(inactivityTimer); inactivityTimer = null; }
            // fall through (do not prevent)
          }
        }
        lastTime = now;
      } else if (e.key === 'Backspace') {
        buffer = '';
        lastTime = 0;
        scanning = false;
        if (inactivityTimer) { window.clearTimeout(inactivityTimer); inactivityTimer = null; }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (inactivityTimer) { window.clearTimeout(inactivityTimer); }
    };
  }, [open]);

  const createPurchaseRecord = async (purchaseData: any) => {
    try {
      const supplier = suppliers.find(s =>
        s._id === purchaseData.supplier ||
        s.id === purchaseData.supplier ||
        s.name === purchaseData.supplier
      );

      if (supplier) {
        const supplierId = supplier._id || supplier.id;
        const purchasePayload = {
          ...purchaseData,
          supplier: supplierId
        };
        await api.post('/purchases', purchasePayload);
        console.log('Purchase record created successfully');
      }
    } catch (error) {
      console.error('Failed to create purchase record:', error);
    }
  };

  const handleAddSupplier = async () => {
    if (!newSupplierName.trim()) return;
    try {
      const res = await api.post('/suppliers', { name: newSupplierName });
      setSuppliers((prev: SupplierType[]) => [...prev, res.data]);
      setSelectedSupplier(res.data._id || res.data.id);
      setShowNewSupplierField(false);
      setNewSupplierName('');
      toast({ title: 'Success', description: 'Supplier added' });
    } catch (e) {
      toast({ title: 'Error', description: 'Failed to add supplier', variant: 'destructive' });
    }
  };

  const handleAddStock = async () => {
    if (!itemName || !numPacks || !packQuantity || !buyPricePerPack) {
      toast({
        title: 'Error',
        description: 'Please fill all required fields',
        variant: 'destructive',
      });
      return;
    }

    try {
      // Resolve supplierId: if user typed a new supplier, create it first
      let supplierIdToUse: string | undefined = undefined;
      if (showNewSupplierField) {
        const name = newSupplierName.trim();
        if (!name) {
          toast({ title: 'Supplier required', description: 'Please provide a supplier name or select one.', variant: 'destructive' });
          return;
        }
        const created = await api.post('/suppliers', { name });
        supplierIdToUse = created.data._id || created.data.id;
        // update local state so subsequent actions have it
        setSuppliers((prev: SupplierType[]) => [...prev, created.data]);
        setSelectedSupplier(supplierIdToUse || '');
        setShowNewSupplierField(false);
        setNewSupplierName('');
      } else {
        supplierIdToUse = selectedSupplier;
      }
      if (!supplierIdToUse) {
        toast({ title: 'Supplier required', description: 'Please select a supplier.', variant: 'destructive' });
        return;
      }

      const payload = {
        itemName: itemName,
        quantity: parseInt(numPacks),
        packQuantity: parseInt(packQuantity),
        buyPricePerPack: parseFloat(buyPricePerPack),
        salePricePerPack: salePricePerPack ? parseFloat(salePricePerPack) : undefined,
        totalItems: typeof totalItems === 'number' ? totalItems : undefined,
        category: category || undefined,
        supplier: supplierIdToUse,
        minStock: minStock ? parseInt(minStock) : undefined,
        invoiceNumber: invoiceNumber || undefined,
        barcode: barcode || undefined,
        purchaseDate: purchaseDate || undefined,
        expiryDate: expiryDate || undefined,
        status: 'pending'
      };
      await api.post('/add-stock', payload);

      if (supplierIdToUse && buyPricePerPack && numPacks) {
        await createPurchaseRecord({
          itemName: itemName,
          supplier: supplierIdToUse,
          quantity: parseInt(numPacks),
          packQuantity: parseInt(packQuantity),
          buyPricePerPack: parseFloat(buyPricePerPack),
          salePricePerPack: salePricePerPack ? parseFloat(salePricePerPack) : undefined,
          invoiceNumber: invoiceNumber,
          expiryDate: expiryDate,
          minStock: minStock ? parseInt(minStock) : undefined
        });
      }
      setNumPacks('');
      setPackQuantity('');
      setBuyPricePerPack('');
      setSalePricePerPack('');
      setMinStock('');
      setExpiryDate('');
       setPurchaseDate('');
      setCategory('');
      setItemName('');
      setBarcode('');
      onStockAdded();
      onCancel();
      setOpen(false);

      toast({
        title: 'Success',
        description: 'Stock added successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to add inventory',
        variant: 'destructive',
      });
    }
  };

  const totalPrice = useMemo(() => {
    const packs = parseFloat(numPacks);
    const buyPrice = parseFloat(buyPricePerPack);
    if (!isNaN(packs) && !isNaN(buyPrice)) return (packs * buyPrice).toFixed(2);
    return '';
  }, [numPacks, buyPricePerPack]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="ml-2" onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add Inventory
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-y-auto bg-white rounded-2xl border border-blue-100 shadow-xl p-8">
        <DialogHeader>
          <DialogTitle className="text-3xl font-extrabold bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent flex items-center gap-2">
            <Package className="w-7 h-7" /> Add Inventory
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-5 py-4">
          <div className="md:col-span-2">
            <Label htmlFor="itemName">Item Name</Label>
            <Input
              ref={itemNameInputRef}
              id="itemName"
              value={itemName}
              onChange={e => setItemName(e.target.value)}
              placeholder="Enter item name"
              autoComplete="off"
            />
          </div>

          {scannerOpen && (
            <div className="mt-3 border rounded-md p-3 bg-slate-50">
              <BarcodeScanner
                isUrdu={false}
                onScan={(code) => {
                  setBarcode(code);
                  setScannerOpen(false);
                  setTimeout(() => barcodeInputRef.current?.focus(), 0);
                }}
              />
              <div className="mt-2 flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={() => setScannerOpen(false)}>Close</Button>
              </div>
            </div>
          )}


          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="numPacks">Number of Packs</Label>
              <Input id="numPacks" value={numPacks} onChange={e => setNumPacks(e.target.value)} placeholder="e.g. 10" />
            </div>
            <div>
              <Label htmlFor="packQuantity">Items per Pack</Label>
              <Input id="packQuantity" value={packQuantity} onChange={e => setPackQuantity(e.target.value)} placeholder="e.g. 30" />
            </div>
            <div>
              <Label htmlFor="category">Category</Label>
              <Input id="category" value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. Tablets" />
            </div>
            <div>
              <Label htmlFor="invoiceNumber">Invoice Number</Label>
              <Input id="invoiceNumber" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="e.g. INV-001234" />
            </div>
            <div>
              <Label htmlFor="barcode">Barcode</Label>
              <div className="flex gap-2">
                <Input ref={barcodeInputRef} id="barcode" value={barcode} onChange={e => setBarcode(e.target.value)} placeholder="Scan or type barcode" />
                <Button type="button" variant="outline" onClick={() => setScannerOpen(true)}>Scan</Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="buyPricePerPack">Buy Price (per Pack)</Label>
              <Input id="buyPricePerPack" value={buyPricePerPack} onChange={e => setBuyPricePerPack(e.target.value)} placeholder="e.g. 500" />
            </div>
            <div>
              <Label>Buy Price (per Item)</Label>
              <Input value={unitBuyPrice} readOnly className="bg-slate-100 text-gray-500" />
            </div>
             <div>
              <Label>Total Price</Label>
              <Input value={totalPrice} readOnly className="bg-slate-100 text-gray-500" />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="salePricePerPack">Sale Price (per Pack)</Label>
              <Input id="salePricePerPack" value={salePricePerPack} onChange={e => setSalePricePerPack(e.target.value)} placeholder="e.g. 650" />
            </div>
            <div>
              <Label>Sale Price (per Item)</Label>
              <Input value={unitPrice} readOnly className="bg-slate-100 text-gray-500" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="expiryDate">Expiry Date</Label>
              <Input id="expiryDate" type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="minStock">Low Stock Threshold</Label>
              <Input id="minStock" value={minStock} onChange={e => setMinStock(e.target.value)} placeholder="e.g. 100" />
            </div>
          </div>

          <div>
            <Label htmlFor="supplier">Supplier</Label>
            <div className="flex items-center gap-2">
              <Select onValueChange={setSelectedSupplier} value={selectedSupplier}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s: SupplierType) => (
                    <SelectItem key={s._id || s.id} value={s._id || s.id || ''}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" size="sm" onClick={() => setShowNewSupplierField(true)}>+ Add</Button>
            </div>
            {showNewSupplierField && (
              <div className="mt-2 flex gap-2">
                <Input
                  placeholder="New Supplier Name"
                  value={newSupplierName}
                  onChange={e => setNewSupplierName(e.target.value)}
                />
                <Button size="sm" onClick={handleAddSupplier}>Save</Button>
                <Button size="sm" variant="outline" onClick={() => setShowNewSupplierField(false)}>Cancel</Button>
              </div>
            )}
          </div>
        </div>
        <DialogClose asChild>
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        </DialogClose>
        <Button type="button" onClick={handleAddStock}>Add Stock</Button>
      </DialogContent>
    </Dialog>
  );
};

export default AddStockDialog;