const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['late', 'leave', 'earlyOut', 'bonus', 'other'], required: true },
    label: { type: String },
    quantity: { type: Number, default: 0 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, default: 0 }, // positive for bonus, negative for deduction
  },
  { _id: false }
);

const payrollSchema = new mongoose.Schema(
  {
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true },
    month: { type: String, required: true }, // YYYY-MM
    basicSalary: { type: Number, default: 0 },
    totalDeductions: { type: Number, default: 0 },
    totalBonus: { type: Number, default: 0 },
    netSalary: { type: Number, default: 0 },

    // payment
    paidAmount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa'], required: true },
    paidAt: { type: Date, default: Date.now },
    remarks: { type: String },

    // display
    slipNo: { type: String, required: true, unique: true },
    lineItems: [lineItemSchema],

    // snapshot fields for convenience
    staffName: { type: String },
    designation: { type: String },
    company: {
      name: String,
      address: String,
      phone: String,
      logo: String, // base64/url
    },
  },
  { timestamps: true }
);

payrollSchema.index({ staffId: 1, month: 1, paidAt: -1 });

module.exports = mongoose.model('Payroll', payrollSchema);
