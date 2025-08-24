const express = require('express');
const Payroll = require('../models/Payroll');
const Staff = require('../models/Staff');
const Settings = require('../models/Settings');

const router = express.Router();

// Helper: create slip number SLP-YYYYMM-####
async function generateSlipNo(month) {
  const yyyymm = month.replace('-', '');
  const prefix = `SLP-${yyyymm}-`;
  const latest = await Payroll.find({ month }).sort({ createdAt: -1 }).limit(1);
  let seq = 1;
  if (latest && latest.length) {
    const last = latest[0].slipNo || '';
    const m = last.match(/(\d{4})$/);
    if (m) seq = parseInt(m[1], 10) + 1;
  }
  return prefix + String(seq).padStart(4, '0');
}

// GET /api/payroll?staffId=&month=
// Returns list of payments for staff/month and a summary
router.get('/', async (req, res) => {
  try {
    const { staffId, month } = req.query;
    const match = {};
    if (staffId) match.staffId = staffId;
    if (month) match.month = month;

    const rows = await Payroll.find(match).sort({ paidAt: -1 });
    const totalPaid = rows.reduce((s, r) => s + (r.paidAmount || 0), 0);
    const summary = { count: rows.length, totalPaid };
    res.json({ rows, summary });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// GET /api/payroll/:id -> single slip
router.get('/:id', async (req, res) => {
  try {
    const slip = await Payroll.findById(req.params.id);
    if (!slip) return res.status(404).json({ message: 'Not found' });
    res.json(slip);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// POST /api/payroll -> create a payment (supports partial payments)
/*
  Expected body:
  {
    staffId, month: 'YYYY-MM',
    basicSalary, totalDeductions, totalBonus, netSalary,
    paidAmount, paymentMethod: 'Cash'|'Bank Transfer'|'JazzCash'|'EasyPaisa',
    remarks,
    lineItems: [{ type, label, quantity, rate, amount }]
  }
*/
router.post('/', async (req, res) => {
  try {
    const {
      staffId, month,
      basicSalary = 0, totalDeductions = 0, totalBonus = 0, netSalary = 0,
      paidAmount, paymentMethod, remarks = '', lineItems = []
    } = req.body;

    if (!staffId || !month) return res.status(400).json({ message: 'staffId and month are required' });
    if (!paidAmount || !paymentMethod) return res.status(400).json({ message: 'paidAmount and paymentMethod are required' });

    const staff = await Staff.findById(staffId);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });

    // company info from Settings (latest doc)
    const settings = await Settings.findOne().sort({ updatedAt: -1 });
    const company = settings ? {
      name: settings.companyName,
      address: settings.companyAddress,
      phone: settings.companyPhone,
      logo: settings.logo,
    } : {};

    const slipNo = await generateSlipNo(month);

    const doc = await Payroll.create({
      staffId,
      month,
      basicSalary,
      totalDeductions,
      totalBonus,
      netSalary,
      paidAmount,
      paymentMethod,
      paidAt: new Date(),
      remarks,
      slipNo,
      lineItems,
      staffName: staff.name,
      designation: staff.designation,
      company,
    });

    // Also return month-to-date paid total and remaining balance (if netSalary provided)
    const existing = await Payroll.find({ staffId, month });
    const totalPaid = existing.reduce((s, r) => s + (r.paidAmount || 0), 0);
    const balance = Math.max(0, (netSalary || 0) - totalPaid);

    res.status(201).json({ ok: true, slip: doc, totals: { totalPaid, balance } });
  } catch (err) {
    console.error('create payroll error:', err.message);
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
