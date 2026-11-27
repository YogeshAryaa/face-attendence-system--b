import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import catchAsync from '../utils/catchAsync.js';
import { minutesToHM, toDateStr } from '../utils/time.js';
import PDFDocument from 'pdfkit';

const buildRows = async ({ from, to, department, employee }) => {
  const filter = {};
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }
  if (employee) filter.employee = employee;
  if (department) {
    const emps = await Employee.find({ department }).select('_id');
    filter.employee = { $in: emps.map((e) => e._id) };
  }
  const items = await Attendance.find(filter)
    .populate('employee', 'name employeeCode')
    .sort({ date: -1 })
    .limit(20000);
  return items.map((a) => ({
    Date: a.date,
    Employee: a.employee?.name || '—',
    Code: a.employee?.employeeCode || '—',
    Status: a.status,
    CheckIn: a.checkIn ? new Date(a.checkIn).toLocaleTimeString() : '',
    CheckOut: a.checkOut ? new Date(a.checkOut).toLocaleTimeString() : '',
    LateMin: a.lateMinutes,
    EarlyCheckoutMin: a.earlyCheckoutMinutes,
    WorkHours: minutesToHM(a.workMinutes),
    OvertimeMin: a.overtimeMinutes,
    Method: a.method,
  }));
};

const toCSV = (rows) => {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
};

export const attendanceCSV = catchAsync(async (req, res) => {
  const rows = await buildRows(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="attendance-${toDateStr()}.csv"`);
  res.send('﻿' + toCSV(rows)); // BOM so Excel opens UTF-8 correctly
});

export const attendancePDF = catchAsync(async (req, res) => {
  const rows = await buildRows(req.query);
  const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="attendance-${toDateStr()}.pdf"`);
  doc.pipe(res);

  doc.fontSize(16).text('Attendance Report', { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}   |   Records: ${rows.length}`, { align: 'center' });
  doc.moveDown();

  const headers = ['Date', 'Employee', 'Code', 'Status', 'In', 'Out', 'Late', 'Early', 'Work', 'OT'];
  const widths = [70, 130, 55, 60, 65, 65, 45, 50, 60, 40];
  let y = doc.y;

  const drawHeader = () => {
    let x = 36;
    doc.fontSize(8).fillColor('#333');
    headers.forEach((h, i) => { doc.text(h, x, y, { width: widths[i] }); x += widths[i]; });
    y += 14;
    doc.moveTo(36, y).lineTo(36 + widths.reduce((a, b) => a + b, 0), y).strokeColor('#999').stroke();
    y += 4;
  };

  drawHeader();
  rows.forEach((r, idx) => {
    if (y > 540) { doc.addPage(); y = 40; drawHeader(); }
    if (idx % 2 === 0) doc.rect(36, y - 2, widths.reduce((a, b) => a + b, 0), 14).fillAndStroke('#f3f4f6', '#f3f4f6');
    const vals = [r.Date, r.Employee, r.Code, r.Status, r.CheckIn, r.CheckOut,
      String(r.LateMin), String(r.EarlyCheckoutMin), r.WorkHours, String(r.OvertimeMin)];
    let x = 36;
    doc.fillColor('#111');
    vals.forEach((v, i) => { doc.fontSize(7.5).text(String(v ?? ''), x, y, { width: widths[i] }); x += widths[i]; });
    y += 14;
  });

  doc.end();
});
