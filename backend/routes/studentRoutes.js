const express = require('express');
const mongoose = require('mongoose');
const Student = require('../models/Student');
const FeePayment = require('../models/FeePayment');

const router = express.Router();

// Helpers
async function recalcBalance(studentId) {
  const student = await Student.findById(studentId);
  if (!student) return null;
  const txs = await FeePayment.find({ student: student._id }).lean();
  const net = txs.reduce((sum, t) => {
    return sum + (t.direction === 'debit' ? t.amount : -t.amount);
  }, 0);
  student.balance = Math.max(0, Math.round((net + Number.EPSILON) * 100) / 100);
  await student.save();
  return student.balance;
}

// GET /api/students
router.get('/', async (req, res) => {
  try {
    const list = await Student.find().sort({ createdAt: -1 }).lean();
    res.json(list);
  } catch (e) {
    console.error('GET /students failed', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/students
router.post('/', async (req, res) => {
  try {
    const data = { ...req.body };
    delete data._id;
    delete data.id;
    const created = await Student.create(data);

    // Optional: create initial admission charge if admissionFee > 0
    if (created.admissionFee && created.admissionFee > 0) {
      await FeePayment.create({
        student: created._id,
        amount: created.admissionFee,
        type: 'admission',
        direction: 'debit',
        remarks: 'Admission fee charge',
      });
      await recalcBalance(created._id);
    }

    res.status(201).json(created);
  } catch (e) {
    console.error('POST /students failed', e);
    res.status(400).json({ message: 'Invalid data' });
  }
});

// PUT /api/students/:id
router.put('/:id', async (req, res) => {
  try {
    const update = { ...req.body };
    delete update._id;
    delete update.id;
    const updated = await Student.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!updated) return res.status(404).json({ message: 'Student not found' });
    res.json(updated);
  } catch (e) {
    console.error('PUT /students/:id failed', e);
    res.status(400).json({ message: 'Invalid data' });
  }
});

// DELETE /api/students/:id
router.delete('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await FeePayment.deleteMany({ student: id });
    const deleted = await Student.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: 'Student not found' });
    res.json({ message: 'Student deleted' });
  } catch (e) {
    console.error('DELETE /students/:id failed', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/students/:id/payments
router.get('/:id/payments', async (req, res) => {
  try {
    const id = req.params.id;
    const payments = await FeePayment.find({ student: id }).sort({ date: -1 }).lean();
    res.json(payments);
  } catch (e) {
    console.error('GET /students/:id/payments failed', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/students/:id/payments
// Body: { amount, type: 'monthly'|'admission'|'discount'|'other'|'charge', direction: 'credit'|'debit', month?, remarks? }
router.post('/:id/payments', async (req, res) => {
  try {
    const id = req.params.id;
    const student = await Student.findById(id);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const { amount, type, direction, month, remarks } = req.body;
    if (!amount || !type || !direction) {
      return res.status(400).json({ message: 'amount, type and direction are required' });
    }

    const payment = await FeePayment.create({
      student: id,
      amount: Number(amount),
      type,
      direction,
      month,
      remarks,
    });
    const balance = await recalcBalance(id);
    res.status(201).json({ payment, balance });
  } catch (e) {
    console.error('POST /students/:id/payments failed', e);
    res.status(400).json({ message: 'Invalid data' });
  }
});

// GET /api/students/due?month=YYYY-MM
router.get('/due/list', async (req, res) => {
  try {
    const { month } = req.query;
    if (!month) return res.status(400).json({ message: 'month query (YYYY-MM) is required' });

    // Find students who have not a NET credit payment covering monthlyFee for the month
    const students = await Student.find().lean();
    const due = [];
    for (const s of students) {
      const txs = await FeePayment.find({ student: s._id, month }).lean();
      const paidForMonth = txs.reduce((sum, t) => sum + (t.direction === 'credit' ? t.amount : 0), 0);
      const chargeForMonth = s.monthlyFee; // simple model: one monthly charge expected
      if (chargeForMonth > paidForMonth) {
        due.push({
          studentId: s._id,
          name: s.name,
          className: s.className,
          rollNumber: s.rollNumber,
          month,
          dueAmount: Math.max(0, Math.round(((chargeForMonth - paidForMonth) + Number.EPSILON) * 100) / 100),
        });
      }
    }
    res.json(due);
  } catch (e) {
    console.error('GET /students/due/list failed', e);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
