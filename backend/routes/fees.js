const express = require('express');
const router = express.Router();
const FeePayment = require('../models/FeePayment');

// Create a fee/payment entry for a student
// Body: { studentId, amount, remarks?, date?, type: 'monthly'|'paper_fund'|'notes' }
router.post('/', async (req, res) => {
  try {
    const { studentId, amount, remarks, date, type } = req.body;
    if (!studentId || !amount || !type) {
      return res.status(400).json({ error: 'studentId, amount and type are required' });
    }
    if (!['monthly', 'paper_fund', 'notes'].includes(type)) {
      return res.status(400).json({ error: 'Invalid type' });
    }

    const doc = await FeePayment.create({
      student: studentId,
      amount: Number(amount),
      type,
      direction: 'credit',
      remarks: remarks || '',
      date: date ? new Date(date) : new Date(),
    });
    res.json(doc);
  } catch (err) {
    console.error('Create fee error:', err);
    res.status(500).json({ error: 'Failed to create entry' });
  }
});

// List entries by type and date range
router.get('/', async (req, res) => {
  try {
    const { type, from, to, studentId } = req.query;
    if (!type || !['monthly', 'paper_fund', 'notes'].includes(type)) {
      return res.status(400).json({ error: 'Valid type is required' });
    }
    const query = { type };
    if (studentId) query.student = studentId;
    if (from || to) {
      const start = from ? new Date(from) : new Date('1970-01-01');
      const end = to ? new Date(to) : new Date();
      start.setHours(0,0,0,0);
      end.setHours(23,59,59,999);
      query.date = { $gte: start, $lte: end };
    }
    const items = await FeePayment.find(query).populate('student').sort({ date: -1, createdAt: -1 });
    const total = items.reduce((sum, x) => sum + (x.amount || 0), 0);
    const count = items.length;
    const studentCount = new Set(items.map(x => (x.student?._id || x.student)?.toString())).size;
    res.json({ items, total, count, studentCount });
  } catch (err) {
    console.error('List fee error:', err);
    res.status(500).json({ error: 'Failed to list entries' });
  }
});

module.exports = router;
