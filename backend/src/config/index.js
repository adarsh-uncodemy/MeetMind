import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

const config = {
  env: process.env.APP_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  secretKey: process.env.APP_SECRET_KEY || 'dev-secret-change-me-in-production-32chars',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  mongodbUri: process.env.MONGODB_URI || '',
  demoMode: process.env.DEMO_MODE !== 'false', // default true for easy demo
  audioStoragePath: process.env.AUDIO_STORAGE_PATH || path.join(__dirname, '../../uploads'),
  maxAudioSizeMb: parseInt(process.env.MAX_AUDIO_SIZE_MB || '50', 10),
  speechProvider: process.env.SPEECH_PROVIDER || 'mock',
  speechApiKey: process.env.SPEECH_API_KEY || '',
  llmProvider: process.env.LLM_PROVIDER || 'mock',
  llmApiKey: process.env.LLM_API_KEY || '',
  emailProvider: process.env.EMAIL_PROVIDER || 'mock',
  logLevel: process.env.LOG_LEVEL || 'info',
  jwtExpiresIn: '7d',
};

export default config;
