import Shift from '../models/Shift.js';
import Employee from '../models/Employee.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';

export const listShifts = catchAsync(async (req, res) => {
  const { all } = req.query;
  const filter = all === 'true' ? {} : { isActive: true };
  const items = await Shift.find(filter).sort({ startTime: 1 });
  const withCounts = await Promise.all(items.map(async (s) => ({
    ...s.toObject(),
    employeeCount: await Employee.countDocuments({ shift: s._id, isActive: true }),
  })));
  res.json({ success: true, items: withCounts });
});

export const createShift = catchAsync(async (req, res) => {
  const shift = await Shift.create(req.body);
  await audit(req, 'shift.create', 'Shift', shift._id);
  res.status(201).json({ success: true, shift });
});

export const updateShift = catchAsync(async (req, res) => {
  const shift = await Shift.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!shift) throw new ApiError(404, 'Shift not found');
  await audit(req, 'shift.update', 'Shift', shift._id);
  res.json({ success: true, shift });
});

export const deleteShift = catchAsync(async (req, res) => {
  const count = await Employee.countDocuments({ shift: req.params.id, isActive: true });
  if (count > 0) throw new ApiError(400, `Shift has ${count} active employees`);
  const shift = await Shift.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!shift) throw new ApiError(404, 'Shift not found');
  await audit(req, 'shift.deactivate', 'Shift', shift._id);
  res.json({ success: true, message: 'Shift deactivated' });
});
