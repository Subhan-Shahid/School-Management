const mongoose = require('mongoose');

// Embedded attendance record for a single day
const attendanceSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    status: {
      type: String,
      enum: ['present', 'absent', 'leave', 'half-day'],
      default: 'present',
    },
    checkIn: { type: String }, // HH:mm
    checkOut: { type: String },
    note: { type: String },
  },
  { _id: false }
);

const staffSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    designation: { type: String },
    address: { type: String },
    profileImage: { type: String }, // base64 or URL
    qualification: { type: String },
    cnicImage: { type: String }, // base64 or URL
    degreeImages: [{ type: String }],
    phone: { type: String },
    email: { type: String },
    salary: { type: Number },
    joinDate: { type: Date },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    attendance: [attendanceSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Staff', staffSchema);
