import mongoose from 'mongoose';
import config from './index.js';

let memoryServer = null;

/**
 * Connect to MongoDB.
 *  - MONGODB_URI set  -> use it (local MongoDB or Atlas), data persists.
 *  - MONGODB_URI empty -> start an in-memory MongoDB (demo; data is lost on restart).
 */
export async function connectDB() {
  let uri = config.mongodbUri;

  if (!uri) {
    console.log('[DB] No MONGODB_URI set — starting in-memory MongoDB (data resets on restart)...');
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri();
      console.log('[DB] In-memory MongoDB ready');
    } catch (err) {
      throw new Error(
        'Could not start the in-memory MongoDB (it downloads a mongod binary on first run, ' +
          'so it needs internet access once).\n' +
          '  Fix: either allow the download, or install MongoDB locally / use Atlas and set ' +
          'MONGODB_URI in backend/.env, e.g. MONGODB_URI=mongodb://127.0.0.1:27017/meetmind\n' +
          `  Original error: ${err.message}`
      );
    }
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  } catch (err) {
    throw new Error(
      `Could not connect to MongoDB at ${config.mongodbUri ? 'MONGODB_URI' : 'the in-memory server'}: ${err.message}`
    );
  }
  console.log(`[DB] Connected (${config.mongodbUri ? 'external MongoDB' : 'in-memory / demo'})`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export default { connectDB, disconnectDB };
