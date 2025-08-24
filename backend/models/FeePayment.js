const mongoose = require('mongoose');

const feePaymentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    amount: { type: Number, required: true },
    type: {
      type: String,
      enum: ['admission', 'monthly', 'paper_fund', 'notes', 'discount', 'other', 'charge', 'fine'],
      required: true,
    },
    // direction: 'debit' increases student's balance (a charge), 'credit' decreases balance (a payment/discount)
    direction: { type: String, enum: ['debit', 'credit'], required: true },
    month: { type: String }, // e.g. '2025-08' for monthly fees
    remarks: { type: String },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FeePayment', feePaymentSchema);
