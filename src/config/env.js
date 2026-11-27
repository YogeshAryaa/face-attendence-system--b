import dotenv from 'dotenv';
import { resolve } from 'node:path';

// Prefer server/.env, with the repository-root .env as a development fallback.
dotenv.config({ path: resolve(process.cwd(), '.env') });
if (!process.env.MONGODB_URI) {
  dotenv.config({ path: resolve(process.cwd(), '..', '.env'), override: false });
}
