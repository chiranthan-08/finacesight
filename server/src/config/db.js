import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;
let dbMode = 'unconnected';
let supportsTransactions = false;

export const getDbInfo = () => ({
  mode: dbMode,
  supportsTransactions,
  readyState: mongoose.connection.readyState,
  host: mongoose.connection.host || null,
  name: mongoose.connection.name || null,
});

async function detectReplicaSetSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const status = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(status.setName || status.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();
  const useFallback = process.env.USE_IN_MEMORY_FALLBACK !== 'false';

  mongoose.set('strictQuery', true);

  if (uri) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
      });
      dbMode = uri.includes('mongodb+srv') ? 'atlas' : 'mongodb';
      await detectReplicaSetSupport();
      console.log(`[DB] Connected to MongoDB (${dbMode}) | transactions=${supportsTransactions}`);
      return;
    } catch (err) {
      console.error(`[DB] Failed to connect to MONGODB_URI: ${err.message}`);
      if (!useFallback) {
        throw err;
      }
      console.warn('[DB] Falling back to local persistent MongoDB engine (mongodb-memory-server)...');
    }
  }

  // Zero-config local MongoDB with persistent WiredTiger data directory
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const dataDir = path.resolve(__dirname, '../../.data/mongo');
  fs.mkdirSync(dataDir, { recursive: true });

  // Clean stale lock files if server stopped abruptly
  try {
    memoryServer = await MongoMemoryReplSet.create({
      replSet: {
        count: 1,
        storageEngine: 'wiredTiger',
        dbName: 'finova',
      },
      instanceOpts: [
        {
          dbPath: dataDir,
          storageEngine: 'wiredTiger',
        },
      ],
    });
  } catch (replErr) {
    console.warn(`[DB] Persistent ReplSet startup failed (${replErr.message}), retrying ephemeral ReplSet...`);
    const { MongoMemoryReplSet: EphemeralReplSet } = await import('mongodb-memory-server');
    memoryServer = await EphemeralReplSet.create({
      replSet: { count: 1, dbName: 'finova' },
    });
  }

  const memUri = memoryServer.getUri('finova');
  await mongoose.connect(memUri);
  dbMode = 'local-replset';
  await detectReplicaSetSupport();
  console.log(`[DB] Connected to local MongoDB ReplicaSet (${dataDir}) | transactions=${supportsTransactions}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

/**
 * Execute a financial callback inside a MongoDB ACID transaction when supported
 * (Atlas / Replica Set). Falls back cleanly to running without a session on
 * standalone mongod, where callers still rely on atomic conditional updates.
 */
export async function runWithTransaction(fn) {
  if (!supportsTransactions) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
