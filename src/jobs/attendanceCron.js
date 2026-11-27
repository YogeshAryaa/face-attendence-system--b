import cron from 'node-cron';
import { getSettings, markNonAttendance } from '../services/attendanceService.js';
import { toDateStr, minutesOfDay, timeToMinutes } from '../utils/time.js';

// Daily job: mark absent / on-leave / holiday / weekend for the current day
// once the configured absent-mark time has passed.
export const startCronJobs = () => {
  cron.schedule('*/5 * * * *', async () => {
    try {
      const s = await getSettings();
      if (!s.autoMarkAbsent) return;
      if (minutesOfDay() < timeToMinutes(s.absentMarkTime)) return;
      const today = toDateStr();
      const result = await markNonAttendance(today);
      if (result.marked) console.log(`[cron] non-attendance marked for ${today}:`, result);
    } catch (err) {
      console.error('[cron] error:', err.message);
    }
  });
  console.log('[cron] attendance jobs started');
};
