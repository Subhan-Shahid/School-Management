const express = require('express');
const router = express.Router();
const Sale = require('../models/Sale');
const DailySale = require('../models/DailySale');
const MonthlySale = require('../models/MonthlySale');
const Inventory = require('../models/Inventory');
const AddStock = require('../models/AddStock');
const Customer = require('../models/Customer');

// Get all sales
router.get('/', async (req, res) => {
  try {
    const sales = await Sale.find().sort({ date: -1 });
    res.json(sales);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Adjust a credit sale (reduce or correct amount)
router.patch('/:id/adjust-credit', async (req, res) => {
  try {
    const { id } = req.params;
    const { newAmount, reason } = req.body;
    const sale = await Sale.findById(id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    if (sale.paymentMethod !== 'credit') {
      return res.status(400).json({ error: 'Only credit sales can be adjusted' });
    }
    const oldAmount = sale.totalAmount || sale.total || 0;
    const updatedAmount = Number(newAmount);
    if (!Number.isFinite(updatedAmount) || updatedAmount < 0) {
      return res.status(400).json({ error: 'newAmount must be a non-negative number' });
    }
    const diff = oldAmount - updatedAmount; // positive diff means decrease

    // Update sale amount
    sale.totalAmount = updatedAmount;
    await sale.save();

    // Adjust Daily and Monthly aggregates where this sale contributed
    const date = new Date(sale.date);
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const monthKey = date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2);

    // Decrease totals by diff (if positive)
    if (diff !== 0) {
      await DailySale.findOneAndUpdate(
        { date: dayStart },
        { $inc: { totalAmount: -diff } },
        { upsert: false }
      ).catch(() => {});
      await MonthlySale.findOneAndUpdate(
        { month: monthKey },
        { $inc: { totalAmount: -diff } },
        { upsert: false }
      ).catch(() => {});
    }

    // Update customer credit history and totals (append an adjustment entry)
    if (sale.customerId) {
      await Customer.findByIdAndUpdate(sale.customerId, {
        $inc: { totalPurchases: -diff },
        $push: {
          creditHistory: {
            medicines: sale.items?.map(it => ({ medicineId: it.medicineId, quantity: it.quantity, price: it.price })) || [],
            amount: -diff,
            date: new Date(),
            paid: false,
            note: reason || 'Adjustment'
          }
        }
      }).catch(() => {});
    }

    res.json({ success: true, id, oldAmount, newAmount: updatedAmount, diff });
  } catch (err) {
    console.error('adjust-credit failed', err);
    res.status(500).json({ error: err.message });
  }
});

// Add new sale
router.post('/', async (req, res) => {
  try {
    const newSale = new Sale(req.body);
    const savedSale = await newSale.save();

    // Update inventory for each item in the sale
    for (const item of savedSale.items) {
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) continue;
      let updated = null;
      // 1) Try by explicit Inventory _id
      if (item.medicineId) {
        try {
          updated = await Inventory.findByIdAndUpdate(
            item.medicineId,
            { $inc: { stock: -qty } },
            { new: true }
          );
        } catch (_) {}
      }
      // 2) Fallback by exact case-insensitive name match
      if (!updated) {
        const name = item.medicineName || item.name;
        if (name) {
          const normalized = (name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          updated = await Inventory.findOneAndUpdate(
            { name: new RegExp(`^${normalized}$`, 'i') },
            { $inc: { stock: -qty } },
            { new: true }
          );
        }
      }
      // 3) Also decrement AddStock aggregate (approved records) by item name so UI
      //    that reads from AddStock reflects reduced stock.
      try {
        const name = item.medicineName || item.name;
        if (name) {
          const normalized = (name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const addDocs = await AddStock.find({
            status: 'approved',
            deleted: { $ne: true },
            hidden: { $ne: true },
            itemName: new RegExp(`^${normalized}$`, 'i')
          }).sort({ date: 1 }); // FIFO

          let remaining = qty;
          for (const rec of addDocs) {
            if (remaining <= 0) break;
            const available = (rec.totalItems != null)
              ? Number(rec.totalItems)
              : (Number(rec.quantity || 0) * Number(rec.packQuantity || 1));
            if (!available || available <= 0) continue;
            const dec = Math.min(available, remaining);
            const newTotal = available - dec;
            rec.totalItems = newTotal;
            await rec.save();
            remaining -= dec;
          }
        }
      } catch (dedErr) {
        console.warn('Failed to decrement AddStock on sale for item:', item?.medicineName || item?.name, dedErr?.message);
      }
    }

    // Get start of today for daily sales aggregation
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Update daily sales
    await DailySale.findOneAndUpdate(
      { date: today },
      {
        $inc: { totalAmount: savedSale.totalAmount, numberOfSales: 1 },
        $push: { sales: savedSale._id },
      },
      { upsert: true, new: true }
    );

    // Get month in YYYY-MM format for monthly sales aggregation
    const month = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2);

    // Update monthly sales
    await MonthlySale.findOneAndUpdate(
      { month: month },
      {
        $inc: { totalAmount: savedSale.totalAmount, numberOfSales: 1 },
        $push: { sales: savedSale._id },
      },
      { upsert: true, new: true }
    );

    // If credit sale, add credit history to customer
    if (savedSale.paymentMethod === 'credit' && savedSale.customerId) {
      try {
        await Customer.findByIdAndUpdate(savedSale.customerId, {
          $push: {
            creditHistory: {
              medicines: savedSale.items.map(it => ({ medicineId: it.medicineId, quantity: it.quantity, price: it.price })),
              amount: savedSale.totalAmount,
              date: savedSale.date,
              paid: false
            }
          }
        });
        // --- UPDATE CUSTOMER TOTALS & LOYALTY ---
        const points = Math.floor(savedSale.totalAmount / 100); // 1 point per 100 PKR
        await Customer.findByIdAndUpdate(savedSale.customerId, {
          $inc: { totalPurchases: savedSale.totalAmount, loyaltyPoints: points }
        }).catch(err => console.error('Failed to update customer totals', err));
        // --- END CUSTOMER TOTALS & LOYALTY UPDATE ---
      } catch (err) {
        console.error('Failed to add credit history:', err);
      }
    }

    res.status(201).json(savedSale);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get dashboard summary
router.get('/summary', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    // Aggregate cash / credit totals for today
    const [cashTodayAgg] = await Sale.aggregate([
      { $match: { date: { $gte: today, $lt: tomorrow }, paymentMethod: 'cash' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const [creditTodayAgg] = await Sale.aggregate([
      { $match: { date: { $gte: today, $lt: tomorrow }, paymentMethod: 'credit' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    // Aggregate cash / credit totals for current month
    const [cashMonthAgg] = await Sale.aggregate([
      { $match: { date: { $gte: monthStart, $lt: nextMonthStart }, paymentMethod: 'cash' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const [creditMonthAgg] = await Sale.aggregate([
      { $match: { date: { $gte: monthStart, $lt: nextMonthStart }, paymentMethod: 'credit' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    // Existing overall daily / monthly summaries
    const todaySale = await DailySale.findOne({ date: today });
    const monthKey = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2);
    const monthSale = await MonthlySale.findOne({ month: monthKey });

    res.json({
      today: todaySale || { totalAmount: 0, numberOfSales: 0 },
      month: monthSale || { totalAmount: 0, numberOfSales: 0 },
      cashToday: cashTodayAgg ? cashTodayAgg.total : 0,
      creditToday: creditTodayAgg ? creditTodayAgg.total : 0,
      cashMonth: cashMonthAgg ? cashMonthAgg.total : 0,
      creditMonth: creditMonthAgg ? creditMonthAgg.total : 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Get all daily sales
router.get('/daily', async (req, res) => {
  try {
    const dailySales = await DailySale.find().sort({ date: -1 });
    res.json(dailySales);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all monthly sales
router.get('/monthly', async (req, res) => {
  try {
    const monthlySales = await MonthlySale.find().sort({ month: -1 });
    res.json(monthlySales);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get recent sales (latest 5)
router.get('/recent', async (req, res) => {
  try {
    const sales = await Sale.find()
      .sort({ date: -1 })
      .limit(5)
      .populate('items.medicineId', 'name')
      .lean();

    const formatted = sales.map(s => ({
      id: s._id,
      medicine: s.items.map(it => it.medicineName || it.medicineId?.name || 'Unknown').join(', '),
      customer: s.customerName || s.customerId || 'Walk-in',
      amount: s.totalAmount,
      date: new Date(s.date).toLocaleDateString(),
      time: new Date(s.date).toLocaleTimeString()
    }));

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
