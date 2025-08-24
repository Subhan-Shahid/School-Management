const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const Sale = require('../models/Sale');
const Customer = require('../models/Customer');

/**
 * GET /api/credit/customers
 * Returns list of customers who have at least one credit sale. Optional query params:
 *   - search: text search on customer name
 *   - className: exact match on customer class name (preferred)
 *   - company: legacy exact match on customer company name (backward compatible)
 */
router.get('/customers', async (req, res) => {
  try {
    const { search = '', className = '', company = '' } = req.query;

    // Build aggregation pipeline
    const pipeline = [
      {
        $match: {
          paymentMethod: 'credit',
          customerId: { $ne: null }
        }
      },

      {
        $group: {
          _id: { $cond: [ { $eq: [{ $type: '$customerId' }, 'objectId'] }, '$customerId', { $toObjectId: '$customerId' } ] },
          totalCreditSale: { $sum: '$totalAmount' },
          lastSaleDate: { $max: '$date' },
          salesCount: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'customers',
          localField: '_id',
          foreignField: '_id',
          as: 'customer'
        }
      },
      { $unwind: '$customer' }
    ];

    // Prefer className filter, fallback to legacy company filter
    if (className) {
      pipeline.push({ $match: { 'customer.className': className } });
    } else if (company) {
      pipeline.push({ $match: { 'customer.companyName': company } });
    }
    if (search) {
      const regex = new RegExp(search, 'i');
      // Match against studentName primarily; keep legacy name fallback
      pipeline.push({ $match: { $or: [ { 'customer.studentName': regex }, { 'customer.name': regex } ] } });
    }

    // Sort largest credit first
    pipeline.push({ $sort: { totalCreditSale: -1 } });

    const results = await Sale.aggregate(pipeline);

    const formatted = results.map(r => ({
      customerId: r._id.toString(),
      // Prefer studentName for display name; fallback to legacy name if present
      name: r.customer.studentName || r.customer.name || '',
      className: r.customer.className || '',
      // keep legacy field for old clients
      company: r.customer.companyName || '',
      totalCreditSale: r.totalCreditSale,
      salesCount: r.salesCount,
      lastSaleDate: r.lastSaleDate
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Failed to fetch credited customers', err);
    res.status(500).json({ message: 'Failed to fetch credited customers' });
  }
});

/**
 * GET /api/credit/customer/:id/sales
 * Returns list of all credit sales for a customer ID
 */
router.get('/customer/:id/sales', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid customer ID' });
    }

    const sales = await Sale.find({ customerId: id, paymentMethod: 'credit' })
      .sort({ date: -1 });

    res.json(sales);
  } catch (err) {
    console.error('Failed to fetch credit sales for customer', err);
    res.status(500).json({ message: 'Failed to fetch credit sales for customer' });
  }
});

module.exports = router;
