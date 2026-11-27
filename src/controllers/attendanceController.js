import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';
import { checkIn, checkOut, manualUpsert, markNonAttendance } from '../services/attendanceService.js';
import { identifyEmployee } from '../services/faceService.js';

// ---------- EMPLOYEE: PERSONAL VIEW ----------
export const myAttendance = catchAsync(async (req, res) => {
  const emp = await Employee.findOne({ user: req.user._id });
  if (!emp) throw new ApiError(404, 'Employee profile not found');
  const { from, to, page = 1, limit = 31 } = req.query;
  const filter = { employee: emp._id };
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(Number(limit)),
    Attendance.countDocuments(filter),
  ]);
  res.json({ success: true, items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

// ---------- ADMIN ----------
export const kioskCheckIn = catchAsync(async (req, res) => {
  const { employee, confidence } = await identifyEmployee(req.body.embedding);
  const attendance = await checkIn({ employee, req });
  await audit(req, 'attendance.kioskCheckin', 'Attendance', attendance._id, {
    employee: employee.name,
    confidence,
  });
  res.json({
    success: true,
    attendance,
    employee: { id: employee._id, name: employee.name, code: employee.employeeCode },
    confidence,
  });
});

export const kioskCheckOut = catchAsync(async (req, res) => {
  const { employee, confidence } = await identifyEmployee(req.body.embedding);
  const attendance = await checkOut({ employee, req });
  await audit(req, 'attendance.kioskCheckout', 'Attendance', attendance._id, {
    employee: employee.name,
    confidence,
  });
  res.json({
    success: true,
    attendance,
    employee: { id: employee._id, name: employee.name, code: employee.employeeCode },
    confidence,
  });
});

export const listAttendance = catchAsync(async (req, res) => {
  const { from, to, employee, department, status, page = 1, limit = 15 } = req.query;
  const filter = {};
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }
  if (status) filter.status = status;
  if (employee) filter.employee = employee;
  if (department) {
    const emps = await Employee.find({ department }).select('_id');
    filter.employee = { $in: emps.map((e) => e._id) };
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .populate({ path: 'employee', select: 'name employeeCode photoUrl department shift', populate: [{ path: 'department', select: 'name' }, { path: 'shift', select: 'name startTime endTime' }] })
      .sort({ date: -1, checkIn: -1 }).skip(skip).limit(Number(limit)),
    Attendance.countDocuments(filter),
  ]);
  res.json({ success: true, items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

export const manualAttendance = catchAsync(async (req, res) => {
  const { employee, date, checkIn: ci, checkOut: co, note } = req.body;
  const att = await manualUpsert({
    employeeId: employee, date, checkIn: ci, checkOut: co, user: req.user, note, req,
  });
  await audit(req, 'attendance.manual', 'Attendance', att._id, { employee, date, note });
  res.json({ success: true, attendance: att });
});

export const correctAttendance = catchAsync(async (req, res) => {
  const att = await Attendance.findById(req.params.id);
  if (!att) throw new ApiError(404, 'Attendance record not found');
  const { checkIn: ci, checkOut: co, note } = req.body;

  const changes = {};
  if (ci !== undefined) { changes.checkIn = ci; att.checkIn = ci ? new Date(ci) : undefined; }
  if (co !== undefined) { changes.checkOut = co; att.checkOut = co ? new Date(co) : undefined; }
  if (att.checkIn && att.checkOut) {
    att.workMinutes = Math.max(0, Math.round((att.checkOut - att.checkIn) / 60000));
  }
  att.corrections.push({ by: req.user._id, byName: req.user.name, note, changes });
  await att.save();
  await audit(req, 'attendance.correct', 'Attendance', att._id, { note, changes });
  res.json({ success: true, attendance: att });
});

export const triggerMarkAbsent = catchAsync(async (req, res) => {
  const { date } = req.query;
  const result = await markNonAttendance(date);
  await audit(req, 'attendance.markAbsent', 'Attendance', result.date, result);
  res.json({ success: true, ...result });
});
