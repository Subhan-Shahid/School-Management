const express = require('express');
const router = express.Router();
const Expense = require('../models/Expense');

// Get all expenses
router.get('/', async (req, res) => {
  try {
    const expenses = await Expense.find().sort({ date: -1 }).lean();
    const mapped = expenses.map(e => ({ id: e._id, ...e, _id: undefined }));
    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add new expense
router.post('/', async (req, res) => {
  try {
    const payload = {
      ...req.body,
      description: req.body.notes || req.body.description || '',
      date: req.body.date ? new Date(req.body.date) : new Date(),
      amount: Number(req.body.amount) || 0,
    };
    const newExpense = new Expense(payload);
    const savedExpense = await newExpense.save();
    res.status(201).json({ id: savedExpense._id, ...savedExpense.toObject(), _id: undefined });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update expense
router.put('/:id', async (req, res) => {
  try {
    const updatePayload = {
      ...req.body,
      description: req.body.notes || req.body.description || '',
      date: req.body.date ? new Date(req.body.date) : new Date(),
      amount: Number(req.body.amount) || 0,
    };
    const updated = await Expense.findByIdAndUpdate(req.params.id, updatePayload, { new: true });
    if (!updated) return res.status(404).json({ message: 'Expense not found' });
    res.json({ id: updated._id, ...updated.toObject(), _id: undefined });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete expense
router.delete('/:id', async (req, res) => {
  try {
    await Expense.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
