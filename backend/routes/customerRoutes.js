const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');

// GET /api/customers/search?rollNumber=123 | /search?cnic=123 | /search?studentName=Ali
router.get('/search', async (req, res) => {
  try {
    const { rollNumber, cnic, studentName } = req.query;
    if (!rollNumber && !cnic && !studentName) {
      return res.status(400).json({ error: 'rollNumber, cnic or studentName required' });
    }

    const filter = {};
    if (rollNumber) filter.rollNumber = rollNumber.trim();
    if (cnic) filter.cnic = cnic.trim();
    if (studentName) filter.studentName = { $regex: new RegExp(studentName.trim(), 'i') };

    const customer = await Customer.findOne(filter).lean();
    if (!customer) return res.status(404).json({ error: 'Student not found' });
    res.json(customer);
  } catch (err) {
    console.error('Error searching student', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/customers - get all customers
router.get('/', async (req, res) => {
  try {
    const customers = await Customer.find().sort({ createdAt: -1 });
    res.json(customers);
  } catch (err) {
    console.error('Error fetching customers', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/customers - add new customer
router.post('/', async (req, res) => {
  try {
    const data = { ...req.body };
    delete data._id;
    delete data.id;
    const customer = new Customer(data);
    await customer.save();
    res.status(201).json(customer);
  } catch (err) {
    console.error('Error creating customer', err);
    res.status(400).json({ message: 'Invalid data' });
  }
});

// PUT /api/customers/:id - update customer
router.put('/:id', async (req, res) => {
  try {
    const updateData = { ...req.body };
    delete updateData._id;
    delete updateData.id;
    const updated = await Customer.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!updated) return res.status(404).json({ message: 'Customer not found' });
    res.json(updated);
  } catch (err) {
    console.error('Error updating customer', err);
    res.status(400).json({ message: 'Invalid data' });
  }
});

// DELETE /api/customers/:id - delete customer
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Customer.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Customer not found' });
    res.json({ message: 'Customer deleted' });
  } catch (err) {
    console.error('Error deleting customer', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
