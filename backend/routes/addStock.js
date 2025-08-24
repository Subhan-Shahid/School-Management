const express = require('express');
const router = express.Router();
const AddStock = require('../models/AddStock');

const Supplier = require('../models/Supplier');
const Inventory = require('../models/Inventory');

// GET /api/add-stock/summary - Sum of purchases (totalPrice) with optional date/status filters
router.get('/summary', async (req, res) => {
  try {
    const { from, to, status } = req.query;
    const match = { deleted: { $ne: true } };
    if (status && status !== 'all') match.status = status;
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) match.date.$lte = new Date(`${to}T23:59:59.999Z`);
    }

    const pipeline = [
      { $match: match },
      {
        $group: {
          _id: null,
          totalPurchases: {
            $sum: { $ifNull: [ '$totalPrice', { $multiply: ['$buyPricePerPack', '$quantity'] } ] }
          },
          count: { $sum: 1 }
        }
      }
    ];

    const result = await AddStock.aggregate(pipeline);
    const totalPurchases = result.length ? result[0].totalPurchases : 0;
    const count = result.length ? result[0].count : 0;
    res.json({ totalPurchases, count, from: from || null, to: to || null, status: status || 'all' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to summarize purchases', details: error.message });
  }
});

// POST /api/add-stock - Add stock record
router.post('/', async (req, res) => {
  try {
    console.log('AddStock POST req.body:', req.body);
    const { itemName, quantity, packQuantity, buyPricePerPack, salePricePerPack, supplier, expiryDate, minStock, invoiceNumber, category, barcode } = req.body;
    const normalizedName = (itemName || '').trim();
    if (!itemName || !quantity || !packQuantity || !buyPricePerPack || !supplier) {
      return res.status(400).json({ error: 'itemName, quantity, packQuantity, buyPricePerPack, supplier are required' });
    }
    // Calculate derived unit prices & profit
    const unitBuyPrice = buyPricePerPack / packQuantity;
    const totalItems = quantity * packQuantity;
    const unitSalePrice = salePricePerPack ? (salePricePerPack / packQuantity) : undefined;
    const profitPerUnit = (unitSalePrice !== undefined) ? (unitSalePrice - unitBuyPrice) : undefined;

    const sup = await Supplier.findById(supplier);
    if (!sup) {
      return res.status(404).json({ error: 'Supplier not found' });
    }
    const totalPrice = buyPricePerPack * quantity;
    const addStock = new AddStock({
      itemName: normalizedName,
      quantity, // number of packs
      packQuantity,
      buyPricePerPack,
      salePricePerPack,
      unitBuyPrice,
      unitSalePrice,
      profitPerUnit,
      totalItems,
      unitPrice: unitBuyPrice, // legacy field
      invoiceNumber,
      barcode,
      supplier,
      expiryDate,
      minStock,
      category,
      totalPrice
    });
    await addStock.save();
    console.log('Saved AddStock doc:', addStock);

    // Update supplier order history and aggregates
    try {
      await Supplier.findByIdAndUpdate(supplier, {
        $inc: {
          // Increment by monetary value, not by number of items
          totalPurchases: totalPrice
        },
        $push: {
          purchases: {
            date: new Date(),
            amount: totalPrice,
            items: totalItems,
            invoice: invoiceNumber || ''
          }
        },
        lastOrder: new Date()
      });
    } catch (err) {
      console.error('Failed to update supplier order history:', err.message);
    }

    res.status(201).json(addStock);
  } catch (error) {
    res.status(500).json({ error: 'Failed to add stock', details: error.message });
  }
});

// GET /api/add-stock/items - List distinct item names
router.get('/items', async (_req, res) => {
  try {
    const items = await AddStock.distinct('itemName', { deleted: { $ne: true }, hidden: { $ne: true } });
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch item names', details: error.message });
  }
});

// GET /api/add-stock - List APPROVED stock additions (default inventory)
router.get('/', async (_req, res) => {
  try {
    const records = await AddStock.find({ status: 'approved', deleted: { $ne: true }, hidden: { $ne: true } }).populate('supplier');
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stock records', details: error.message });
  }
});

// GET /api/add-stock/by-supplier/:supplierId - Approved stock additions for a supplier
router.get('/by-supplier/:supplierId', async (req, res) => {
  try {
    const { supplierId } = req.params;
    // Support both ref id in `supplier` and denormalized `supplier._id`
    const records = await AddStock.find({
      status: 'approved',
      deleted: { $ne: true },
      hidden: { $ne: true },
      $or: [
        { supplier: supplierId },
        { 'supplier._id': supplierId },
      ],
    })
      .populate('supplier')
      .sort({ date: -1 });

    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch supplier stock records', details: error.message });
  }
});

// GET /api/add-stock/pending - List PENDING stock additions for review
router.get('/pending', async (_req, res) => {
  try {
    const pending = await AddStock.find({ status: 'pending', deleted: { $ne: true }, hidden: { $ne: true } }).populate('supplier');
    res.json(pending);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch pending records', details: error.message });
  }
});

// PATCH /api/add-stock/:id/approve - mark pending record as approved
// Approve a pending add-stock record and update Inventory stock by totalItems
router.patch('/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    // 1. mark as approved
    const updated = await AddStock.findByIdAndUpdate(
      id,
      { $set: { status: 'approved', hidden: false, deleted: false } },
      { new: true }
    ).populate('supplier').lean();
    if (!updated) return res.status(404).json({ error: 'Record not found' });

    // 2. Increment Inventory stock by totalItems (packs * units per pack)
    try {
      const { itemName, totalItems, unitSalePrice, unitBuyPrice, expiryDate, supplier, category } = updated;
      if (itemName) {
        const normalizedName = (itemName || '').trim();
        const nameMatch = new RegExp(`^${normalizedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
        const updatedInv = await Inventory.findOneAndUpdate(
          { name: nameMatch },
          {
            $inc: { stock: totalItems },
            $set: {
              // Keep latest prices and metadata
              price: unitSalePrice ?? 0,
              expiryDate,
              supplierId: supplier ? supplier._id : undefined,
              lastPurchaseDate: new Date(),
              lastPurchasePrice: unitBuyPrice ?? undefined,
              updatedAt: new Date(),
            },
          },
          { upsert: false, new: true }
        );
        if (!updatedInv) {
          // Do not fail the approval flow if inventory record was not found.
          // Frontend was reporting a failure despite approval; return success with a warning.
          console.warn('Inventory item not found for update on approval:', normalizedName);
        }
      }
    } catch (err) {
      console.error('Failed to update Inventory stock on approval:', err.message);
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to approve record', details: error.message });
  }
});

// PATCH /api/add-stock/:id/quantity - Adjust quantity (increment/decrement)
router.patch('/:id/quantity', async (req, res) => {
  try {
    const { id } = req.params;
    const { change } = req.body;
    if (typeof change !== 'number') {
      return res.status(400).json({ error: 'change must be a number' });
    }
    const updated = await AddStock.findByIdAndUpdate(id, { $inc: { quantity: change } }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Record not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to adjust quantity', details: error.message });
  }
});

// PATCH /api/add-stock/:id/items - Adjust totalItems (units) without changing packs
router.patch('/:id/items', async (req, res) => {
  try {
    const { id } = req.params;
    const { change } = req.body;
    if (typeof change !== 'number') {
      return res.status(400).json({ error: 'change must be a number' });
    }
    const record = await AddStock.findById(id);
    if (!record) return res.status(404).json({ error: 'Record not found' });

    const newTotal = (record.totalItems || (record.quantity * record.packQuantity)) + change;
    if (newTotal < 0) {
      return res.status(400).json({ error: 'Resulting totalItems cannot be negative' });
    }

    record.totalItems = newTotal;
    await record.save();

    res.json(record);
  } catch (error) {
    res.status(500).json({ error: 'Failed to adjust items', details: error.message });
  }
});

// PUT /api/add-stock/:id - Update a stock record
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const updated = await AddStock.findByIdAndUpdate(id, updateData, { new: true }).populate('supplier');
    if (!updated) {
      return res.status(404).json({ error: 'Stock record not found' });
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update stock record', details: error.message });
  }
});

// DELETE /api/add-stock/:id - Delete a stock record
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await AddStock.findByIdAndUpdate(id, { $set: { deleted: true } }, { new: true });
    if (!updated) {
      return res.status(404).json({ error: 'Stock record not found' });
    }
    res.json({ message: 'Stock record deleted (soft)' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete stock record', details: error.message });
  }
});

// PATCH /api/add-stock/:id/hide - Hide a stock record (non-destructive)
router.patch('/:id/hide', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await AddStock.findByIdAndUpdate(id, { $set: { hidden: true } }, { new: true });
    if (!updated) {
      return res.status(404).json({ error: 'Stock record not found' });
    }
    res.json({ message: 'Stock record hidden' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to hide stock record', details: error.message });
  }
});

// BULK IMPORT CSV/Excel converted JSON
router.post('/bulk', async (req, res) => {
  try {
    const { items, status: bulkStatus } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items array required' });
    }

    const inserted = [];
    let skipped = 0;

    // helper to parse number safely
    const num = (v) => {
      if (v === undefined || v === null || v === '') return undefined;
      const n = Number(v);
      return Number.isNaN(n) ? undefined : n;
    };

    for (const row of items) {
      // Accept both old and new headers
      const itemName = (row.itemName || row.medicine || row.name || row.Name || '').toString().trim();
      const quantity = num(row.quantity) ?? num(row.Quantity) ?? num(row.stock) ?? num(row.Stock);
      const packQuantity = num(row.packQuantity) ?? num(row['Units/Pack']);
      const buyPricePerPack = num(row.buyPricePerPack);
      const salePricePerPack = num(row.salePricePerPack);
      let unitBuyPrice = num(row.unitBuyPrice);
      let unitSalePrice = num(row.unitSalePrice) ?? num(row.unitPrice) ?? num(row.price);
      let totalItems = num(row.totalItems);
      let totalPrice = num(row.totalPrice);
      const invoiceNumber = row.invoiceNumber || row.invoice || row['Invoice #'] || undefined;
      const barcode = row.barcode || row.Barcode || row.BARCODE || undefined;
      const category = row.category || undefined;
      const expiryDateRaw = row.expiryDate || row.ExpiryDate || row['Expiry Date'] || row.expiry || undefined;
      const minStock = num(row.minStock) ?? num(row.MinStock) ?? num(row.min);
      // supplier can be an id or a name
      const supplierField = row.supplier || row.supplierId || row.supplier_id || row.Supplier || row['Supplier Name'] || row.supplierName;

      // Compute missing derived fields when possible
      if (quantity !== undefined && packQuantity !== undefined && totalItems === undefined) {
        totalItems = quantity * packQuantity;
      }
      if (unitBuyPrice === undefined && buyPricePerPack !== undefined && packQuantity !== undefined) {
        unitBuyPrice = buyPricePerPack / packQuantity;
      }
      if (unitSalePrice === undefined && salePricePerPack !== undefined && packQuantity !== undefined) {
        unitSalePrice = salePricePerPack / packQuantity;
      }
      if (totalPrice === undefined && buyPricePerPack !== undefined && quantity !== undefined) {
        totalPrice = buyPricePerPack * quantity;
      }

      // Validate minimally required fields based on AddStock schema
      if (!itemName || quantity === undefined || packQuantity === undefined || buyPricePerPack === undefined || !supplierField) {
        skipped++;
        continue;
      }

      // Resolve supplier: if it looks like an ObjectId, try by id; else by name
      let supplierId = undefined;
      const isObjectIdLike = typeof supplierField === 'string' && /^[a-fA-F0-9]{24}$/.test(supplierField);
      if (isObjectIdLike) {
        const supById = await Supplier.findById(supplierField);
        if (supById) supplierId = supById._id;
      }
      if (!supplierId) {
        const supName = supplierField.toString().trim() || 'Unknown Supplier';
        let sup = await Supplier.findOne({ name: supName });
        if (!sup) {
          sup = new Supplier({ name: supName });
          await sup.save();
        }
        supplierId = sup._id;
      }

      const status = bulkStatus === 'approved' ? 'approved' : (row.status === 'approved' ? 'approved' : 'pending');
      const expiryDate = expiryDateRaw ? new Date(expiryDateRaw) : undefined;
      const profitPerUnit = (unitSalePrice !== undefined && unitBuyPrice !== undefined) ? (unitSalePrice - unitBuyPrice) : undefined;

      const addStock = new AddStock({
        itemName,
        quantity,
        packQuantity,
        buyPricePerPack,
        salePricePerPack,
        unitBuyPrice,
        unitSalePrice,
        profitPerUnit,
        totalItems,
        unitPrice: unitBuyPrice, // legacy field compatibility
        totalPrice,
        invoiceNumber,
        barcode,
        category,
        supplier: supplierId,
        expiryDate,
        minStock,
        status,
      });

      await addStock.save();
      inserted.push(addStock);
    }

    return res.json({ inserted: inserted.length, skipped });
  } catch (error) {
    return res.status(500).json({ error: 'Bulk import failed', details: error.message });
  }
});

// EXPORT to CSV
router.get('/export', async (_req, res) => {
  try {
    const records = await AddStock.find({ deleted: { $ne: true }, hidden: { $ne: true } }).populate('supplier');

    let csv = 'ItemName,Quantity,UnitPrice,Supplier,ExpiryDate,MinStock\n';
    records.forEach(r => {
      csv += `${r.medicine.name},${r.quantity},${r.unitPrice},${r.supplier.name},${r.expiryDate ? new Date(r.expiryDate).toISOString().split('T')[0] : ''},${r.minStock || ''}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="addstock_export.csv"');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: 'Export failed', details: error.message });
  }
});

module.exports = router;
