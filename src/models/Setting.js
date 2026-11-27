import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    // attendance rules
    lateGraceMinutes: { type: Number, default: 10 },
    earlyCheckoutGraceMinutes: { type: Number, default: 10 },
    halfDayMinWorkHours: { type: Number, default: 4 },
    overtimeThresholdMinutes: { type: Number, default: 30 },
    workingDays: { type: [Number], default: [1, 2, 3, 4, 5] }, // 0=Sun ... 6=Sat
    autoMarkAbsent: { type: Boolean, default: true },
    absentMarkTime: { type: String, default: '23:55', match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    // security
    faceMatchThreshold: { type: Number, default: 0.5 }, // euclidean distance, lower = stricter
    maxEmbeddingsPerEmployee: { type: Number, default: 5 },
  },
  { timestamps: true }
);

export default mongoose.model('Setting', settingSchema);
