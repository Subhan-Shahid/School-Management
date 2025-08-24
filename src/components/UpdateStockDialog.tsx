import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useInventory } from '@/contexts/InventoryContext';
// removed useEffectOnce import (not used)

import { SupplierType } from './InventoryControl';
import { getSuppliers } from '@/utils/supplierService';
import { useToast } from '@/components/ui/use-toast';
import axios from 'axios';
import BarcodeScanner from './BarcodeScanner';

interface UpdateStockDialogProps {
  open: boolean;
  onOpenChange: (val: boolean) => void;
  onStockUpdated: () => void;
}

const UpdateStockDialog: React.FC<UpdateStockDialogProps> = ({ open, onOpenChange, onStockUpdated }) => {
  const { inventory } = useInventory();
  // list of distinct item names from AddStock collection
  const [itemNames, setItemNames] = useState<string[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierType[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [packsToAdd, setPacksToAdd] = useState<string>('');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [minStock, setMinStock] = useState<string>('');
  // new fields
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [purchaseDate, setPurchaseDate] = useState<string>('');
  const [packQuantity, setPackQuantity] = useState<string>('');
  const [buyPricePerPack, setBuyPricePerPack] = useState<string>('');
  const [barcode, setBarcode] = useState<string>('');
  // category
  const [category, setCategory] = useState<string>('');
  // new supplier inline
  const [showNewSupplierField, setShowNewSupplierField] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState<string>('');
  const [salePricePerPack, setSalePricePerPack] = useState<string>('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);

  // derived helpers
  const totalUnits = useMemo(() => {
    const packs = parseInt(packsToAdd);
    const pq = parseInt(packQuantity);
    return !isNaN(packs) && !isNaN(pq) ? packs * pq : '';
  }, [packsToAdd, packQuantity]);

  const unitPurchasePrice = useMemo(() => {
    const bp = parseFloat(buyPricePerPack);
    const pq = parseFloat(packQuantity);
    return !isNaN(bp) && !isNaN(pq) && pq > 0 ? (bp / pq).toFixed(2) : '';
  }, [buyPricePerPack, packQuantity]);

  const unitSalePrice = useMemo(() => {
    const sp = parseFloat(salePricePerPack);
    const pq = parseFloat(packQuantity);
    return !isNaN(sp) && !isNaN(pq) && pq > 0 ? (sp / pq).toFixed(2) : '';
  }, [salePricePerPack, packQuantity]);
  const { toast } = useToast();

  // load suppliers on mount
  useEffect(() => {
    (async () => {
      try {
        const list = await getSuppliers();
        setSuppliers(list as SupplierType[]);
      } catch (e) {
        console.error('Failed to fetch suppliers');
      }
    })();
  }, []);

  // derive selected medicine record
  const selectedMedicine = useMemo(() => inventory.find(i => i.name === selectedItemId), [inventory, selectedItemId]);

  // auto-fill minStock if available
  useEffect(() => {
    if (selectedMedicine) {
      if (selectedMedicine.minStock) setMinStock(String(selectedMedicine.minStock));
      if (selectedMedicine.expiryDate) setExpiryDate(selectedMedicine.expiryDate.split('T')[0]);
      // category
      if (selectedMedicine.category) setCategory(selectedMedicine.category);
      // pack quantity
      if (selectedMedicine.packQuantity) setPackQuantity(String(selectedMedicine.packQuantity));
      // sale price per pack
      if (selectedMedicine.price && selectedMedicine.packQuantity) {
        setSalePricePerPack(String((selectedMedicine.price * selectedMedicine.packQuantity).toFixed(2)));
      }
      // buy price per pack
      if (selectedMedicine.unitBuyPrice && selectedMedicine.packQuantity) {
        setBuyPricePerPack(String((selectedMedicine.unitBuyPrice * selectedMedicine.packQuantity).toFixed(2)));
      }
      // supplier
      if (selectedMedicine.supplier?._id) {
        setSelectedSupplier(selectedMedicine.supplier._id as string);
      } else if (selectedMedicine.supplierName) {
        const match = suppliers.find(s => s.name.toLowerCase() === (selectedMedicine.supplierName || '').toLowerCase());
        if (match) setSelectedSupplier(match._id || match.id || '');
      }
      // barcode
      if ((selectedMedicine as any).barcode) setBarcode(String((selectedMedicine as any).barcode));
    } else {
      setMinStock('');
      setExpiryDate('');
      setCategory('');
      setPackQuantity('');
      setSalePricePerPack('');
      setBuyPricePerPack('');
      setBarcode('');
    }
  }, [selectedMedicine, suppliers]);

  // reset helper
  const resetFields = () => {
    setSelectedItemId('');
    setPacksToAdd('');
    setExpiryDate('');
    setMinStock('');
    setInvoiceNumber('');
    setPurchaseDate('');
    setPackQuantity('');
    setBuyPricePerPack('');
    setSalePricePerPack('');
    setSelectedSupplier('');
    setCategory('');
    setShowNewSupplierField(false);
    setNewSupplierName('');
    setBarcode('');
  };

  // reset when dialog closed
  useEffect(()=>{ if(!open){ resetFields(); } },[open]);

  // Keyboard-wedge scanner support: capture fast keystrokes and fill barcode
  useEffect(() => {
    if (!open) return;
    let buffer = '';
    let lastTime = 0;
    const threshold = 50; // ms between keys to consider as scanner
    let scanning = false; // only intercept when true
    let inactivityTimer: number | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      const now = Date.now();
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();

      // Do not intercept if user is in the barcode field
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
        const isSelect = tag === 'select' || (activeEl && (activeEl.id === 'itemSelect'));

        const delta = now - lastTime;

        // Start scanning only when first char is a digit and focus is on select or non-input
        if (!scanning && isDigit && buffer === '' && (isSelect || !isInput)) {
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
            // do not prevent default
          }
        }

        // Not scanning -> do nothing special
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

  const handleAddSupplier = async () => {
    if(!newSupplierName.trim()) return;
    try{
      const res = await axios.post('/api/suppliers',{name:newSupplierName});
      setSuppliers(prev=>[...prev,res.data]);
      setSelectedSupplier(res.data._id || res.data.id);
      setShowNewSupplierField(false);
      setNewSupplierName('');
      toast({title:'Success',description:'Supplier added'});
    }catch(e){
      toast({title:'Error',description:'Failed to add supplier',variant:'destructive'});
    }
  };

  const handleSubmit = async () => {
    if (!selectedItemId) {
      toast({ title: 'Error', description: 'Select an item', variant: 'destructive' });
      return;
    }
    if (!packsToAdd) {
      toast({ title: 'Error', description: 'Enter packs to add', variant: 'destructive' });
      return;
    }

    const supplierId = selectedSupplier || (selectedMedicine.supplier && (selectedMedicine.supplier._id || selectedMedicine.supplier.id));
    if (!supplierId) {
      toast({ title: 'Error', description: 'Select supplier', variant: 'destructive' });
      return;
    }

    try {
      const defaultPackQty = selectedMedicine?.packQuantity || 1;
      const defaultBuyPerPack = selectedMedicine && selectedMedicine.unitBuyPrice
        ? (selectedMedicine.unitBuyPrice * (selectedMedicine.packQuantity || 1))
        : 0;

    const payload = {
        itemName: selectedItemId.trim(),
        quantity: parseInt(packsToAdd),
        packQuantity: packQuantity ? parseInt(packQuantity) : defaultPackQty,
        buyPricePerPack: buyPricePerPack ? parseFloat(buyPricePerPack) : defaultBuyPerPack,
        salePricePerPack: salePricePerPack ? parseFloat(salePricePerPack) : undefined,
        supplier: supplierId,
        category: category || undefined,
        invoiceNumber: invoiceNumber || undefined,
        barcode: barcode || undefined,
        purchaseDate: purchaseDate || undefined,
        minStock: minStock ? parseInt(minStock) : undefined,
        expiryDate: expiryDate || undefined,
        status: 'pending'
      };
      await axios.post('/api/add-stock', payload);
      toast({ title: 'Success', description: 'Stock update created. Pending approval.' });
      // reset
      setPacksToAdd('');
      setPackQuantity('');
      setBuyPricePerPack('');
      setSalePricePerPack('');
      setInvoiceNumber('');
      setPurchaseDate('');
      onStockUpdated();
      resetFields();
      onOpenChange(false);
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to update stock', variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:w-auto sm:max-w-4xl max-h-[90vh] overflow-y-auto p-0 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
        <DialogHeader>
          <DialogTitle>Update Stock</DialogTitle>
        </DialogHeader>
        <div className="p-6 md:p-8 bg-white/90 backdrop-blur-sm rounded-lg space-y-6">
          {/* Item Name Selector */}
          <div>
            <Label htmlFor="itemSelect">Item Name</Label>
            <select
              id="itemSelect"
              value={selectedItemId}
              onChange={e => setSelectedItemId(e.target.value)}
              className="w-full border rounded px-3 py-2 mt-1"
            >
              <option value="">Select item...</option>
              {itemNames.length > 0 ? (
                itemNames.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))
              ) : (
                inventory.map(item => (
                  <option key={item.id} value={item.name}>{item.name}</option>
                ))
              )}
            </select>
          </div>

          {/* Category Field */}
          <div>
            <Label>Category</Label>
            <Input value={category} onChange={e=>setCategory(e.target.value)} placeholder="Enter category" />
          </div>

          {/* Packs to add */}
          <div>
            <Label>Packs to Add</Label>
            <Input type="number" min="1" value={packsToAdd} onChange={e => setPacksToAdd(e.target.value)} />
          </div>

          {/* Invoice and Barcode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <Label>Invoice Number</Label>
              <Input type="text" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="e.g. INV-001234" />
            </div>
            <div>
              <Label>Barcode</Label>
              <div className="flex gap-2">
                <Input
                  ref={barcodeInputRef}
                  type="text"
                  value={barcode}
                  onChange={e => setBarcode(e.target.value)}
                  placeholder="Scan or type barcode"
                  inputMode="numeric"
                />
                <Button type="button" variant="outline" onClick={() => setScannerOpen(true)}>Scan</Button>
              </div>
            </div>
          </div>

          {/* Optional fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <Label>Min Stock</Label>
              <Input type="number" value={minStock} onChange={e => setMinStock(e.target.value)} />
            </div>
            <div>
              <Label>Expiry Date</Label>
              <Input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} />
            </div>
          </div>

          {/* Additional stock details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <Label>Units in One Pack</Label>
              <Input type="number" min="1" value={packQuantity} onChange={e => setPackQuantity(e.target.value)} />
            </div>
            <div>
              <Label>Buy Price / Pack</Label>
              <Input type="number" min="0" step="0.01" value={buyPricePerPack} onChange={e => setBuyPricePerPack(e.target.value)} />
            </div>
            <div>
              <Label>Sale Price / Pack</Label>
              <Input type="number" min="0" step="0.01" value={salePricePerPack} onChange={e => setSalePricePerPack(e.target.value)} />
            </div>
            <div>
              <Label>Purchase Date</Label>
              <Input type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} />
            </div>
            <div>
              <Label>Total Units (auto)</Label>
              <Input type="number" value={totalUnits} readOnly />
            </div>
            <div>
              <Label>Unit Purchase Price (auto)</Label>
              <Input type="number" value={unitPurchasePrice} readOnly />
            </div>
            <div>
              <Label>Unit Sale Price (auto)</Label>
              <Input type="number" value={unitSalePrice} readOnly />
            </div>
          </div>

          {/* Camera Scanner */}
          {scannerOpen && (
            <div className="mt-3 border rounded-md p-3 bg-slate-50">
              <BarcodeScanner isUrdu={false} onScan={(code)=>{ setBarcode(code); setScannerOpen(false); setTimeout(()=>barcodeInputRef.current?.focus(),0); }} />
              <div className="mt-2 flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={()=>setScannerOpen(false)}>Close</Button>
              </div>
            </div>
          )}

          {/* Supplier */}
          <div>
            <Label>Supplier</Label>
            <div className="flex gap-2 items-end">
              <select
                id="supplierSelect"
                value={selectedSupplier}
                onChange={e => setSelectedSupplier(e.target.value)}
                className="w-full border rounded px-3 py-2 mt-1"
              >
                <option value="">Select supplier...</option>
                {suppliers.map(s => (
                  <option key={s._id || s.id} value={s._id || s.id}>{s.name}</option>
                ))}
              </select>
              <Button type="button" size="sm" onClick={() => setShowNewSupplierField(p => !p)}>+ New</Button>
            </div>
            {showNewSupplierField && (
              <div className="mt-2 flex gap-2">
                <Input value={newSupplierName} onChange={e => setNewSupplierName(e.target.value)} placeholder="Supplier name" />
                <Button size="sm" onClick={handleAddSupplier}>Save</Button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>Save</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UpdateStockDialog;
