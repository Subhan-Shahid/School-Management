const express = require('express');
const router = express.Router();

const Inventory = require('../models/Inventory');
const AddStock = require('../models/AddStock');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');

// POST /api/supplier-returns
// Expected body: { purchaseId: string, items: [{ purchaseItemId, quantity }] }
// quantity is in UNITS (not packs)
router.post('/', async (req, res) => {
  try {
    const { purchaseId, items } = req.body;
    if (!purchaseId || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'Missing purchaseId or items' });
    }

    // Try to load as Purchase first
    let purchase = await Purchase.findById(purchaseId);
    let usingAddStock = false;
    let addStockDoc = null;
    if (!purchase) {
      // Fallback: this is an AddStock-based return (supplier return without a Purchase doc)
      addStockDoc = await AddStock.findById(purchaseId);
      if (!addStockDoc) return res.status(404).json({ error: 'Purchase not found' });
      usingAddStock = true;
    }

    let refundTotal = 0;

    for (const ret of items) {
      const { purchaseItemId, quantity } = ret;
      if (!quantity || quantity <= 0) continue;

      if (!usingAddStock) {
        // Purchase path
        let buyPricePerUnit, medicineId;
        if (purchase.items && purchase.items.length) {
          const pItem = purchase.items.id(purchaseItemId);
          if (!pItem) continue;
          buyPricePerUnit = pItem.buyPricePerUnit || (pItem.buyPricePerPack / pItem.packQuantity);
          medicineId = pItem.medicine || pItem.medicineId;
          pItem.totalItems = Math.max(0, pItem.totalItems - quantity);
        } else {
          // single item purchase fallback
          buyPricePerUnit = purchase.buyPricePerUnit;
          medicineId = purchase.medicine;
          purchase.totalItems = Math.max(0, (purchase.totalItems || purchase.quantity * purchase.packQuantity) - quantity);
        }

        refundTotal += quantity * buyPricePerUnit;
        await Inventory.findByIdAndUpdate(medicineId, { $inc: { stock: -quantity } });
        await AddStock.findOneAndUpdate({ medicine: medicineId, status: 'approved' }, { $inc: { totalItems: -quantity } }, { sort: { date: -1 } });
      } else {
        // AddStock path
        const unitBuy = addStockDoc.unitBuyPrice || (addStockDoc.buyPricePerPack / addStockDoc.packQuantity);
        refundTotal += quantity * (unitBuy || 0);

        // Inventory item found by name
        const inv = await Inventory.findOne({ name: addStockDoc.itemName });
        if (inv) {
          await Inventory.findByIdAndUpdate(inv._id, { $inc: { stock: -quantity } });
        }
        // Decrease the same AddStock document's units
        await AddStock.findByIdAndUpdate(addStockDoc._id, { $inc: { totalItems: -quantity } });
      }
    }

    if (!usingAddStock) {
      // Update purchase totals and save
      purchase.totalPurchaseAmount = Math.max(0, (purchase.totalPurchaseAmount || 0) - refundTotal);
      await purchase.save().catch(() => {});
      // Update supplier totals
      await Supplier.findByIdAndUpdate(purchase.supplier, {
        $inc: { totalPurchases: -refundTotal },
        $push: {
          returns: { amount: refundTotal, date: new Date(), purchase: purchaseId },
        },
      }).catch(() => {});
    } else {
      // Supplier from AddStock doc
      await Supplier.findByIdAndUpdate(addStockDoc.supplier, {
        $inc: { totalPurchases: -refundTotal },
        $push: {
          returns: { amount: refundTotal, date: new Date(), purchase: purchaseId },
        },
      }).catch(() => {});
    }

    return res.json({ refunded: refundTotal });
  } catch (err) {
    console.error('Supplier return error:', err.message);
    res.status(500).json({ error: 'Failed to process supplier return', details: err.message });
  }
});

module.exports = router;
