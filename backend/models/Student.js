const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    className: { type: String, required: true, trim: true },
    section: { type: String, trim: true },
    rollNumber: { type: String, trim: true },
    dateOfBirth: { type: Date },
    guardianName: { type: String, trim: true },
    guardianPhone: { type: String, trim: true },
    address: { type: String },

    admissionFee: { type: Number, default: 0 },
    monthlyFee: { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 }, // e.g. 10 for 10%

    admissionDate: { type: Date, default: Date.now },

    // Automatically maintained outstanding balance (admission + monthly - payments - discounts)
    balance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Student', studentSchema);
