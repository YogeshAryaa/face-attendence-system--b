import mongoose from 'mongoose';

const holidaySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    recurring: { type: Boolean, default: false }, // repeats every year
  },
  { timestamps: true }
);

holidaySchema.index({ date: 1 });

export default mongoose.model('Holiday', holidaySchema);
