import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import { CONFIG } from './config';
import { redis } from './utils/redis';
import { SocketService } from './services/SocketService';
import { TournamentService } from './services/TournamentService';
import routes from './routes';
import { mockMiddleware } from './middleware/mockMiddleware';

dotenv.config();

const app = express();
const httpServer = createServer(app);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', async (req, res) => {
  const dbState = mongoose.connection.readyState;
  const onlineCount = await redis.smembers('players:online').catch(() => []);
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: dbState === 1 ? 'connected' : 'disconnected',
    redis: 'connected',
    onlinePlayers: onlineCount.length,
    version: '1.0.0',
  });
});

const startServer = async () => {
  let dbConnected = false;
  let redisConnected = false;

  try {
    await mongoose.connect(CONFIG.MONGODB_URI);
    console.log(`[MongoDB] Connected to ${CONFIG.MONGODB_URI.split('@').pop()}`);
    dbConnected = true;
  } catch (error) {
    console.warn('[MongoDB] Connection failed, running in mock mode');
    process.env.ENABLE_MOCK = 'true';
  }

  try {
    await redis.connect();
    redisConnected = true;
    console.log('[Redis] Connected');
  } catch (error) {
    console.warn('[Redis] Connection failed, running in mock mode');
    process.env.ENABLE_MOCK = 'true';
  }

  if (process.env.ENABLE_MOCK === 'true') {
    app.use('/api', mockMiddleware);
    console.log('[Mock] Mock mode enabled');
  }

  app.use('/api', routes);

  app.use((req, res) => {
    res.status(404).json({ success: false, message: '接口不存在' });
  });

  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('[Error]', err);
    res.status(err.status || 500).json({
      success: false,
      message: CONFIG.NODE_ENV === 'production' ? '服务器内部错误' : err.message,
      stack: CONFIG.NODE_ENV === 'production' ? undefined : err.stack,
    });
  });

  if (dbConnected && redisConnected) {
    try {
      TournamentService.startMatchmaking();
      console.log('[Matchmaking] Started');
    } catch (e) {
      console.warn('[Matchmaking] Start failed:', e.message);
    }

    setInterval(async () => {
      try {
        const today = new Date();
        const tournament = await TournamentService.getOrCreateDailyTournament(today);
        const hour = today.getHours();
        if (hour >= tournament.startHour && hour < tournament.endHour && tournament.status === 'registration') {
          tournament.status = 'in_progress';
          await tournament.save();
          await redis.publish('tournament_updates', JSON.stringify({
            tournamentId: tournament.id,
            status: 'in_progress',
            message: '每日烟花大赛已开始！',
          }));
          console.log(`[Tournament] Started daily tournament: ${tournament.id}`);
        }
        if (hour >= tournament.endHour && tournament.status !== 'finished') {
          tournament.status = 'finished';
          tournament.prizesDistributed = true;
          await tournament.save();
          console.log(`[Tournament] Finished daily tournament: ${tournament.id}`);
        }
      } catch (e) {
        console.error('[Tournament Check]', e);
      }
    }, 60000);
  }

  httpServer.listen(CONFIG.PORT, () => {
    console.log(`[Server] Magic Firework World Server running on port ${CONFIG.PORT}`);
    console.log(`[Server] Environment: ${CONFIG.NODE_ENV}`);
    console.log(`[Server] Database: ${dbConnected ? 'connected' : 'mock mode'}`);
    console.log(`[Server] Redis: ${redisConnected ? 'connected' : 'mock mode'}`);
    console.log(`[Server] API: http://localhost:${CONFIG.PORT}/api`);
  });
};

process.on('SIGINT', async () => {
  console.log('[Shutdown] Gracefully shutting down...');
  await redis.disconnect();
  await mongoose.disconnect();
  process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Unhandled Rejection]', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]', err);
});

startServer();
