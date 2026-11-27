import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import Department from '../models/Department.js';
import Setting from '../models/Setting.js';
import catchAsync from '../utils/catchAsync.js';
import { toDateStr } from '../utils/time.js';

export const dashboardSummary = catchAsync(async (req, res) => {
  const { from, to } = req.query;
  const dateFrom = from || toDateStr();
  const dateTo = to || dateFrom;
  const dateFilter = { $gte: dateFrom, $lte: dateTo };

  const [totals, daily, departmentAgg, checkedInNow, employeesTotal, recent, settings] =
    await Promise.all([
      Attendance.aggregate([
        { $match: { date: dateFilter } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Attendance.aggregate([
        { $match: { date: dateFilter } },
        {
          $group: {
            _id: { date: '$date', status: '$status' },
            count: { $sum: 1 },
            work: { $sum: '$workMinutes' },
          },
        },
        { $sort: { '_id.date': 1 } },
      ]),
      Attendance.aggregate([
        { $match: { date: dateFilter } },
        {
          $lookup: { from: 'employees', localField: 'employee', foreignField: '_id', as: 'emp' },
        },
        { $unwind: '$emp' },
        {
          $group: {
            _id: '$emp.department',
            present: {
              $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] },
            },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          },
        },
      ]),
      Attendance.countDocuments({ date: dateFrom, checkIn: { $ne: null }, checkOut: null }),
      Employee.countDocuments({ isActive: true }),
      Attendance.find({ date: dateFrom })
        .populate('employee', 'name employeeCode photoUrl')
        .sort({ checkIn: -1 }).limit(10),
      Setting.findOne({ key: 'global' }),
    ]);

  const statusMap = Object.fromEntries(totals.map((t) => [t._id, t.count]));
  const present = (statusMap.present || 0) + (statusMap.late || 0);
  const total = totals.reduce((a, t) => a + t.count, 0);

  // Recharts-friendly series
  const dailyMap = {};
  for (const d of daily) {
    const key = d._id.date;
    dailyMap[key] = dailyMap[key] || { date: key, present: 0, late: 0, absent: 0, workMinutes: 0 };
    if (d._id.status === 'present' || d._id.status === 'late') {
      dailyMap[key].present += d.count;
      if (d._id.status === 'late') dailyMap[key].late += d.count;
    } else if (d._id.status === 'absent') {
      dailyMap[key].absent += d.count;
    }
    dailyMap[key].workMinutes += d.work;
  }
  const dailySeries = Object.values(dailyMap);

  const departments = await Department.find({ isActive: true });
  const deptMap = Object.fromEntries(departments.map((d) => [String(d._id), d.name]));
  const departmentSeries = departmentAgg.map((d) => ({
    name: deptMap[String(d._id)] || 'Unknown',
    present: d.present,
    absent: d.absent,
    late: d.late,
  }));

  res.json({
    success: true,
    range: { from: dateFrom, to: dateTo },
    stats: {
      present,
      absent: statusMap.absent || 0,
      late: statusMap.late || 0,
      halfDay: statusMap.half_day || 0,
      onLeave: statusMap.on_leave || 0,
      holiday: statusMap.holiday || 0,
      weekend: statusMap.weekend || 0,
      checkedInNow,
      totalEmployees: employeesTotal,
      attendanceRate: total ? Math.round((present / total) * 100) : 0,
      avgWorkMinutes: dailySeries.length
        ? Math.round(dailySeries.reduce((a, d) => a + d.workMinutes, 0) / Math.max(1, dailySeries.reduce((a, d) => a + d.present, 1)))
        : 0,
    },
    dailySeries,
    departmentSeries,
    recent,
    settings: settings || {},
  });
});
