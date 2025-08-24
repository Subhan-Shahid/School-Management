const express = require('express');
const router = express.Router();

const Sale = require('../models/Sale');
const Inventory = require('../models/Inventory');
const DailySale = require('../models/DailySale');
const MonthlySale = require('../models/MonthlySale');
const AddStock = require('../models/AddStock');
const Customer = require('../models/Customer');

// POST /api/returns
// Expected body: { saleId: string, items: [{ saleItemId, quantity, reason }] }
router.post('/', async (req, res) => {
  try {
    const { saleId, items } = req.body;
    if (!saleId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Invalid payload' });
    }

    // Fetch sale with items
    const sale = await Sale.findById(saleId);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });

    let refundTotal = 0;

    // Adjust each item in sale, inventory, and add-stock
    for (const ret of items) {
      const saleItem = sale.items.id(ret.saleItemId);
      if (!saleItem) continue;

      // Ensure not exceeding original qty
      const qtyToReturn = Math.min(ret.quantity, saleItem.quantity);
      if (qtyToReturn <= 0) continue;

      // Increment inventory units
      await Inventory.findByIdAndUpdate(saleItem.medicineId, {
        $inc: { stock: qtyToReturn },
      });

      // Also increment AddStock.totalItems so dashboard metrics stay in sync
      // Pick the most recent approved AddStock entry for this medicine
      await AddStock.findOneAndUpdate(
        { medicine: saleItem.medicineId, status: 'approved' },
        { $inc: { totalItems: qtyToReturn } },
        { sort: { date: -1 } }
      );

      // Update sale item quantity
      saleItem.quantity -= qtyToReturn;
      refundTotal += qtyToReturn * saleItem.price;
    }

    // Reduce sale totalAmount
    sale.totalAmount = Math.max(0, sale.totalAmount - refundTotal);
    await sale.save();

    // Update daily & monthly aggregates
    const saleDate = new Date(sale.date);
    const dayStart = new Date(saleDate.getFullYear(), saleDate.getMonth(), saleDate.getDate());
    await DailySale.findOneAndUpdate(
      { date: dayStart },
      { $inc: { totalAmount: -refundTotal } },
    );

    const monthKey = saleDate.getFullYear() + '-' + ('0' + (saleDate.getMonth() + 1)).slice(-2);
    await MonthlySale.findOneAndUpdate(
      { month: monthKey },
      { $inc: { totalAmount: -refundTotal } },
    );

    // If original sale was credit and linked to a customer, update their record
    if (sale.paymentMethod === 'credit' && sale.customerId) {
      try {
        // Decrease customer's totalPurchases and loyaltyPoints
        const points = Math.floor(refundTotal / 100);
        await Customer.findByIdAndUpdate(sale.customerId, {
          $inc: { totalPurchases: -refundTotal, loyaltyPoints: -points },
          $push: {
            creditHistory: {
              medicines: items.map(it => ({ medicineId: sale.items.id(it.saleItemId)?.medicineId, quantity: it.quantity, price: 0 })),
              amount: -refundTotal,
              date: new Date(),
              paid: true
            }
          }
        });
      } catch (err) {
        console.error('Failed to update customer on return', err.message);
      }
    }

    return res.json({ refunded: refundTotal, sale });
  } catch (err) {
    console.error('Return processing failed', err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
