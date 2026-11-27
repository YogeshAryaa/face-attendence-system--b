import Leave from '../models/Leave.js';
import Employee from '../models/Employee.js';
import Attendance from '../models/Attendance.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';

const dayDiff = (from, to) =>
  Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000) + 1;

export const applyLeave = catchAsync(async (req, res) => {
  const emp = await Employee.findOne({ user: req.user._id });
  if (!emp) throw new ApiError(404, 'Employee profile not found');
  const { type, from, to, reason } = req.body;
  if (to < from) throw new ApiError(400, 'End date must be after start date');
  const leave = await Leave.create({
    employee: emp._id, type, from, to, days: dayDiff(from, to), reason,
  });
  res.status(201).json({ success: true, leave });
});

export const myLeaves = catchAsync(async (req, res) => {
  const emp = await Employee.findOne({ user: req.user._id });
  const items = await Leave.find({ employee: emp._id }).sort({ createdAt: -1 });
  res.json({ success: true, items });
});

export const listLeaves = catchAsync(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { status } : {};
  const items = await Leave.find(filter)
    .populate('employee', 'name employeeCode')
    .sort({ createdAt: -1 });
  res.json({ success: true, items });
});

export const updateLeaveStatus = catchAsync(async (req, res) => {
  const { status, adminNote } = req.body;
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw new ApiError(404, 'Leave application not found');
  if (leave.status !== 'pending') throw new ApiError(400, 'Leave already reviewed');

  leave.status = status;
  leave.adminNote = adminNote;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  await leave.save();

  // reflect approved leave onto attendance records
  if (status === 'approved') {
    const dates = [];
    for (let d = new Date(`${leave.from}T00:00:00`); d <= new Date(`${leave.to}T00:00:00`); d.setDate(d.getDate() + 1)) {
      dates.push(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    }
    await Promise.all(dates.map(async (date) => {
      await Attendance.findOneAndUpdate(
        { employee: leave.employee, date },
        { $setOnInsert: { employee: leave.employee, date, status: 'on_leave' } },
        { upsert: true }
      );
    }));
  }

  await audit(req, `leave.${status}`, 'Leave', leave._id, { adminNote });
  res.json({ success: true, leave });
});

export const deleteLeave = catchAsync(async (req, res) => {
  const emp = await Employee.findOne({ user: req.user._id });
  const leave = await Leave.findOne({ _id: req.params.id, employee: emp._id });
  if (!leave) throw new ApiError(404, 'Leave not found');
  if (leave.status !== 'pending') throw new ApiError(400, 'Only pending leaves can be withdrawn');
  await leave.deleteOne();
  res.json({ success: true, message: 'Leave withdrawn' });
});
