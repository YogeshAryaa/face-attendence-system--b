import SecurityAlert from '../models/SecurityAlert.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';

export const createAlert = catchAsync(async (req, res) => {
  const {
    type = 'spoofing_attempt',
    title = 'Security Alert: Spoofing Attempt Detected',
    message,
    severity = 'high',
    source = 'Attendance Kiosk',
    employeeName = '',
    employeeCode = '',
    meta = {},
  } = req.body;

  if (!message) {
    return res.status(400).json({ success: false, message: 'Alert message is required' });
  }

  const alert = await SecurityAlert.create({
    type,
    title,
    message,
    severity,
    source,
    employeeName,
    employeeCode,
    ipAddress: req.ip || '',
    meta,
  });

  await audit(req, 'security.alert_raised', 'SecurityAlert', alert._id, {
    type,
    title,
    source,
    message,
  });

  res.status(201).json({ success: true, alert });
});

export const listAlerts = catchAsync(async (req, res) => {
  const { limit = 30 } = req.query;

  const [items, unreadCount] = await Promise.all([
    SecurityAlert.find().sort({ createdAt: -1 }).limit(Number(limit)),
    SecurityAlert.countDocuments({ isRead: false }),
  ]);

  res.json({
    success: true,
    items,
    unreadCount,
  });
});

export const markAlertRead = catchAsync(async (req, res) => {
  const { id } = req.params;
  const alert = await SecurityAlert.findByIdAndUpdate(id, { isRead: true }, { new: true });
  if (!alert) {
    return res.status(404).json({ success: false, message: 'Alert not found' });
  }
  res.json({ success: true, alert });
});

export const markAllAlertsRead = catchAsync(async (req, res) => {
  await SecurityAlert.updateMany({ isRead: false }, { isRead: true });
  res.json({ success: true, message: 'All security alerts marked as read' });
});
