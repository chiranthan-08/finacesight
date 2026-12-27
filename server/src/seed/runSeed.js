import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabaseIfEmpty } from './seedData.js';

try {
  await connectDB();
  await seedDatabaseIfEmpty();
  await disconnectDB();
  process.exit(0);
} catch (err) {
  console.error('[SEED ERROR]', err);
  process.exit(1);
}
