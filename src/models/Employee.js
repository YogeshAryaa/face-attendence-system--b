import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    employeeCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    designation: { type: String, default: '' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift', required: true },
    photoUrl: { type: String, default: '' },
    photoPublicId: { type: String, default: '' },
    // 128-d face embeddings (numeric vectors ONLY — raw biometric images are never stored)
    faceEmbeddings: { type: [[Number]], default: [], select: false },
    faceRegistered: { type: Boolean, default: false },
    joinDate: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

employeeSchema.index({ name: 'text', employeeCode: 'text', email: 'text' });

export default mongoose.model('Employee', employeeSchema);
