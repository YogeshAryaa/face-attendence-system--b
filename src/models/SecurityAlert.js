import mongoose from 'mongoose';

const securityAlertSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['spoofing_attempt', 'multiple_faces', 'unauthorized_face', 'system_tamper'],
      default: 'spoofing_attempt',
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'high',
    },
    source: { type: String, default: 'Attendance Kiosk' },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    employeeName: { type: String, default: '' },
    employeeCode: { type: String, default: '' },
    isRead: { type: Boolean, default: false },
    ipAddress: { type: String, default: '' },
    meta: { type: Object, default: {} },
  },
  { timestamps: true }
);

securityAlertSchema.index({ createdAt: -1 });
securityAlertSchema.index({ isRead: 1 });

export default mongoose.model('SecurityAlert', securityAlertSchema);
