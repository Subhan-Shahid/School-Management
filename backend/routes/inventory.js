const express = require('express');
const router = express.Router();
const Inventory = require('../models/Inventory');
const AddStock = require('../models/AddStock');

// Search inventory items
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || typeof q !== 'string') {
      return res.status(400).json({ error: 'q query param required' });
    }
    const regex = new RegExp(q, 'i');
    const items = await Inventory.find({ name: regex, deleted: { $ne: true } });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all inventory items
router.get('/', async (req, res) => {
  try {
    const items = await Inventory.find({ deleted: { $ne: true } });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get count of out of stock items
router.get('/out-of-stock', async (req, res) => {
  try {
    const count = await Inventory.countDocuments({ stock: 0, deleted: { $ne: true } });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add new inventory item
router.post('/', async (req, res) => {
  try {
    const newItem = new Inventory(req.body);
    const savedItem = await newItem.save();
    res.status(201).json(savedItem);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Patch stock quantity for an item
router.patch('/:id/stock', async (req, res) => {
  try {
    const { id } = req.params;
    const { change } = req.body;
    if (typeof change !== 'number') {
      return res.status(400).json({ error: 'change must be a number' });
    }
    const updated = await Inventory.findByIdAndUpdate(id, { $inc: { stock: change } }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Item not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update inventory item
router.put('/:id', async (req, res) => {
  try {
    // Only allow updating specific fields: name and expiryDate
    const { name, expiryDate } = req.body || {};
    const update = {};
    if (typeof name === 'string') update.name = name;
    if (expiryDate) {
      const d = new Date(expiryDate);
      if (!isNaN(d.getTime())) update.expiryDate = d;
      else return res.status(400).json({ error: 'Invalid expiryDate' });
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }
    let updatedItem = await Inventory.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    );
    if (updatedItem) return res.json(updatedItem);

    // If not found in Inventory, try treating :id as an AddStock ID
    const add = await AddStock.findById(req.params.id);
    if (add) {
      const oldName = add.itemName;
      if (update.name) add.itemName = update.name;
      if (update.expiryDate) add.expiryDate = update.expiryDate;
      await add.save();

      // Propagate to Inventory using the previous name as the key
      updatedItem = await Inventory.findOneAndUpdate(
        { name: oldName },
        { $set: update },
        { new: true }
      );
      return res.json(updatedItem || add);
    }

    // Nothing updated
    return res.status(404).json({ error: 'Item not found' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete inventory item
router.delete('/:id', async (req, res) => {
  try {
    const updated = await Inventory.findByIdAndUpdate(
      req.params.id,
      { $set: { deleted: true, updatedAt: new Date() } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Item not found' });
    res.json({ message: 'Item deleted (soft)', item: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
