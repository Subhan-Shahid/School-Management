const express = require('express');
const router = express.Router();
const User = require('../models/User');

// Create a new user
router.post('/', async (req, res) => {
  try {
    let { username, password, role } = req.body;
    if (username) username = username.toLowerCase().trim();
    if (role) role = role.toLowerCase().trim();
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }
    const existing = await User.findOne({ username });
    if (existing) {
      return res.status(409).json({ message: 'Username already exists.' });
    }
    // Enforce allowed roles: only 'admin' or 'cashier'
    if (role !== 'admin') role = 'cashier';
    // Enforce allowed roles: only 'admin' or 'cashier'
    role = role === 'admin' ? 'admin' : 'cashier';
    const user = new User({ username, password, role });
    await user.save();
    const { password: _, ...userData } = user.toObject();
    res.status(201).json(userData);
  } catch (err) {
    console.error('Create user error:', err);
    let msg = err.message;
    if (err.code === 11000) msg = 'Username already exists.';
    if (err.name === 'ValidationError') {
      msg = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: msg });
  }
});

// Get all users (excluding passwords)
router.get('/', async (_req, res) => {
  try {
    const users = await User.find({}, '-password');
    res.json(users);
  } catch (err) {
    console.error('Create user error:', err);
    let msg = err.message;
    if (err.code === 11000) msg = 'Username already exists.';
    if (err.name === 'ValidationError') {
      msg = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: msg });
  }
});

// Get a user by ID (excluding password)
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json(user);
  } catch (err) {
    console.error('Create user error:', err);
    let msg = err.message;
    if (err.code === 11000) msg = 'Username already exists.';
    if (err.name === 'ValidationError') {
      msg = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: msg });
  }
});

// Update a user by ID
router.put('/:id', async (req, res) => {
  try {
    let { username, password, role } = req.body;
    if (username) username = username.toLowerCase().trim();
    if (role) role = role.toLowerCase().trim();
    const update = {};
    if (username) update.username = username;
    if (role) update.role = (role === 'admin' ? 'admin' : 'cashier');
    if (password) update.password = password;
    let user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    Object.assign(user, update);
    await user.save();
    const { password: _, ...userData } = user.toObject();
    res.json(userData);
  } catch (err) {
    console.error('Create user error:', err);
    let msg = err.message;
    if (err.code === 11000) msg = 'Username already exists.';
    if (err.name === 'ValidationError') {
      msg = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: msg });
  }
});

// Delete a user by ID
router.delete('/:id', async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ message: 'User deleted.' });
  } catch (err) {
    console.error('Create user error:', err);
    let msg = err.message;
    if (err.code === 11000) msg = 'Username already exists.';
    if (err.name === 'ValidationError') {
      msg = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: msg });
  }
});

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }
    const { password: _, ...userData } = user.toObject();
    res.json(userData);
  } catch (err) {
    console.error('Create user error:', err);
    let msg = err.message;
    if (err.code === 11000) msg = 'Username already exists.';
    if (err.name === 'ValidationError') {
      msg = Object.values(err.errors).map(e => e.message).join(', ');
      return res.status(400).json({ message: msg });
    }
    res.status(500).json({ message: msg });
  }
});

module.exports = router; 