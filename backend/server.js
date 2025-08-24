const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const User = require('./models/User');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
// Allow Electron renderer (file://) and any origin
app.use(cors({ origin: '*'}));
app.use(express.json({ limit: '50mb' }));
// Audit logger (must run after auth if any)
app.use(require('./middleware/auditLogger'));

// MongoDB Connection & Server start
const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/pharmacy';

(async () => {
  try {
    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      family: 4, // Force IPv4 to avoid ECONNREFUSED on IPv6 (::1)
    });
    console.log('Connected to MongoDB');
    // Ensure default admin user exists
    const username = process.env.ADMIN_USERNAME || 'admin1';
    const password = process.env.ADMIN_PASSWORD || 'admin1122';
    const role = 'admin';
    const existing = await User.findOne({ username });
    if (!existing) {
      const user = new User({ username, password, role });
      await user.save();
      console.log('Default admin user created:', username);
    } else {
      console.log('Admin user already exists:', username);
    }

    // Placeholder route
    app.get('/', (req, res) => {
      res.json({ message: 'Pharmacy backend API is running.' });
    });

    // API Routes
    app.use('/api/inventory', require('./routes/inventory'));
    app.use('/api/sales', require('./routes/sales'));
    app.use('/api/expenses', require('./routes/expenses'));
    app.use('/api/students', require('./routes/studentRoutes'));
    app.use('/api/suppliers', require('./routes/supplierRoutes'));
    app.use('/api/staff', require('./routes/staffRoutes'));
    app.use('/api/customers', require('./routes/customerRoutes'));
    app.use('/api/medicines', require('./routes/medicineRoutes'));
    app.use('/api/purchases', require('./routes/purchases'));
    app.use('/api/inventory', require('./routes/inventory'));
    app.use('/api/add-stock', require('./routes/addStock'));
    // Prescription management
    
    
    

    // Returns
    app.use('/api/returns', require('./routes/returns'));
    app.use('/api/supplier-returns', require('./routes/supplierReturns'));
    // Analytics
    app.use('/api/analytics', require('./routes/analytics'));
    // Credit overview
    app.use('/api/credit', require('./routes/credit'));
    // Fines (fee penalties)
    app.use('/api/fines', require('./routes/fines'));
    // General fees (monthly, paper fund, notes)
    app.use('/api/fees', require('./routes/fees'));
    // Daily Diary (summary reporting)
    app.use('/api/daily-diary', require('./routes/dailyDiary'));
    // Global staff settings
    app.use('/api/staff-settings', require('./routes/staffSettings'));
    app.use('/api/staff', require('./routes/staffRoutes'));
    app.use('/api/users', require('./routes/userRoutes'));
    // Backup & Restore
    app.use('/api/backup', require('./routes/backup'));
    // Audit Logs
    app.use('/api/audit-logs', require('./routes/auditLogs'));
    // Global application settings
    app.use('/api/settings', require('./routes/settings'));
    // Payroll payments and slips
    app.use('/api/payroll', require('./routes/payroll'));

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
})();

