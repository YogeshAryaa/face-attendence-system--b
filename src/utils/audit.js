import AuditLog from '../models/AuditLog.js';

export const audit = async (req, action, entity, entityId, meta = {}) => {
  try {
    await AuditLog.create({
      user: req.user?._id,
      userName: req.user?.name || 'system',
      action,
      entity,
      entityId: String(entityId ?? ''),
      meta,
      ipAddress: req.ip || '',
    });
  } catch (err) {
    console.error('[audit] failed:', err.message);
  }
};
