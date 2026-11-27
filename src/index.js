import './config/env.js';
import app from './app.js';
import connectDB from './config/db.js';
import { startCronJobs } from './jobs/attendanceCron.js';

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectDB();
    startCronJobs();
    app.listen(PORT, () => console.log(`[server] running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('[server] failed to start:', err.message);
    process.exit(1);
  }
};

start();
