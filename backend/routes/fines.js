const express = require('express');
const mongoose = require('mongoose');
const FeePayment = require('../models/FeePayment');
const Student = require('../models/Student');

const router = express.Router();

// Create a fine (debit)
router.post('/', async (req, res) => {
  try {
    const { studentId, amount, remarks, date } = req.body;
    if (!studentId || !amount) return res.status(400).json({ message: 'studentId and amount are required' });

    // ensure student exists
    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const payment = new FeePayment({
      student: new mongoose.Types.ObjectId(studentId),
      amount: Number(amount),
      type: 'fine',
      direction: 'debit',
      remarks: remarks || 'Fine',
      date: date ? new Date(date) : new Date(),
    });

    await payment.save();

    // Update student's balance if present (increase due)
    if (typeof student.balance === 'number') {
      student.balance += Number(amount);
      await student.save();
    }

    res.json({ payment });
  } catch (err) {
    console.error('Create fine error:', err);
    res.status(500).json({ message: 'Failed to create fine' });
  }
});

// List fines with optional date filter and student filter
router.get('/', async (req, res) => {
  try {
    const { from, to, studentId } = req.query;
    const query = { type: 'fine' };

    if (studentId) query.student = studentId;

    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) {
        // include entire day for 'to'
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        query.date.$lte = toDate;
      }
    }

    const items = await FeePayment.find(query)
      .populate('student', 'name className rollNumber')
      .sort({ date: -1, createdAt: -1 });

    res.json(items);
  } catch (err) {
    console.error('List fines error:', err);
    res.status(500).json({ message: 'Failed to list fines' });
  }
});

// Summary of total fine amount in date range
router.get('/summary', async (req, res) => {
  try {
    const { from, to } = req.query;
    const match = { type: 'fine' };
    if (from || to) {
      match.date = {};
      if (from) match.date.$gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        match.date.$lte = toDate;
      }
    }

    const result = await FeePayment.aggregate([
      { $match: match },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);

    const total = result[0]?.total || 0;
    const count = result[0]?.count || 0;
    res.json({ total, count });
  } catch (err) {
    console.error('Summary fines error:', err);
    res.status(500).json({ message: 'Failed to get summary' });
  }
});

module.exports = router;
