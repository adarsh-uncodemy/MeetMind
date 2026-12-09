import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

import config from './config/index.js';
import { connectDB, disconnectDB } from './config/db.js';
import { ensureUploadDir } from './services/meetingService.js';
import authRoutes from './routes/auth.js';
import meetingRoutes from './routes/meetings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Security & parsing
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
  })
);
app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Health
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    demoMode: config.demoMode,
    env: config.env,
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/meetings', meetingRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

async function start() {
  try {
    await connectDB();
    await ensureUploadDir();
    app.listen(config.port, () => {
      console.log(`\n🚀 MeetMind API running on http://localhost:${config.port}`);
      console.log(`   Demo mode: ${config.demoMode}`);
      console.log(`   Health:    http://localhost:${config.port}/api/health\n`);
    });
  } catch (err) {
    console.error('\n❌ Failed to start server:\n' + err.message + '\n');
    process.exit(1);
  }
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    await disconnectDB().catch(() => {});
    process.exit(0);
  });
}

start();
