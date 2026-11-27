import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const employeeSchema = z.object({
  employeeCode: z.string().min(2).max(20),
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(20).optional().default(''),
  designation: z.string().max(100).optional().default(''),
  department: z.string().min(1, 'Department is required'),
  shift: z.string().min(1, 'Shift is required'),
  joinDate: z.string().optional(),
});

export const employeeUpdateSchema = employeeSchema.partial();

export const faceRegisterSchema = z.object({
  embeddings: z.array(z.array(z.number()).length(128)).min(1).max(10),
});

export const departmentSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional().default(''),
});

export const shiftSchema = z.object({
  name: z.string().min(2).max(100),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM 24h format'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM 24h format'),
});

export const leaveApplySchema = z.object({
  type: z.enum(['casual', 'sick', 'earned', 'unpaid']),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(5).max(1000),
});

export const leaveStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  adminNote: z.string().max(500).optional().default(''),
});

export const holidaySchema = z.object({
  name: z.string().min(2).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recurring: z.boolean().optional().default(false),
});

export const settingsSchema = z.object({
  lateGraceMinutes: z.number().int().min(0).max(240),
  earlyCheckoutGraceMinutes: z.number().int().min(0).max(240),
  halfDayMinWorkHours: z.number().min(0).max(12),
  overtimeThresholdMinutes: z.number().int().min(0).max(480),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  autoMarkAbsent: z.boolean(),
  absentMarkTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  faceMatchThreshold: z.number().min(0.2).max(0.9),
  maxEmbeddingsPerEmployee: z.number().int().min(1).max(10),
});

export const manualAttendanceSchema = z.object({
  employee: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkIn: z.string().datetime({ offset: true }).optional().nullable(),
  checkOut: z.string().datetime({ offset: true }).optional().nullable(),
  note: z.string().min(2).max(500),
});

export const correctionSchema = z.object({
  checkIn: z.string().datetime({ offset: true }).optional().nullable(),
  checkOut: z.string().datetime({ offset: true }).optional().nullable(),
  note: z.string().min(2).max(500),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6).max(100),
});
