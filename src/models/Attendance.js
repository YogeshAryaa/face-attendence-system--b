import mongoose from 'mongoose';

const correctionSchema = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    note: String,
    changes: { type: Object, default: {} },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (local)
    checkIn: { type: Date },
    checkOut: { type: Date },
    status: {
      type: String,
      enum: ['present', 'late', 'half_day', 'absent', 'on_leave', 'holiday', 'weekend'],
      default: 'present',
    },
    lateMinutes: { type: Number, default: 0 },
    earlyCheckoutMinutes: { type: Number, default: 0 },
    workMinutes: { type: Number, default: 0 },
    overtimeMinutes: { type: Number, default: 0 },
    method: { type: String, enum: ['face', 'manual'], default: 'face' },
    ipAddress: { type: String, default: '' },
    corrections: [correctionSchema],
  },
  { timestamps: true }
);

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1, status: 1 });

export default mongoose.model('Attendance', attendanceSchema);
