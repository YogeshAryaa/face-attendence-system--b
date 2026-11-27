import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import Leave from '../models/Leave.js';
import Holiday from '../models/Holiday.js';
import Setting from '../models/Setting.js';
import ApiError from '../utils/ApiError.js';
import { toDateStr, minutesOfDay, timeToMinutes } from '../utils/time.js';

export const getSettings = async () =>
  (await Setting.findOne({ key: 'global' })) ||
  (await Setting.create({ key: 'global' }));

// ---------- CHECK-IN ----------
export const checkIn = async ({ employee, req, method = 'face' }) => {
  const date = toDateStr();
  const existing = await Attendance.findOne({ employee: employee._id, date });
  if (existing?.checkIn) {
    throw new ApiError(409, `Already checked in at ${existing.checkIn.toLocaleTimeString()}`);
  }

  const s = await getSettings();
  const shift = employee.shift; // must be populated
  const now = new Date();
  const nowMin = minutesOfDay(now);
  const startMin = timeToMinutes(shift.startTime);
  const grace = s.lateGraceMinutes;

  // Late = after shift start + grace. Check-ins in the 2h window before the
  // shift start are treated as on-time (covers early birds / night shifts).
  let lateMinutes = 0;
  if (nowMin > startMin + grace) lateMinutes = nowMin - (startMin + grace);
  if (nowMin < startMin - 120) lateMinutes = 0;

  const payload = {
    employee: employee._id,
    date,
    checkIn: now,
    status: lateMinutes > 0 ? 'late' : 'present',
    lateMinutes,
    method,
    ipAddress: req.ip || '',
  };

  if (existing) {
    existing.set(payload);
    await existing.save();
    return existing;
  }
  return Attendance.create(payload);
};

// ---------- CHECK-OUT ----------
export const checkOut = async ({ employee, req, method = 'face' }) => {
  const date = toDateStr();
  const att = await Attendance.findOne({ employee: employee._id, date });
  if (!att?.checkIn) throw new ApiError(400, 'No check-in found for today');
  if (att.checkOut) {
    throw new ApiError(409, `Already checked out at ${att.checkOut.toLocaleTimeString()}`);
  }

  const s = await getSettings();
  const shift = employee.shift;
  const now = new Date();
  const nowMin = minutesOfDay(now);
  const endMin = timeToMinutes(shift.endTime);
  const startMin = timeToMinutes(shift.startTime);

  att.checkOut = now;
  att.workMinutes = Math.max(0, Math.round((now - att.checkIn) / 60000));

  // Early checkout (day shifts only — overnight shifts are simplified)
  let early = 0;
  if (endMin > startMin) {
    early = Math.max(0, endMin - s.earlyCheckoutGraceMinutes - nowMin);
  }
  att.earlyCheckoutMinutes = early;
  att.overtimeMinutes = Math.max(0, nowMin - (endMin + s.overtimeThresholdMinutes));

  // Half-day rule: less than configured hours worked → half day
  if (att.workMinutes < s.halfDayMinWorkHours * 60) att.status = 'half_day';

  await att.save();
  return att;
};

// ---------- ABSENT / LEAVE / HOLIDAY / WEEKEND MARKING ----------
export const markNonAttendance = async (dateStr = toDateStr()) => {
  const s = await getSettings();
  const day = new Date(`${dateStr}T12:00:00`).getDay();

  const holidays = await Holiday.find({
    $or: [{ date: dateStr }, { recurring: true, date: { $regex: `-${dateStr.slice(5)}$` } }],
  });
  const isHoliday = holidays.length > 0;

  const leaves = await Leave.find({
    status: 'approved',
    from: { $lte: dateStr },
    to: { $gte: dateStr },
  });

  const employees = await Employee.find({ isActive: true }).select('_id shift');
  const shiftIds = [...new Set(employees.map((e) => String(e.shift)))];
  const Shift = (await import('../models/Shift.js')).default;
  await Shift.find({ _id: { $in: shiftIds } });

  let marked = 0;
  for (const emp of employees) {
    const exists = await Attendance.findOne({ employee: emp._id, date: dateStr });
    if (exists) continue;

    const onLeave = leaves.some((l) => String(l.employee) === String(emp._id));
    if (onLeave) {
      await Attendance.create({ employee: emp._id, date: dateStr, status: 'on_leave' });
    } else if (isHoliday) {
      await Attendance.create({ employee: emp._id, date: dateStr, status: 'holiday' });
    } else if (!s.workingDays.includes(day)) {
      await Attendance.create({ employee: emp._id, date: dateStr, status: 'weekend' });
    } else {
      await Attendance.create({ employee: emp._id, date: dateStr, status: 'absent' });
    }
    marked++;
  }
  return { date: dateStr, marked, holidays: holidays.map((h) => h.name) };
};

// ---------- MANUAL ENTRY (admin) ----------
export const manualUpsert = async ({ employeeId, date, checkIn, checkOut, user, note, req }) => {
  const emp = await Employee.findById(employeeId).populate('shift');
  if (!emp) throw new ApiError(404, 'Employee not found');

  let att = await Attendance.findOne({ employee: employeeId, date });
  const changes = {};
  if (checkIn) changes.checkIn = checkIn;
  if (checkOut) changes.checkOut = checkOut;

  if (att) {
    if (checkIn) att.checkIn = new Date(checkIn);
    if (checkOut) att.checkOut = new Date(checkOut);
    att.method = 'manual';
    if (att.checkIn && att.checkOut) {
      att.workMinutes = Math.max(0, Math.round((att.checkOut - att.checkIn) / 60000));
      if (att.status === 'absent') att.status = 'present';
    }
  } else {
    att = await Attendance.create({
      employee: employeeId,
      date,
      checkIn: checkIn ? new Date(checkIn) : undefined,
      checkOut: checkOut ? new Date(checkOut) : undefined,
      method: 'manual',
      status: checkIn ? 'present' : 'absent',
    });
    if (att.checkIn && att.checkOut) {
      att.workMinutes = Math.max(0, Math.round((att.checkOut - att.checkIn) / 60000));
    }
  }

  att.corrections.push({ by: user._id, byName: user.name, note, changes });
  await att.save();
  return att;
};
