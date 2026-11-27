import Holiday from '../models/Holiday.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';

export const listHolidays = catchAsync(async (req, res) => {
  const { year } = req.query;
  const filter = year ? { date: { $regex: `^${year}` } } : {};
  const items = await Holiday.find(filter).sort({ date: 1 });
  res.json({ success: true, items });
});

export const createHoliday = catchAsync(async (req, res) => {
  const holiday = await Holiday.create(req.body);
  await audit(req, 'holiday.create', 'Holiday', holiday._id);
  res.status(201).json({ success: true, holiday });
});

export const updateHoliday = catchAsync(async (req, res) => {
  const holiday = await Holiday.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!holiday) throw new ApiError(404, 'Holiday not found');
  await audit(req, 'holiday.update', 'Holiday', holiday._id);
  res.json({ success: true, holiday });
});

export const deleteHoliday = catchAsync(async (req, res) => {
  const holiday = await Holiday.findByIdAndDelete(req.params.id);
  if (!holiday) throw new ApiError(404, 'Holiday not found');
  await audit(req, 'holiday.delete', 'Holiday', holiday._id);
  res.json({ success: true, message: 'Holiday deleted' });
});
