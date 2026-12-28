import express from 'express';
import corsMiddleware from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import http from 'http';

import { setupWebSocket } from './config/websocket';
import { checkDatabaseHealth } from './config/db';
import { initializeDatabase } from './config/initDb';
import { runSeed } from './scripts/seed';

import userRoutes from './routes/userRoutes';
import postRoutes from './routes/postRoutes';
import itineraryRoutes from './routes/itineraryRoutes';
import nftRoutes from './routes/nftRoutes';
import systemRoutes from './routes/systemRoutes';
import groupRoutes from './routes/groupRoutes';
import matchingRoutes from './routes/matchingRoutes';
import chatRoutes from './routes/chatRoutes';
import aiRoutes from './routes/aiRoutes';
import bookmarkRoutes from './routes/bookmarkRoutes';
import reviewRoutes from './routes/reviewRoutes';
import achievementRoutes from './routes/achievementRoutes';
import pointRoutes from './routes/pointRoutes';

// Load environment variables
dotenv.config();

const app = express();
// Behind Fly's proxy: use the client IP from X-Forwarded-For (needed for per-IP rate limits).
app.set('trust proxy', 1);
const server = http.createServer(app);
const port = process.env.SERVER_PORT || 8080;

// Initialize WebSocket
setupWebSocket(server);

// Middleware
app.use(
  corsMiddleware({
    origin: process.env.CORS_ALLOWED_ORIGINS || '*',
  })
);
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve Uploaded Files
const uploadDir = process.env.FILE_UPLOAD_PATH || 'uploads/';
app.use('/uploads', express.static(uploadDir));

// API Routes
app.use('/api/auth', userRoutes);
app.use('/api/users', userRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/matching', matchingRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/itineraries', itineraryRoutes);
app.use('/api/nft', nftRoutes);
app.use('/api/nfts', nftRoutes);
app.use('/api/system', systemRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/achievements', achievementRoutes);
app.use('/api/points', pointRoutes);
app.use('/api', reviewRoutes); // /locations/:id/reviews, /users/:id/reviews, /reviews/*

// Health Checks
app.get('/api/health/live', (_req, res) => {
  res.status(200).send('OK');
});

app.get('/api/health', async (_req, res) => {
  const database = await checkDatabaseHealth();
  res.status(200).json({
    status: 'UP',
    message: 'Node.js Backend is running',
    database,
  });
});

// Serve Frontend Static Files
const publicPath = path.join(__dirname, '../public');
app.use(express.static(publicPath));

// Unmatched API Routes
app.use('/api', (req, res, next) => {
  if (req.path === '/health/live' || req.path === '/health') return next();
  res.status(404).json({
    error: 'API route not found or not yet implemented in Node.js migration.',
  });
});

// SPA Fallback
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    res.sendFile(path.join(publicPath, 'index.html'));
  } else {
    next();
  }
});

// Non-blocking startup bootstrap: initialize schema & idempotent initial seed
const bootstrapDatabase = async () => {
  const ready = await initializeDatabase();
  if (ready && process.env.AUTO_SEED !== 'false') {
    try {
      await runSeed({ closePool: false });
      console.log('[DB] Idempotent initial seed check completed.');
    } catch (err) {
      console.error('[DB] Initial seed warning:', err instanceof Error ? err.message : err);
    }
  }
};

// Start Server
server.listen(port, () => {
  console.log(`Node.js server listening on port ${port}`);
  void bootstrapDatabase();
});
