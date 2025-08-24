const INVENTORY_STORAGE_KEY = 'pharmacy_inventory';

// Sample inventory item data (commented out)
/*
{
  "id": "687f773f0a1a43eccf5b2d26",
  "_id": "687f773f0a1a43eccf5b2d26",
  "medicineId": "686fb47b982c7784540707ba",
  "name": "regix",
  "genericName": "allergy",
  "price": 40,
  "quantity": 5,
  "packQuantity": 10,
  "totalItems": 33,
  "stock": 33,
  "minStock": 10,
  "purchasePrice": 20,
  "salePrice": 40,
  "buyPricePerPack": 200,
  "salePricePerPack": 400,
  "unitBuyPrice": 20,
  "unitSalePrice": 40,
  "profitPerUnit": 20,
  "expiryDate": "2025-09-03T00:00:00.000Z",
  "supplierName": "zian arif ",
  "supplier": {
      "_id": "687f5a3399001639f7bc62e3",
      "name": "zian arif "
  },
  "status": "approved",
  "date": "2025-07-22T11:34:23.882Z"
}
*/

export interface InventoryItem {
  id: string;
  name: string;
  genericName: string;
  price: number;
  stock: number;
  barcode?: string;
  category?: string;
  manufacturer?: string;
  minStock?: number;
  maxStock?: number;
  purchasePrice?: number;
  salePrice?: number;
  buyPricePerPack?: number;
  salePricePerPack?: number;
  profitPerUnit?: number;
  unitBuyPrice?: number;
  unitSalePrice?: number;
  invoiceNumber?: string;
  batchNo?: string;
  expiryDate?: string;
  manufacturingDate?: string;
  supplierName?: string;
  date?: string;
  medicineId?: string;
  status?: 'pending' | 'approved';
  quantity?: number;
  packs?: number;
  packQuantity?: number;
  totalItems?: number;
  supplier?: { _id?: string; id?: string; name?: string };
}

export const getInventory = async (): Promise<InventoryItem[]> => {
  try {
    // Fetch inventory items
    const response = await fetch('/api/add-stock');
    if (!response.ok) {
      throw new Error('Failed to fetch inventory');
    }

    const records = await response.json();

    const itemsRaw: InventoryItem[] = records.map((rec: any) => {
      const packQty = rec.packQuantity || (rec.totalItems && rec.quantity ? Math.round(Number(rec.totalItems) / Number(rec.quantity)) : 1);
      // Broader fallbacks for old records that may only store buyPrice or purchasePrice
      const unitBuyRaw = rec.unitBuyPrice ?? rec.unitPrice ?? rec.purchasePrice ?? rec.buyPrice;
      const unitBuy = unitBuyRaw !== undefined ? Number(unitBuyRaw) : (
        (rec.unitSalePrice ?? rec.salePrice ?? rec.unitPrice ?? rec.price) !== undefined && rec.profitPerUnit !== undefined
          ? (rec.unitSalePrice ?? rec.salePrice ?? rec.unitPrice ?? rec.price) - rec.profitPerUnit
          : undefined
      );
      const unitSaleRaw = rec.unitSalePrice ?? rec.salePrice ?? rec.unitPrice ?? rec.price;
      const unitSale = unitSaleRaw !== undefined ? Number(unitSaleRaw) : undefined;
      const buyPerPack = rec.buyPricePerPack ?? rec.buyPrice ?? (unitBuy !== undefined ? unitBuy * packQty : undefined);
      const salePerPack = rec.salePricePerPack ?? (unitSale !== undefined ? unitSale * packQty : undefined);
      const unitBuyFinal = unitBuy ?? (buyPerPack !== undefined ? buyPerPack / packQty : undefined);
      const unitSaleFinal = unitSale ?? (salePerPack !== undefined ? salePerPack / packQty : undefined);
      const totalUnits = rec.totalItems ?? (rec.quantity ? Number(rec.quantity) * packQty : undefined);
      return {
        id: rec._id,
        _id: rec._id,
        medicineId: rec.medicine?._id || rec.medicine,
        name: rec.itemName ?? rec.medicine?.name ?? rec.name ?? '',
        genericName: rec.medicine?.genericName || rec.genericName || '',
        price: rec.unitSalePrice ?? rec.salePrice ?? rec.unitPrice ?? rec.price ?? 0,
        quantity: rec.quantity ?? 0,
        packQuantity: packQty,
        totalItems: totalUnits,
        stock: rec.totalItems ?? ((rec.quantity || 0) * (rec.packQuantity || 1)),
        barcode: rec.medicine?.barcode || rec.barcode,
        category: rec.medicine?.category || rec.category,
        manufacturer: rec.medicine?.manufacturer || rec.manufacturer,
        minStock: rec.minStock,
        purchasePrice: unitBuyFinal,
        salePrice: unitSaleFinal,
        buyPricePerPack: buyPerPack,
        salePricePerPack: salePerPack,
        unitBuyPrice: unitBuyFinal,
        unitSalePrice: unitSaleFinal,
        profitPerUnit: rec.profitPerUnit,
        invoiceNumber: rec.invoiceNumber,
         batchNo: rec.batchNo || rec.batchNumber,
        expiryDate: rec.expiryDate,
        supplierName: rec.supplier?.name,
        supplier: rec.supplier ? { _id: rec.supplier._id, name: rec.supplier.name } : undefined,
        status: rec.status ?? 'approved',
        date: rec.date ?? rec.createdAt ?? (rec._id ? new Date(parseInt(rec._id.toString().substring(0,8),16)*1000).toISOString() : undefined),
        createdAt: rec.createdAt
      };
    });

    // Merge by normalized name to avoid duplicate rows for same product
    const byName = new Map<string, InventoryItem & { createdAt?: string | Date }>();
    for (const it of itemsRaw) {
      const key = (it.name || '').trim().toLowerCase();
      const existing = byName.get(key);
      if (!existing) {
        byName.set(key, { ...it });
        continue;
      }
      // Sum stocks, totalItems and packs (quantity)
      const stockA = Number(existing.stock || 0);
      const stockB = Number(it.stock || 0);
      const totalItemsA = Number(existing.totalItems || 0);
      const totalItemsB = Number(it.totalItems || 0);
      existing.stock = stockA + stockB;
      existing.totalItems = totalItemsA + totalItemsB;
      const packsA = Number(existing.quantity || 0);
      const packsB = Number(it.quantity || 0);
      existing.quantity = packsA + packsB;
      // Keep latest by date for metadata
      const aDate = existing.date ? new Date(existing.date) : new Date(0);
      const bDate = it.date ? new Date(it.date) : new Date(0);
      if (bDate > aDate) {
        existing.packQuantity = it.packQuantity ?? existing.packQuantity;
        existing.price = it.price ?? existing.price;
        existing.unitBuyPrice = it.unitBuyPrice ?? existing.unitBuyPrice;
        existing.unitSalePrice = it.unitSalePrice ?? existing.unitSalePrice;
        existing.buyPricePerPack = it.buyPricePerPack ?? existing.buyPricePerPack;
        existing.salePricePerPack = it.salePricePerPack ?? existing.salePricePerPack;
        existing.minStock = it.minStock ?? existing.minStock;
        existing.expiryDate = it.expiryDate ?? existing.expiryDate;
        existing.invoiceNumber = it.invoiceNumber ?? existing.invoiceNumber;
        existing.category = it.category ?? existing.category;
        existing.supplier = it.supplier ?? existing.supplier;
        existing.supplierName = it.supplierName ?? existing.supplierName;
        existing.date = it.date ?? existing.date;
      }
    }

    const items = Array.from(byName.values());
    return items;
  } catch (error) {
    console.error('Error fetching inventory:', error);
    throw error;
  }
};

export const saveInventory = async (items: InventoryItem[]): Promise<void> => {
  try {
    const response = await fetch('/api/inventory', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(items)
    });
    
    if (!response.ok) {
      throw new Error('Failed to save inventory');
    }
  } catch (error) {
    console.error('Error saving inventory:', error);
    throw error;
  }
};

export const searchInventory = async (query: string): Promise<InventoryItem[]> => {
  try {
    const response = await fetch(`/api/inventory/search?q=${encodeURIComponent(query)}`);
    if (!response.ok) {
      throw new Error('Failed to search inventory');
    }
    return await response.json();
  } catch (error) {
    console.error('Error searching inventory:', error);
    throw error;
  }
};

export const addInventoryItem = async (item: Omit<InventoryItem, 'id'>): Promise<InventoryItem> => {
  try {
    const response = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!response.ok) {
      throw new Error('Failed to add inventory item');
    }
    return await response.json();
  } catch (error) {
    console.error('Error adding inventory item:', error);
    throw error;
  }
};

export const updateItemStock = async (itemId: string, quantityChange: number): Promise<InventoryItem> => {
  try {
    const response = await fetch(`/api/add-stock/${itemId}/quantity`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ change: quantityChange })
    });
    
    if (!response.ok) {
      throw new Error('Failed to update item stock');
    }
    return await response.json();
  } catch (error) {
    console.error('Error updating item stock:', error);
    throw error;
  }
};

// Adjust stock in UNITS (totalItems) for sales/returns
export const updateItemUnits = async (itemId: string, unitChange: number): Promise<InventoryItem> => {
  try {
    const response = await fetch(`/api/add-stock/${itemId}/items`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ change: unitChange })
    });
    if (!response.ok) {
      let msg = 'Failed to update item units';
      try { const err = await response.json(); msg = err?.error || msg; } catch {}
      throw new Error(msg);
    }
    return await response.json();
  } catch (error) {
    console.error('Error updating item units:', error);
    throw error;
  }
};

// Deduct inventory stock by item name using Inventory routes
export const deductInventoryByName = async (name: string, unitChange: number): Promise<any> => {
  if (!name || typeof unitChange !== 'number') throw new Error('Invalid params');
  try {
    // 1) find inventory item by name
    const searchRes = await fetch(`/api/inventory/search?q=${encodeURIComponent(name)}`);
    if (!searchRes.ok) {
      let msg = 'Failed to search inventory';
      try { const e = await searchRes.json(); msg = e?.error || msg; } catch {}
      throw new Error(msg);
    }
    const items = await searchRes.json();
    // find exact case-insensitive match
    const norm = (s: string) => (s || '').trim().toLowerCase();
    const inv = (items || []).find((it: any) => norm(it.name) === norm(name)) || items?.[0];
    if (!inv?._id) throw new Error(`Inventory item not found for: ${name}`);

    // 2) patch stock
    const patchRes = await fetch(`/api/inventory/${inv._id}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ change: unitChange })
    });
    if (!patchRes.ok) {
      let msg = 'Failed to adjust inventory stock';
      try { const e = await patchRes.json(); msg = e?.error || msg; } catch {}
      throw new Error(msg);
    }
    return await patchRes.json();
  } catch (err) {
    console.error('Error deducting inventory by name:', err);
    throw err;
  }
};
