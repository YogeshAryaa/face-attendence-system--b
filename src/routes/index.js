import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadPhoto } from '../middleware/upload.js';
import * as auth from '../controllers/authController.js';
import * as emp from '../controllers/employeeController.js';
import * as att from '../controllers/attendanceController.js';
import * as dept from '../controllers/departmentController.js';
import * as shift from '../controllers/shiftController.js';
import * as leave from '../controllers/leaveController.js';
import * as holiday from '../controllers/holidayController.js';
import * as settings from '../controllers/settingsController.js';
import * as dash from '../controllers/dashboardController.js';
import * as report from '../controllers/reportController.js';
import * as security from '../controllers/securityController.js';
import * as S from '../utils/schemas.js';

const router = Router();

// ---------- PUBLIC ----------
router.post('/auth/login', validate(S.loginSchema), auth.login);

// ---------- AUTHENTICATED ----------
router.use(protect);
router.get('/auth/me', auth.me);
router.post('/auth/change-password', validate(S.changePasswordSchema), auth.changePassword);

// ---------- EMPLOYEE SELF-SERVICE ----------
router.get('/attendance/me', att.myAttendance);
router.post('/leaves', validate(S.leaveApplySchema), leave.applyLeave);
router.get('/leaves/me', leave.myLeaves);
router.delete('/leaves/:id', leave.deleteLeave);

// ---------- ADMIN ----------
router.use('/employees', authorize('admin'));
router.get('/employees', emp.listEmployees);
router.get('/employees/:id', emp.getEmployee);
router.post('/employees', uploadPhoto, validate(S.employeeSchema), emp.createEmployee);
router.put('/employees/:id', uploadPhoto, validate(S.employeeUpdateSchema), emp.updateEmployee);
router.delete('/employees/:id', emp.deleteEmployee);
router.post('/employees/:id/face', validate(S.faceRegisterSchema), emp.registerFace);
router.delete('/employees/:id/face', emp.removeFace);

router.use('/departments', authorize('admin'));
router.get('/departments', dept.listDepartments);
router.post('/departments', validate(S.departmentSchema), dept.createDepartment);
router.put('/departments/:id', validate(S.departmentSchema.partial()), dept.updateDepartment);
router.delete('/departments/:id', dept.deleteDepartment);

router.use('/shifts', authorize('admin'));
router.get('/shifts', shift.listShifts);
router.post('/shifts', validate(S.shiftSchema), shift.createShift);
router.put('/shifts/:id', validate(S.shiftSchema.partial()), shift.updateShift);
router.delete('/shifts/:id', shift.deleteShift);

router.use('/attendance-admin', authorize('admin'));
router.get('/attendance-admin', att.listAttendance);
router.post('/attendance-admin/manual', validate(S.manualAttendanceSchema), att.manualAttendance);
router.put('/attendance-admin/:id/correct', validate(S.correctionSchema), att.correctAttendance);
router.post('/attendance-admin/mark-absent', att.triggerMarkAbsent);

router.use('/attendance-kiosk', authorize('admin'));
router.post('/attendance-kiosk/checkin', att.kioskCheckIn);
router.post('/attendance-kiosk/checkout', att.kioskCheckOut);

router.use('/leaves-admin', authorize('admin'));
router.get('/leaves-admin', leave.listLeaves);
router.put('/leaves-admin/:id/status', validate(S.leaveStatusSchema), leave.updateLeaveStatus);

router.use('/holidays', authorize('admin'));
router.get('/holidays', holiday.listHolidays);
router.post('/holidays', validate(S.holidaySchema), holiday.createHoliday);
router.put('/holidays/:id', validate(S.holidaySchema.partial()), holiday.updateHoliday);
router.delete('/holidays/:id', holiday.deleteHoliday);

router.use('/dashboard', authorize('admin'));
router.get('/dashboard/summary', dash.dashboardSummary);

router.use('/reports', authorize('admin'));
router.get('/reports/attendance.csv', report.attendanceCSV);
router.get('/reports/attendance.pdf', report.attendancePDF);

router.use('/settings', authorize('admin'));
router.get('/settings', settings.getSettings);
router.put('/settings', validate(S.settingsSchema), settings.updateSettings);
router.get('/settings/audit-logs', settings.listAuditLogs);

router.use('/security', authorize('admin'));
router.post('/security/alert', security.createAlert);
router.get('/security/alerts', security.listAlerts);
router.put('/security/alerts/:id/read', security.markAlertRead);
router.put('/security/alerts/read-all', security.markAllAlertsRead);

export default router;
