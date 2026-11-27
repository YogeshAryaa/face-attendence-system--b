import Setting from '../models/Setting.js';
import AuditLog from '../models/AuditLog.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';

export const getSettings = catchAsync(async (req, res) => {
  const s = (await Setting.findOne({ key: 'global' })) ||
    (await Setting.create({ key: 'global' }));
  res.json({ success: true, settings: s });
});

export const updateSettings = catchAsync(async (req, res) => {
  const s = (await Setting.findOne({ key: 'global' })) ||
    (await Setting.create({ key: 'global' }));
  Object.assign(s, req.body);
  await s.save();
  await audit(req, 'settings.update', 'Setting', s._id, req.body);
  res.json({ success: true, settings: s });
});

export const listAuditLogs = catchAsync(async (req, res) => {
  const { page = 1, limit = 25, action } = req.query;
  const filter = action ? { action: new RegExp(action, 'i') } : {};
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ success: true, items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});
