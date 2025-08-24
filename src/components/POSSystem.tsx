import React, { useState, useEffect } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Calculator, Receipt, Banknote, Gift, Star, ScanLine, Barcode, 
  LayoutGrid, List, Eye, EyeOff, CheckCircle,
  Search, Plus, Minus, Trash2, Printer, ShoppingCart, User, CreditCard, DollarSign
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { InventoryItem, getInventory, searchInventory, updateItemUnits, deductInventoryByName } from '@/utils/inventoryService';
import { loyaltyManager } from '@/utils/loyaltyManager';
import { offlineManager } from '@/utils/offlineManager';
import { getCustomers, createCustomer, addCreditEntry } from '@/utils/customerApi';
import { useSettings } from '@/contexts/SettingsContext';
import protectedMedicines from '@/data/protectedMedicines';
import { useAuth } from '@/hooks/useAuth';
import BarcodeScanner from './BarcodeScanner';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';

interface POSSystemProps {
  isUrdu: boolean;
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  barcode?: string;
  genericName?: string;
  manufacturer?: string;
}

const POSSystem: React.FC<POSSystemProps> = ({ isUrdu }) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredItems, setFilteredItems] = useState<InventoryItem[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  // alias to maintain backward compatibility with existing code sections
  const medicines = inventory;
  // alias for compatibility with older grid rendering code
  const filteredMedicines = filteredItems;

  const [customerInfo, setCustomerInfo] = useState({ studentName: '', fatherName: '', className: '', rollNumber: '', phone: '', address: '', notes: '', id: '', email: '', cnic: '' });
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  // Keyboard-wedge scanner support
  const [scanBuffer, setScanBuffer] = useState('');
  const [lastScanTs, setLastScanTs] = useState<number>(0);
  const [loyaltyDiscount, setLoyaltyDiscount] = useState(0);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [discount, setDiscount] = useState<number | string>('');
  const [lookupTimer, setLookupTimer] = useState<NodeJS.Timeout | null>(null);
  const [customerHistory, setCustomerHistory] = useState<{
    purchases: Array<{medicine: string, date: string, quantity: number, price: number}>,
    credit: {total: number, used: number, remaining: number}
  } | null>(null);

  // Reset all payment dialog fields
  const resetPaymentForm = () => {
    setDiscount('');
    setPaymentMethod('cash');
    setCustomerInfo({ studentName: '', fatherName: '', className: '', rollNumber: '', phone: '', address: '', notes: '', id: '', email: '', cnic: '' });
    setCustomerHistory(null);
    setLoyaltyDiscount(0);
    setRecommendations([]);
    if (lookupTimer) clearTimeout(lookupTimer);
    setLookupTimer(null);
  };

  // Helper: derive cashier-scoped cart storage key
  const getCashierId = () => {
    try {
      // Prefer context user if available
      const u = user || (JSON.parse(localStorage.getItem('user') || 'null')) || (JSON.parse(localStorage.getItem('pharmacy_user') || 'null'));
      if (!u) return 'unknown';
      return (u?.id || u?.username || u?.name || 'unknown').toString();
    } catch {
      return 'unknown';
    }
  };
  const [cartStorageKey, setCartStorageKey] = useState(() => `pos_cart:${getCashierId()}`);
  useEffect(() => {
    setCartStorageKey(`pos_cart:${getCashierId()}`);
  }, []);

  // Clear any persisted carts in local/session storage (future-proofing)
  const clearPersistedCarts = () => {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) keys.push(k);
      }
      keys.forEach((k) => {
        if (k.startsWith('pos_cart:')) {
          localStorage.removeItem(k);
        }
      });
      // Clear any temp markers if used
      sessionStorage.removeItem('pos_cart_temp');
      // Also remove this cashier-specific key if ever used
      localStorage.removeItem(cartStorageKey);
    } catch {
      // ignore storage errors
    }
  };

  // Centralized clear routine
  const clearCartAndRefresh = () => {
    setCartItems([]);
    resetPaymentForm();
    // Reload inventory to restore visual stocks (avoid depending on later-declared const)
    (async () => {
      try {
        const items = await getInventory();
        setInventory(items);
        setFilteredItems(items);
      } catch {
        // ignore refresh errors here
      }
    })();
    clearPersistedCarts();
  };

  // On mount: always start with a clean cart; also clear on session expiry and on reload
  useEffect(() => {
    // Start fresh whenever POS screen mounts
    clearCartAndRefresh();

    // Listen for session removal (e.g., logout/expiry in another window)
    const handleStorage = (e: StorageEvent) => {
      if ((e.key === 'pharmacy_user' || e.key === 'user') && !e.newValue) {
        clearCartAndRefresh();
      }
    };
    window.addEventListener('storage', handleStorage);

    // On app reload/close, drop any persisted cart caches
    const handleBeforeUnload = () => {
      clearPersistedCarts();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  // Watch for login/logout (cashier change) even within the same tab and clear cart
  const [lastUserId, setLastUserId] = useState<string>(() => getCashierId());
  useEffect(() => {
    let timer: number | undefined;

    const checkUser = () => {
      const currentId = getCashierId();
      // Clear whenever the derived cashier id changes (covers login, logout, switch user)
      if (currentId !== lastUserId) {
        setCartStorageKey(`pos_cart:${currentId}`);
        clearCartAndRefresh();
        setLastUserId(currentId);
      }
    };

    // Run on focus/visibility change as well
    const onFocus = () => checkUser();
    const onVisibility = () => checkUser();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    // Poll every 2s to catch changes when storage is updated within same tab (lightweight)
    timer = window.setInterval(checkUser, 2000) as unknown as number;

    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      if (timer) window.clearInterval(timer);
    };
  }, [lastUserId]);

  // Also react immediately when AuthContext user changes (login/logout)
  useEffect(() => {
    const currentId = getCashierId();
    if (currentId !== lastUserId) {
      setCartStorageKey(`pos_cart:${currentId}`);
      clearCartAndRefresh();
      setLastUserId(currentId);
    }
  }, [user]);

  // Persist cart across navigations (per cashier): load on mount and save on change
  useEffect(() => {
    try {
      const saved = localStorage.getItem(cartStorageKey);
      if (saved) {
        const parsed: CartItem[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
          setRestorePending(true);
        }
      }
    } catch (e) {
      console.warn('Failed to restore cart from storage:', e);
    }
  }, [cartStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cartItems));
    } catch (e) {
      console.warn('Failed to persist cart to storage:', e);
    }
  }, [cartItems, cartStorageKey]);

  // After initial restore, adjust visual inventory to account for items already in cart
  const [restorePending, setRestorePending] = useState(false);
  useEffect(() => {
    if (!restorePending) return;
    if (!inventory || inventory.length === 0) return;
    const cartMap = new Map(cartItems.map(ci => [String(ci.id), ci.quantity]));
    setInventory(prev => prev.map(it => {
      const q = cartMap.get(String(it.id)) || 0;
      return q > 0 ? { ...it, stock: Math.max((it.stock ?? 0) - q, 0) } : it;
    }));
    setFilteredItems(prev => prev.map(it => {
      const q = cartMap.get(String(it.id)) || 0;
      return q > 0 ? { ...it, stock: Math.max((it.stock ?? 0) - q, 0) } : it;
    }));
    setRestorePending(false);
  }, [restorePending, inventory]);
  
  // Handle search input change
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
    
    if (!term.trim()) {
      setFilteredItems(inventory);
      return;
    }
    
    const results = inventory.filter(item => 
      item.name.toLowerCase().includes(term.toLowerCase()) ||
      (item.barcode && item.barcode.toLowerCase().includes(term.toLowerCase()))
    );
    setFilteredItems(results);
    // Ensure inventory list becomes visible when searching
    if (term.trim()) {
      setShowInventory(true);
    }

    // Medicine recommendations if not found in stock
    if (results.length === 0 && term.trim()) {
      

      // Dynamically import full medicine database and search utilities
      import('../utils/medicineDatabase').then(dbMod => {
        // Only generate/load the database once (cache in window)
        if (!(window as any)._fullMedicineDB) {
          (window as any)._fullMedicineDB = dbMod.generateMedicineDatabase();
        }
        const fullDB = (window as any)._fullMedicineDB;
        const matches = dbMod.searchMedicines(fullDB, term).slice(0, 8);
        setRecommendations(matches);
      }).catch(() => setRecommendations([]));
    } else {
      setRecommendations([]);
    }
  };
  
    // removed obsolete CNIC lookup
  const handleCnicChange = (value: string) => {
    setCustomerInfo({ ...customerInfo, cnic: value });
  };

  // Roll Number auto-lookup (Student)
  const handleRollNumberChange = (value: string) => {
    setCustomerInfo({ ...customerInfo, rollNumber: value });
    if (lookupTimer) clearTimeout(lookupTimer);
    setLookupTimer(setTimeout(async () => {
      const trimmed = value.trim();
      if (!trimmed) return;
      try {
        const res = await fetch(`http://localhost:5000/api/customers/search?rollNumber=${trimmed}`);
        if (res.ok) {
          const data = await res.json();
          if (data) {
            setCustomerInfo({
              ...customerInfo,
              id: data._id,
              studentName: data.studentName,
              fatherName: data.fatherName,
              className: data.className,
              phone: data.phone,
              address: data.address,
              rollNumber: data.rollNumber,
              notes: data.notes || ''
            });
          }
        }
      } catch (err) {
        console.error('Roll Number lookup failed', err);
      }
    }, 400) as unknown as NodeJS.Timeout);
  };

  // Handle barcode scan - this will be defined later in the component
  
  // Keyboard-wedge scanner: capture fast key sequences ending with Enter
  useEffect(() => {
    const threshold = 50; // ms between chars typical for scanners
    const handler = (e: KeyboardEvent) => {
      // Ignore when typing into inputs/textarea except our search field to allow scan there too
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea';
      // We still want to allow scans even when focus is in the body or our POS root
      // If user is typing in a text field manually, the inter-key delay will be larger.
      const now = Date.now();
      const delta = now - (lastScanTs || 0);
      const ch = e.key;
      const isChar = ch.length === 1 && /[\w\-]/.test(ch);
      if (isChar) {
        if (delta > threshold) {
          setScanBuffer(ch);
        } else {
          setScanBuffer(prev => (prev + ch).slice(0, 128));
        }
        setLastScanTs(now);
        return;
      }
      if (ch === 'Enter') {
        if (scanBuffer && scanBuffer.length >= 4) {
          const code = scanBuffer;
          setScanBuffer('');
          setLastScanTs(0);
          // Prevent form submissions triggered by Enter from scanner
          e.preventDefault();
          try {
            handleBarcodeScanned(code);
          } catch {}
        } else {
          setScanBuffer('');
          setLastScanTs(0);
        }
      } else if (ch === 'Escape') {
        setScanBuffer('');
        setLastScanTs(0);
      }
    };
    window.addEventListener('keydown', handler, { capture: true });
    return () => window.removeEventListener('keydown', handler, { capture: true } as any);
  }, [scanBuffer, lastScanTs]);

  // Load inventory on component mount
  useEffect(() => {
    const loadInventory = async () => {
      try {
        const items = await getInventory();
        setInventory(items);
        setFilteredItems(items);
      } catch (error) {
        console.error('Failed to load inventory:', error);
        toast({
          title: isUrdu ? 'نقص' : 'Error',
          description: isUrdu 
            ? 'انوینٹری لوڈ کرنے میں ناکامی' 
            : 'Failed to load inventory',
          variant: 'destructive'
        });
      }
    };
    
    loadInventory();
  }, []);
  const [customerLoyalty, setCustomerLoyalty] = useState<any>(null);
  const { settings } = useSettings(); // Get settings including tax rate

  const text = {
    en: {
      title: 'Point of Sale (POS)',
      searchPlaceholder: 'Search medicine name or scan barcode...',
      scanBarcode: 'Scan Barcode',
      cart: 'Shopping Cart',
      customer: 'Customer Information',
      customerName: 'Customer Name',
      customerPhone: 'Phone Number',
      loyaltyPoints: 'Loyalty Points',
      availableRewards: 'Available Rewards',
      redeemReward: 'Redeem Reward',
      subtotal: 'Subtotal',
      discount: 'Discount',
      loyaltyDiscount: 'Loyalty Discount',
      tax: 'Sales Tax',
      total: 'Total Amount',
      processPayment: 'Process Payment',
      printReceipt: 'Print Receipt',
      clearCart: 'Clear Cart',
      qty: 'Qty',
      price: 'Sell Unit Price',
      amount: 'Amount',
      addToCart: 'Add to Cart',
      paymentMethod: 'Payment Method',
      cash: 'Cash',
      card: 'Card',
      amountReceived: 'Amount Received',
      change: 'Change',
      confirmPayment: 'Confirm Payment',
      cancel: 'Cancel',
      paymentSuccessful: 'Payment successful!',
      receiptPrinted: 'Receipt printed successfully!',
      processing: 'Processing...',
      saleCompleted: 'Sale completed successfully!',
      pointsEarned: 'Points Earned',
      tier: 'Tier'
    },
    ur: {
      title: 'پوائنٹ آف سیل',
      searchPlaceholder: 'دوا کا نام یا بار کوڈ...',
      scanBarcode: 'بار کوڈ اسکین',
      cart: 'خرید کی ٹوکری',
      customer: 'کسٹمر کی معلومات',
      customerName: 'کسٹمر کا نام',
      customerPhone: 'فون نمبر',
      loyaltyPoints: 'لائلٹی پوائنٹس',
      availableRewards: 'دستیاب انعامات',
      redeemReward: 'انعام حاصل کریں',
      subtotal: 'ذیلی مجموعہ',
      discount: 'رعایت',
      loyaltyDiscount: 'لائلٹی رعایت',
      tax: 'سیلز ٹیکس',
      total: 'کل رقم',
      processPayment: 'ادائیگی کریں',
      printReceipt: 'رسید پرنٹ کریں',
      clearCart: 'ٹوکری صاف کریں',
      qty: 'تعداد',
      price: 'قیمت',
      amount: 'رقم',
      addToCart: 'ٹوکری میں شامل',
      paymentMethod: 'ادائیگی کا طریقہ',
      cash: 'نقد',
      card: 'کارڈ',
      amountReceived: 'وصول شدہ رقم',
      change: 'واپسی',
      confirmPayment: 'ادائیگی کی تصدیق',
      cancel: 'منسوخ',
      paymentSuccessful: 'ادائیگی کامیاب!',
      receiptPrinted: 'رسید کامیابی سے پرنٹ ہوئی!',
      processing: 'پروسیسنگ...',
      saleCompleted: 'فروخت کامیابی سے مکمل!',
      pointsEarned: 'پوائنٹس حاصل ہوئے',
      tier: 'درجہ'
    }
  };

  const t = isUrdu ? text.ur : text.en;

  // Use the shared inventory service for medicine data
  
  const [isLoading, setIsLoading] = useState(true);

  // Load inventory data
  useEffect(() => {
    const loadInventory = async () => {
      const inventory = await getInventory();
      setInventory(inventory);
      setIsLoading(false);
    };
    loadInventory();
    // Listen for inventory updates from other components
    const handleStorageChange = () => {
      loadInventory();
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const [searchResults, setSearchResults] = useState<InventoryItem[] | null>(null);

  useEffect(() => {
    const fetchSearch = async () => {
      if (searchTerm.trim()) {
        try {
          const res = await searchInventory(searchTerm.trim());
          setSearchResults(res);
        } catch {
          setSearchResults([]);
        }
      } else {
        setSearchResults(null);
      }
    };
    fetchSearch();
  }, [searchTerm]);

  const displayItems = searchResults ?? inventory;

  // Load customer loyalty points when customer info changes
  useEffect(() => {
    if (customerInfo.phone) {
      const loyalty = loyaltyManager.getCustomerPoints(customerInfo.phone);
      setCustomerLoyalty(loyalty);
    } else {
      setCustomerLoyalty(null);
    }
  }, [customerInfo.phone]);

  // Auto-fetch student by roll number
  useEffect(() => {
    const roll = customerInfo.rollNumber.trim();
    if (!roll) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/customers/search?rollNumber=${encodeURIComponent(roll)}`, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (data) {
          setCustomerInfo(prev => ({
            ...prev,
            id: data._id || data.id || '',
            studentName: data.studentName || '',
            fatherName: data.fatherName || '',
            className: data.className || '',
            phone: data.phone || '',
            address: data.address || '',
            notes: data.notes || ''
          }));
        }
      } catch {}
    })();
    return () => controller.abort();
  }, [customerInfo.rollNumber]);
  useEffect(() => {
    if (customerInfo.phone) {
      const loyalty = loyaltyManager.getCustomerPoints(customerInfo.phone);
      setCustomerLoyalty(loyalty);
    } else {
      setCustomerLoyalty(null);
    }
  }, [customerInfo.phone]);

  const handleScanBarcode = () => {
    setShowBarcodeScanner(true);
  };

  // Reserve stock on add, release on remove/decrease
  const addToCart = async (medicine: InventoryItem) => {
    const existingItem = cartItems.find(ci => String(ci.id) === String(medicine.id));
    const quantityInCart = existingItem ? existingItem.quantity : 0;

    // Because we visually decrement item.stock as we add to cart, the original
    // stock equals current displayed stock plus what is already in the cart.
    const originalStock = (medicine.stock ?? 0) + quantityInCart;
    if (quantityInCart >= originalStock) {
      toast({ title: 'Out of stock', description: 'The desired quantity exceeds available stock', variant: 'destructive' });
      return;
    }

    if (existingItem) {
      setCartItems(prev => prev.map(ci => String(ci.id) === String(medicine.id) ? { ...ci, quantity: ci.quantity + 1 } : ci));
    } else {
      setCartItems(prev => [...prev, { id: String(medicine.id), name: medicine.name, price: Number(medicine.price) || 0, quantity: 1, barcode: medicine.barcode, genericName: medicine.genericName, manufacturer: medicine.manufacturer }]);
    }

    setInventory(prev => prev.map(it => String(it.id) === String(medicine.id) ? { ...it, stock: Math.max((it.stock ?? 0) - 1, 0) } : it));
    setFilteredItems(prev => prev.map(it => String(it.id) === String(medicine.id) ? { ...it, stock: Math.max((it.stock ?? 0) - 1, 0) } : it));
  };

  const updateQuantity = async (id: string, change: number) => {
    const inv = inventory.find(m => String(m.id) === String(id));
    if (!inv) return;

    if (change > 0) {
      // Compute the effective original stock for this item:
      // current displayed stock is reduced by items already in the cart.
      const cartItem = cartItems.find(ci => String(ci.id) === String(id));
      const qtyInCart = cartItem?.quantity ?? 0;
      const originalStock = (inv.stock ?? 0) + qtyInCart;
      if (qtyInCart + change > originalStock) {
        toast({ title: 'Out of stock', description: 'Cannot increase quantity beyond available stock.', variant: 'destructive' });
        return;
      }
      // No backend reservation here; only adjust UI and cart
    }

    // Visual inventory adjustments only
    setInventory(prev => prev.map(it => String(it.id) === String(id) ? { ...it, stock: Math.max((it.stock ?? 0) - change, 0) } : it));
    setFilteredItems(prev => prev.map(it => String(it.id) === String(id) ? { ...it, stock: Math.max((it.stock ?? 0) - change, 0) } : it));

    setCartItems(prev => prev
      .map(ci => {
        if (String(ci.id) === String(id)) {
          const newQty = Math.max(0, ci.quantity + change);
          return newQty === 0 ? null : { ...ci, quantity: newQty };
        }
        return ci;
      })
      .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = async (id: string) => {
    const item = cartItems.find(ci => String(ci.id) === String(id));
    if (item) {
      // No backend release here; only adjust UI stocks back
      setInventory(prev => prev.map(it => String(it.id) === String(id) ? { ...it, stock: (it.stock ?? 0) + (item.quantity ?? 0) } : it));
      setFilteredItems(prev => prev.map(it => String(it.id) === String(id) ? { ...it, stock: (it.stock ?? 0) + (item.quantity ?? 0) } : it));
    }
    setCartItems(prev => prev.filter(ci => String(ci.id) !== String(id)));
  };

  const handleBarcodeScanned = (barcode: string) => {
    setShowBarcodeScanner(false);
    (async () => {
      const inv = await getInventory();
      const product = inv.find(item => item.barcode === barcode);
      if (product) {
        await addToCart(product);
        toast({ title: isUrdu ? 'کامیابی' : 'Success', description: isUrdu ? `${product.name} کارٹ میں شامل کر دیا گیا ہے` : `${product.name} has been added to cart` });
      } else {
        toast({ title: isUrdu ? 'خرابی' : 'Error', description: isUrdu ? 'دوا نہیں ملی' : 'Product not found', variant: 'destructive' });
      }
    })();
  };

  const redeemLoyaltyReward = (rewardId: string) => {
    if (!customerInfo.phone) return;

    const result = loyaltyManager.redeemReward(customerInfo.phone, rewardId);
    if (result.success) {
      setLoyaltyDiscount(result.discount || 0);
      setCustomerLoyalty(loyaltyManager.getCustomerPoints(customerInfo.phone));
      toast({
        title: "Reward Redeemed!",
        description: result.message,
      });
    } else {
      toast({
        title: "Redemption Failed",
        description: result.message,
        variant: "destructive"
      });
    }
  };

  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const discountAmount = Number(discount) || 0;
  const loyaltyDiscountAmount = subtotal * (loyaltyDiscount / 100);
  const taxableAmount = subtotal - discountAmount - loyaltyDiscountAmount;
  const taxRate = parseFloat(settings.taxRate) || 0; // Get tax rate from settings
  const tax = taxableAmount * (taxRate / 100); // Calculate tax based on the rate from settings
  const total = taxableAmount + tax;
  // change removed along with Amount Received field

  const handleProcessPayment = () => {
    if (cartItems.length === 0) {
      toast({
        title: "Error",
        description: "Cart is empty. Please add items before processing payment.",
        variant: "destructive"
      });
      return;
    }
    setShowPaymentDialog(true);
  };



  const confirmPayment = async () => {
    setIsProcessing(true);
    
    try {
      // Validate stock considering that UI already decremented inventory when adding to cart
      // effectiveAvailable approximates the original stock: current UI stock + quantity in cart
      const insufficientStockItem = cartItems.find(item => {
        const inv = inventory.find(m => String(m.id) === String(item.id));
        if (!inv) return false; // don't block here; backend will enforce exact stock
        const effectiveAvailable = (inv.stock ?? 0) + item.quantity;
        return effectiveAvailable < item.quantity; // true only if inv.stock < 0, which we generally prevent
      });

      if (insufficientStockItem) {
        const inv = inventory.find(m => String(m.id) === String(insufficientStockItem.id));
        const effectiveAvailable = ((inv?.stock ?? 0) + insufficientStockItem.quantity) || 0;
        throw new Error(`Insufficient stock for ${inv?.name ?? 'item'}. Only ${effectiveAvailable} available.`);
      }
      
      // Process payment
      await new Promise(resolve => setTimeout(resolve, 1000));

      // --- CUSTOMER CREDIT & HISTORY UPDATE ---
      if (paymentMethod === 'credit' && customerInfo.rollNumber) {
        // TODO: Implement customerService.getCustomer or replace with real implementation
        const customer = null;
        if (customer) {
          // Deduct credit
          // TODO: Implement customerService.updateCredit or replace with real implementation
            // customerService.updateCredit(customerInfo.rollNumber, -total);
          // Add to history
          // TODO: Implement customerService.addHistoryEntry or replace with real implementation
            // TODO: Implement customerService.addHistoryEntry or replace with real implementation
            // customerService.addHistoryEntry({
            //   customerMr: customerInfo.rollNumber,
            //   type: 'medicine',
            //   amount: total,
            //   description: POS Sale (Invoice: ${saleData && saleData.id ? saleData.id : ''}),
            //   medicineDetails: cartItems.map(item => ({ name: item.name, quantity: item.quantity, price: item.price }))
            // });
        } else {
          toast({
            title: 'Credit Sale Warning',
            description: 'Customer MR number not found. Credit not updated.',
            variant: 'destructive'
          });
        }
      }
      // --- END CUSTOMER CREDIT & HISTORY UPDATE ---

      // Add loyalty points if customer is provided
      let pointsEarned = 0;
      if (customerInfo.phone) {
        const updatedLoyalty = loyaltyManager.addPoints(customerInfo.phone, total);
        pointsEarned = loyaltyManager.calculatePoints(total);
        setCustomerLoyalty(updatedLoyalty);
      }

      // Prepare payload for the backend
      const salePayload = {
        items: cartItems.map(item => ({
          medicineId: item.id,
          medicineName: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
        totalAmount: total,
        customerName: customerInfo.studentName || 'Walk-in',
        paymentMethod: paymentMethod,
        customerId: customerInfo.id || customerInfo.studentName || 'Walk-in',
      };

      // Send sale to the backend
      const response = await fetch('http://127.0.0.1:5000/api/sales', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(salePayload),
      });

      if (!response.ok) {
        let msg = 'Failed to save sale to the backend.';
        try { const err = await response.json(); msg = err?.error || msg; } catch {}
        throw new Error(msg);
      }

      const savedSale = await response.json();

      // Server side sale handler updates inventory and add-stock.
      // We only refresh inventory to reflect authoritative state.

      // Refresh inventory from backend to ensure exact sync
      try {
        const itemsLatest = await getInventory();
        setInventory(itemsLatest);
        setFilteredItems(itemsLatest);
      } catch (e) {
        console.error('Failed to refresh inventory after payment:', e);
      }

      // Persist sale locally for reports/analytics
      try {
        const existingSales = JSON.parse(localStorage.getItem('pharmacy_sales') || '[]');
        existingSales.push({
          id: savedSale._id || Date.now().toString(),
          date: savedSale.date || new Date().toISOString(),
          items: cartItems.map(({ id, name, quantity, price }) => ({ medicineId: id, medicineName: name, quantity, price })),
          total,
          customerName: customerInfo.studentName || 'Walk-in',
          customerId: customerInfo.id || customerInfo.studentName || 'Walk-in',
        });
        localStorage.setItem('pharmacy_sales', JSON.stringify(existingSales));
      } catch (err) {
        console.error('Failed to save sale locally:', err);
      }

      // Dispatch custom event to signal sale completion for dashboard update
      window.dispatchEvent(new Event('saleCompleted'));

      toast({
        title: t.paymentSuccessful,
        description: `Total: PKR ${total.toFixed(2)}, Points Earned: ${pointsEarned}`,
      });

      // Use the saved sale data for the receipt
      const receiptData = {
        id: savedSale._id, // Use backend ID for receipt
        date: new Date(savedSale.date),
        items: cartItems,
        customerName: customerInfo.studentName || 'Walk-in',
        customerPhone: customerInfo.phone,
        subtotal,
        discount: discountAmount,
        loyaltyDiscount: loyaltyDiscountAmount,
        tax,
        taxRate: taxRate,
        total,
        paymentMethod,
        pointsEarned: customerInfo.phone ? loyaltyManager.calculatePoints(total) : 0,
      };

      // Print receipt and clear cart
      setTimeout(() => {
        printEnhancedReceipt(receiptData);
      }, 500);
      
      setShowPaymentDialog(false);
      setCartItems([]);
      try {
        localStorage.setItem(cartStorageKey, JSON.stringify([]));
      } catch {}
      setCustomerInfo({ studentName: '', fatherName: '', className: '', rollNumber: '', phone: '', address: '', notes: '', id: '', email: '', cnic: '' });
      setLoyaltyDiscount(0);
      setCustomerLoyalty(null);
      
    } catch (error: any) {
      console.error('Payment failed:', error);
      toast({
        title: "Payment Failed",
        description: error?.message || "There was an error processing the payment.",
        variant: "destructive"
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const updateInventory = async (items: any[]) => {
    try {
      // After successful sale, refresh from backend to ensure exact sync (items already reserved during cart actions)
      const itemsLatest = await getInventory();
      setInventory(itemsLatest);
      setFilteredItems(itemsLatest);
    } catch (error) {
      console.error('Error updating inventory:', error);
      toast({
        title: 'Inventory Update Error',
        description: 'There was an error updating the inventory.',
        variant: 'destructive'
      });
    }
  };

  const printEnhancedReceipt = (receiptData: any) => {
    // Build optional logo block (if a logo is configured)
    const logoBlock = settings.logo
      ? `<div style="text-align:center; margin:0; padding:0; line-height:1;">
           <img src="${settings.logo}" alt="School Logo" style="display:block; margin:0 auto; height:28px; object-fit:contain;" />
         </div>`
      : '';

    // Build footer block supporting multi-line input
    const footerLines = (settings.footerText?.trim() || '').split(/\r?\n/).filter(Boolean);

    // Separator and centering utilities for a consistent slip width
    const SEPARATOR = '==========================================';
    const WIDTH = SEPARATOR.length;
    const center = (text: string) => {
      const t = (text || '').trim();
      const pad = Math.max(0, Math.floor((WIDTH - t.length) / 2));
      return `${' '.repeat(pad)}${t}`;
    };

    // Word-wrap a single line to the given WIDTH, breaking on spaces when possible
    const wrapLine = (text: string) => {
      const words = (text || '').split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let current = '';
      for (const w of words) {
        if (!current) {
          current = w;
        } else if ((current + ' ' + w).length <= WIDTH) {
          current += ' ' + w;
        } else {
          lines.push(current);
          current = w;
        }
      }
      if (current) lines.push(current);
      return lines.length ? lines : [''];
    };

    const footerBlock = (footerLines.length > 0 ? footerLines : ['Thank you for your purchase!'])
      .flatMap(line => wrapLine(line))
      .map(line => center(line))
      .join('\n');

    const receiptContent = `
${logoBlock}${ center((settings.slipName?.trim() || settings.companyName?.trim() || 'School').toUpperCase()) }
${settings.companyAddress?.trim() ? `${center('Address: ' + settings.companyAddress.trim())}` : ''}
${settings.companyPhone?.trim() ? `${center('Contact: ' + settings.companyPhone.trim())}` : ''}
${settings.companyEmail?.trim() ? `${center('Email: ' + settings.companyEmail.trim())}` : ''}
${SEPARATOR}

    Date: ${new Date(receiptData.date).toLocaleString()}
    Invoice: ${receiptData.id}
    Customer: ${receiptData.customerName || 'Walk-in Customer'}
    Phone: ${receiptData.customerPhone || 'N/A'}
    
    Items:
    ${SEPARATOR}
    ${receiptData.items.map((item: any) => 
      `${item.name.padEnd(20)} x${item.quantity.toString().padStart(2)} @ PKR ${Number(item.price).toFixed(2).padStart(8)}`
    ).join('\n')}
    
    ${SEPARATOR}
    Subtotal:                   PKR ${receiptData.subtotal.toFixed(2).padStart(8)}
    ${receiptData.loyaltyDiscount > 0 ? `Loyalty Discount:           PKR ${receiptData.loyaltyDiscount.toFixed(2).padStart(8)}\n` : ''}
    ${receiptData.discount > 0 ? `Discount:           PKR ${receiptData.discount.toFixed(2).padStart(8)}\n` : ''}
    Tax (${receiptData.taxRate}%):              PKR ${receiptData.tax.toFixed(2).padStart(8)}
    Total:                      PKR ${receiptData.total.toFixed(2).padStart(8)}
    
    Payment Method: ${receiptData.paymentMethod.toUpperCase()}
    
    ${receiptData.pointsEarned > 0 ? `Points Earned:              ${receiptData.pointsEarned}\n` : ''}
    
    ${SEPARATOR}
    ${footerBlock}
    ${SEPARATOR}
    
    
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>${settings.slipName?.trim() || settings.companyName?.trim() || 'School'}</title>
            <style>
              body {
                font-family: 'Courier New', monospace;
                font-size: 12px;
                margin: 0;
                padding: 8px;
              }
              #slip {
                white-space: pre;
                width: ${WIDTH}ch;
                margin: 0 auto;
              }
              #slip img { display:block; margin: 0 auto; }
              @media print {
                body { margin: 0; padding: 4px; }
              }
            </style>
            <script>
              document.addEventListener('keydown', function(e) {
                const ctrl = e.ctrlKey || e.metaKey; // support Cmd on macOS
                if (ctrl && (e.key === 'p' || e.key === 'P')) {
                  e.preventDefault();
                  window.print();
                }
                if (ctrl && (e.key === 'd' || e.key === 'D')) {
                  e.preventDefault();
                  window.close();
                }
              });
            </script>
          </head>
          <body>
            <div id="slip">${receiptContent}</div>
          </body>
        </html>
      `);
      // Ensure the window is focused so users can press Ctrl+P too
      printWindow.focus();
      // In Electron, ensure the main window regains focus when print window closes
      try {
        printWindow.onbeforeunload = () => {
          try { window.focus(); } catch {}
        };
        // Fallback for some environments
        printWindow.addEventListener('unload', () => {
          try { window.focus(); } catch {}
        });
      } catch {}
    }

    toast({
      title: t.receiptPrinted,
      description: 'Enhanced receipt has been sent to printer',
    });
  };

  const calculateDiscount = () => {
    const total = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const discountPercent = Number(discount) || 0;
    return total * (discountPercent / 100);
  };

  const searchMedicines = (term: string) => {
    const allMedicines = [...medicines, ...protectedMedicines];
    return allMedicines.filter(medicine => 
      medicine.name.toLowerCase().includes(term.toLowerCase()) ||
      medicine.genericName?.toLowerCase().includes(term.toLowerCase()) ||
      medicine.barcode?.includes(term)
    );
  };

  const recommendedMedicines = [...medicines, ...protectedMedicines]
    .filter(m => m.stock > 0)
    .sort((a, b) => b.stock - a.stock)
    .slice(0, 5);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [showInventory, setShowInventory] = useState(true);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-headline font-poppins text-gray-900">{t.title}</h1>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={() => setViewMode('grid')} className="touch-target">
            <LayoutGrid className="h-4 w-4 mr-2" />
            Grid View
          </Button>
          <Button variant="outline" onClick={() => setViewMode('list')} className="touch-target">
            <List className="h-4 w-4 mr-2" />
            List View
          </Button>
          <Button variant="outline" onClick={() => setShowInventory(!showInventory)} className="touch-target">
            {showInventory ? <EyeOff className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
            {showInventory ? 'Hide Inventory' : 'Show Inventory'}
          </Button>
          <Button variant="outline" onClick={handleScanBarcode} className="touch-target">
            <ScanLine className="h-4 w-4 mr-2" />
            {t.scanBarcode}
          </Button>
          <Button variant="outline" onClick={() => setCartItems([])} className="touch-target">
            <Trash2 className="h-4 w-4 mr-2" />
            {t.clearCart}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Medicine Search & Selection */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder={t.searchPlaceholder}
              value={searchTerm}
              onChange={handleSearch}
              className="pl-10 pr-10 font-poppins"
            />
            <button
              type="button"
              onClick={handleScanBarcode}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
            >
              <Barcode className="h-5 w-5" />
            </button>
          </div>

          {/* Recommendations if no stock match */}
          {recommendations.length > 0 && (
            <div className="mb-4 p-4 bg-yellow-50 border border-yellow-300 rounded">
              <div className="font-semibold text-yellow-700 mb-2">{isUrdu ? 'متبادل دستیاب ادویات' : 'Available Alternatives (Generic Suggestions)'}</div>
              <div className="flex flex-wrap gap-3">
                {recommendations.map((rec: any) => (
                  <Card key={rec.id} className="cursor-pointer hover:shadow-md transition-all border-yellow-400">
                    <CardContent className="p-3">
                      <div className="font-bold text-yellow-800">{rec.name}</div>
                      <div className="text-xs text-yellow-700">{rec.genericName}</div>
                      <div className="text-xs text-yellow-600">{rec.manufacturer}</div>
                      <div className="text-xs text-gray-700">PKR {Number(rec.price).toFixed(2)}</div>
                      <Button size="sm" className="mt-2" onClick={() => addToCart(rec)}>
                        <Plus className="h-4 w-4" />
                        {isUrdu ? 'کارٹ میں شامل کریں' : 'Add to Cart'}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Medicine Grid */}
          {showInventory && (
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-2'}>
              {filteredMedicines.map((medicine) => (
                viewMode === 'grid' ? (
                  <Card key={medicine.id} className="cursor-pointer hover:shadow-md transition-all animate-slide-in">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 font-poppins">{medicine.name}</h3>
                          <p className="text-sm text-gray-600 font-poppins">{medicine.genericName}</p>
                          <p className="text-xs text-gray-500 font-poppins">{medicine.manufacturer}</p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-lg font-bold text-primary font-poppins">
                              PKR {Number(medicine.price).toFixed(2)}
                            </span>
                            <Badge variant={medicine.stock > 10 ? "default" : "secondary"} className="font-poppins">
                              Stock: {medicine.stock}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <Button 
                        onClick={() => addToCart(medicine)}
                        className="w-full mt-2 touch-target font-poppins"
                        disabled={medicine.stock === 0}
                      >
                        <Plus className="h-4 w-4" />
                        {t.addToCart}
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div key={medicine.id} className="flex items-center gap-3 p-2 bg-white border border-gray-300 rounded hover:shadow-sm transition-all">
                    {/* Medicine Name */}
                    <span className="flex-1 font-medium text-sm font-poppins truncate">
                      {medicine.name}
                    </span>

                    {/* Price */}
                    <span className="w-24 text-right text-sm font-poppins whitespace-nowrap">
                      PKR {Number(medicine.price).toFixed(2)}
                    </span>

                    {/* Stock badge */}
                    <Badge
                      variant={medicine.stock > 10 ? 'default' : 'secondary'}
                      className="px-2 py-0.5 text-[11px] font-poppins"
                    >
                      {medicine.stock}
                    </Badge>

                    {/* Add to Cart */}
                    <Button
                      size="sm"
                      disabled={medicine.stock === 0}
                      onClick={() => addToCart(medicine)}
                      className="flex items-center gap-1 font-poppins whitespace-nowrap"
                    >
                      <Plus className="h-3 w-3" /> {t.addToCart}
                    </Button>
                  </div>
                )
              ))}
            </div>
          )}
        </div>

        {/* Cart & Checkout */}
        <div className="space-y-4">
          {/* Customer Info removed as per requirements */}

          {customerHistory && (
            <div className="mt-4 space-y-2">
              <h3 className="font-medium">{isUrdu ? 'گزشتہ خریداریاں' : 'Purchase History'}</h3>
              <div className="space-y-1">
                {customerHistory.purchases.map((purchase, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>{purchase.medicine}</span>
                    <span>{purchase.quantity} x {purchase.price} = {purchase.quantity * purchase.price}</span>
                  </div>
                ))}
              </div>
              
              <h3 className="font-medium mt-2">{isUrdu ? 'کریڈٹ معلومات' : 'Credit Info'}</h3>
              <div className="flex justify-between text-sm">
                <span>{isUrdu ? 'کل کریڈٹ' : 'Total Credit'}:</span>
                <span>{customerHistory.credit.total}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>{isUrdu ? 'استعمال شدہ' : 'Used'}:</span>
                <span>{customerHistory.credit.used}</span>
              </div>
              <div className="flex justify-between text-sm font-medium">
                <span>{isUrdu ? 'باقی' : 'Remaining'}:</span>
                <span>{customerHistory.credit.remaining}</span>
              </div>
            </div>
          )}

          {/* Shopping Cart */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2 font-poppins">
                <ShoppingCart className="h-5 w-5" />
                <span>{t.cart} ({cartItems.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {cartItems.length === 0 ? (
                <p className="text-gray-500 text-center py-4 font-poppins">Cart is empty</p>
              ) : (
                <div className="space-y-3">
                  {cartItems.map((item, index) => (
                    <div key={`${item.id}-${index}`} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <div className="flex-1">
                        <p className="font-medium text-sm font-poppins">{item.name}</p>
                        <p className="text-xs text-gray-600 font-poppins">PKR {Number(item.price).toFixed(2)} each</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateQuantity(String(item.id), -1)}
                          className="touch-target"
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-8 text-center font-poppins">{item.quantity}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateQuantity(String(item.id), 1)}
                          className="touch-target"
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => removeFromCart(String(item.id))}
                          className="touch-target"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bill Summary */}
          {cartItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 font-poppins">
                  <Calculator className="h-5 w-5" />
                  <span>Bill Summary</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="font-poppins">{t.subtotal}:</span>
                  <span className="font-poppins">PKR {subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-poppins">{t.discount}:</span>
                  <span className="font-poppins">PKR {calculateDiscount().toFixed(2)}</span>
                </div>
                {loyaltyDiscountAmount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span className="font-poppins">{t.loyaltyDiscount}:</span>
                    <span className="font-poppins">PKR {loyaltyDiscountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">{t.tax} ({taxRate}%):</span>
                  <span className="font-medium">PKR {tax.toFixed(2)}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-lg font-bold">
                  <span className="font-poppins">{t.total}:</span>
                  <span className="font-poppins">PKR {Math.round(total).toFixed(2)}</span>
                </div>
                
                <div className="space-y-2 mt-4">
                  <Button 
                    className="w-full touch-target font-poppins" 
                    onClick={handleProcessPayment}
                    disabled={isProcessing}
                  >
                    <Receipt className="h-4 w-4 mr-2" />
                    {isProcessing ? t.processing : t.processPayment}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Enhanced Payment Dialog */}
      {showPaymentDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <Card className="w-full max-w-md max-h-[85vh] overflow-y-auto animate-slide-in">
            <CardHeader>
              <CardTitle className="font-poppins">{t.processPayment}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex space-x-2">
                <Button 
                  variant={paymentMethod==='cash' ? 'default' : 'outline'}
                  onClick={()=>setPaymentMethod('cash')}
                  className="flex-1 font-poppins"
                >{isUrdu ? 'نقد' : 'Cash'}</Button>
                <Button 
                  variant={paymentMethod==='credit' ? 'default' : 'outline'}
                  onClick={()=>setPaymentMethod('credit')}
                  className="flex-1 font-poppins"
                >{isUrdu ? 'کریڈٹ' : 'Credit'}</Button>
              </div>

              

              <div>
                <label className="block text-sm font-medium mb-2 font-poppins">{t.discount}</label>
                <Input 
                  type="number" 
                  value={discount} 
                  onChange={(e) => setDiscount(e.target.value)}
                  min="0"
                  max="100"
                  className="font-poppins"
                />
              </div>

              {paymentMethod === 'cash' && (
                <div>
                  <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'طالب علم کا نام' : 'Student Name'}</label>
                  <Input 
                    value={customerInfo.studentName} 
                    onChange={(e)=>setCustomerInfo({...customerInfo,studentName:e.target.value})} 
                    className="font-poppins" 
                  />
                </div>
              )}

              {/* Removed duplicate Student Name field (kept in credit section) */}

              {paymentMethod === 'credit' && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'رول نمبر' : 'Roll Number'}</label>
                    <Input value={customerInfo.rollNumber} onChange={(e)=>handleRollNumberChange(e.target.value)} className="font-poppins" />
                  </div>
                  {/* Removed Student Name field from credit form per request */}
                  <div>
                    <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'والد کا نام' : 'Father Name'}</label>
                    <Input value={customerInfo.fatherName} onChange={(e)=>setCustomerInfo({...customerInfo,fatherName:e.target.value})} className="font-poppins" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'کلاس' : 'Class'}</label>
                    <Input value={customerInfo.className} onChange={(e)=>setCustomerInfo({...customerInfo,className:e.target.value})} className="font-poppins" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'فون نمبر' : 'Phone Number'}</label>
                    <Input value={customerInfo.phone} onChange={(e)=>setCustomerInfo({...customerInfo,phone:e.target.value})} className="font-poppins" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'پتہ' : 'Address'}</label>
                    <Textarea value={customerInfo.address} onChange={(e)=>setCustomerInfo({...customerInfo,address:e.target.value})} className="font-poppins" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 font-poppins">{isUrdu ? 'نوٹس' : 'Notes'}</label>
                    <Textarea value={customerInfo.notes} onChange={(e)=>setCustomerInfo({...customerInfo,notes:e.target.value})} className="font-poppins" />
                  </div>
                  {/* Removed Credit Amount field as requested */}
                </div>
              )}

              
              {paymentMethod === 'credit' && customerHistory?.credit.remaining < total && (
                <div className="bg-red-50 p-4 rounded mt-2">
                  <div className="flex justify-between">
                    <span className="font-poppins">{isUrdu ? 'کریڈٹ ناکافی' : 'Insufficient Credit'}:</span>
                    <span className="font-bold text-red-600 font-poppins">
                      PKR {customerHistory.credit.remaining.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
              {paymentMethod !== 'cash' && (
                <div className="h-[120px]"></div>
              )}

              <div className="flex space-x-2 pt-2">
                <Button 
                  onClick={confirmPayment}
                  className="flex-1 touch-target font-poppins"
                  disabled={
                    isProcessing ||
                    (paymentMethod === 'credit' && customerHistory?.credit.remaining < total)
                  }
                >
                  <CheckCircle className="h-4 w-4 mr-2 text-green-500" />
                  {isProcessing ? t.processing : t.confirmPayment}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => { resetPaymentForm(); setShowPaymentDialog(false); }}
                  disabled={isProcessing}
                  className="touch-target font-poppins"
                >
                  {t.cancel}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      
      {/* Barcode Scanner Dialog */}
      <Dialog open={showBarcodeScanner} onOpenChange={setShowBarcodeScanner}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Barcode className="h-5 w-5 mr-2" />
              {isUrdu ? 'بار کوڈ اسکینر' : 'Barcode Scanner'}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <BarcodeScanner 
              onScan={handleBarcodeScanned} 
              isUrdu={isUrdu} 
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  ) as JSX.Element;
};

export default POSSystem;