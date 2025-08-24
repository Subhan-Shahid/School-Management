const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const FeePayment = require('../models/FeePayment');
const Sale = require('../models/Sale');
const Inventory = require('../models/Inventory');

function parseDateRange(query) {
  const { from, to } = query;
  const start = from ? new Date(from) : new Date();
  const end = to ? new Date(to) : new Date();
  // Normalize to full-day inclusive
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

router.get('/summary', async (req, res) => {
  try {
    const { start, end } = parseDateRange(req.query);

    const [monthlyAgg] = await FeePayment.aggregate([
      { $match: { type: 'monthly', direction: 'credit', date: { $gte: start, $lte: end } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, students: { $addToSet: '$student' } } },
      { $project: { _id: 0, totalAmount: 1, count: { $size: '$students' } } }
    ]);

    const [paperFundAgg] = await FeePayment.aggregate([
      { $match: { type: 'paper_fund', direction: 'credit', date: { $gte: start, $lte: end } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, students: { $addToSet: '$student' } } },
      { $project: { _id: 0, totalAmount: 1, count: { $size: '$students' } } }
    ]);

    const [finesAgg] = await FeePayment.aggregate([
      { $match: { type: 'fine', direction: 'debit', date: { $gte: start, $lte: end } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $project: { _id: 0, totalAmount: 1, count: 1 } }
    ]);

    // Notes: support BOTH sources
    // 1) Entries recorded via FeePayment type 'notes' (credit)
    const [notesFeeAgg] = await FeePayment.aggregate([
      { $match: { type: 'notes', direction: 'credit', date: { $gte: start, $lte: end } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, students: { $addToSet: '$student' } } },
      { $project: { _id: 0, totalAmount: 1, count: { $size: '$students' } } }
    ]);
    // 2) POS Sales where inventory category is 'notes'
    const [notesSaleAgg] = await Sale.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      { $lookup: { from: 'inventories', localField: 'items.medicineId', foreignField: '_id', as: 'inv' } },
      { $unwind: '$inv' },
      { $match: { 'inv.category': { $regex: /^notes$/i } } },
      { $group: {
          _id: null,
          totalAmount: { $sum: { $multiply: ['$items.quantity', '$items.price'] } },
          buyers: { $addToSet: { $ifNull: ['$customerId', '$customerName'] } }
        }
      },
      { $project: { _id: 0, totalAmount: 1, count: { $size: '$buyers' } } }
    ]);
    const notesAgg = {
      totalAmount: (notesFeeAgg?.totalAmount || 0) + (notesSaleAgg?.totalAmount || 0),
      count: (notesFeeAgg?.count || 0) + (notesSaleAgg?.count || 0)
    };

    res.json({
      range: { from: start, to: end },
      monthly: { count: monthlyAgg?.count || 0, totalAmount: monthlyAgg?.totalAmount || 0 },
      paperFund: { count: paperFundAgg?.count || 0, totalAmount: paperFundAgg?.totalAmount || 0 },
      notes: { count: notesAgg.count || 0, totalAmount: notesAgg.totalAmount || 0 },
      fines: { count: finesAgg?.count || 0, totalAmount: finesAgg?.totalAmount || 0 },
    });
  } catch (err) {
    console.error('Daily diary summary error:', err);
    res.status(500).json({ error: 'Failed to compute daily diary summary' });
  }
});

module.exports = router;
