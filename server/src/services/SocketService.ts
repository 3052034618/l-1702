import { Server, Socket } from 'socket.io';
import { createServer } from 'http';
import jwt from 'jsonwebtoken';
import { CONFIG } from '../config';
import { UserModel } from '../models/User';
import { redis, CACHE_KEYS } from '../utils/redis';
import { TournamentService } from './TournamentService';
import { v4 as uuidv4 } from 'uuid';

export class SocketService {
  private io: Server;
  private static instance: SocketService;

  private constructor(httpServer: any) {
    this.io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST'],
      },
      pingTimeout: 60000,
      pingInterval: 25000,
    });
    this.setupMiddleware();
    this.setupEventHandlers();
    this.setupRedisListeners();
  }

  public static getInstance(httpServer?: any): SocketService {
    if (!SocketService.instance && httpServer) {
      SocketService.instance = new SocketService(httpServer);
    }
    return SocketService.instance;
  }

  public getIO(): Server {
    return this.io;
  }

  private setupMiddleware(): void {
    this.io.use(async (socket: Socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        if (!token) {
          next(new Error('未提供认证令牌'));
          return;
        }
        const decoded = jwt.verify(token as string, CONFIG.JWT_SECRET) as any;
        const user = await UserModel.findById(decoded.id);
        if (!user) {
          next(new Error('用户不存在'));
          return;
        }
        (socket as any).userId = user._id.toString();
        (socket as any).username = user.username;
        await redis.set(CACHE_KEYS.session(socket.id), user._id.toString(), 86400);
        await redis.sadd(CACHE_KEYS.onlinePlayers, user._id.toString());
        next();
      } catch (error: any) {
        next(new Error('认证失败: ' + error.message));
      }
    });
  }

  private setupEventHandlers(): void {
    this.io.on('connection', (socket: Socket) => {
      const userId = (socket as any).userId;
      const username = (socket as any).username;

      console.log(`[Socket] 用户连接: ${username} (${userId})`);

      socket.join(`user:${userId}`);

      socket.on('subscribe:match', (matchId: string) => {
        socket.join(`match:${matchId}`);
        console.log(`[Socket] ${username} 订阅比赛 ${matchId}`);
      });

      socket.on('joinMatch', (matchId: string) => {
        socket.join(`match:${matchId}`);
        console.log(`[Socket] ${username} 加入比赛房间 ${matchId}`);
      });

      socket.on('joinRoom', (room: string) => {
        socket.join(room);
      });

      socket.on('unsubscribe:match', (matchId: string) => {
        socket.leave(`match:${matchId}`);
      });

      socket.on('leaveRoom', (room: string) => {
        socket.leave(room);
      });

      socket.on('leaveMatch', (matchId: string) => {
        socket.leave(`match:${matchId}`);
      });

      socket.on('subscribe:tournament', (tournamentId: string) => {
        socket.join(`tournament:${tournamentId}`);
      });

      socket.on('unsubscribe:tournament', (tournamentId: string) => {
        socket.leave(`tournament:${tournamentId}`);
      });

      socket.on('subscribe:guild', (guildId: string) => {
        socket.join(`guild:${guildId}`);
      });

      socket.on('unsubscribe:guild', (guildId: string) => {
        socket.leave(`guild:${guildId}`);
      });

      socket.on('match:skill', async (data: { matchId: string; skill: string; targetOpponent?: boolean }) => {
        try {
          const result = await TournamentService.useSkill(
            data.matchId,
            userId,
            data.skill as any,
            data.targetOpponent
          );
          this.io.to(`match:${data.matchId}`).emit('match:skill:result', {
            userId,
            username,
            skill: data.skill,
            success: result.success,
            effects: result.effects,
            message: result.message,
            timestamp: Date.now(),
          });
        } catch (error: any) {
          socket.emit('error', { message: error.message });
        }
      });

      socket.on('chat:global', async (data: { message: string }) => {
        if (!data.message?.trim()) return;
        const message = {
          id: uuidv4(),
          userId,
          username,
          content: data.message.slice(0, 500),
          timestamp: Date.now(),
        };
        this.io.emit('chat:global:message', message);
      });

      socket.on('cheer', async (data: { matchId: string; playerId: string; amount?: number }) => {
        try {
          const match = await TournamentService.getMatch(data.matchId);
          if (match) {
            const amount = data.amount || 10;
            const isPlayer1 = match.player1.userId.toString() === data.playerId;
            if (isPlayer1) match.player1.cheers += amount;
            else match.player2.cheers += amount;
            await match.save();
            this.io.to(`match:${data.matchId}`).emit('match:cheer', {
              playerId: data.playerId,
              amount,
              total: isPlayer1 ? match.player1.cheers : match.player2.cheers,
              fromUser: userId,
            });
          }
        } catch (error) {
          console.error('[Cheer]', error);
        }
      });

      socket.on('disconnect', async () => {
        console.log(`[Socket] 用户断开: ${username} (${userId})`);
        await redis.del(CACHE_KEYS.session(socket.id));
        const userSessions = await this.io.in(`user:${userId}`).allSockets();
        if (userSessions.size === 0) {
          await redis.srem(CACHE_KEYS.onlinePlayers, userId);
        }
      });
    });
  }

  private setupRedisListeners(): void {
    const subscriber = redis.getClient().duplicate();
    subscriber.on('connect', () => console.log('[Redis Pub/Sub] Subscriber connected'));
    subscriber.on('error', (err) => console.error('[Redis Pub/Sub] Error:', err));

    subscriber.subscribe('match_updates', 'match_events', 'announcements', 'tournament_updates', (err) => {
      if (err) console.error('[Redis Pub/Sub] Subscribe error:', err);
    });

    subscriber.on('message', async (channel: string, message: string) => {
      try {
        const data = JSON.parse(message);

        if (channel === 'match_updates') {
          if (data.matchId) {
            this.io.to(`match:${data.matchId}`).emit('match:update', data);
            this.io.to(`match:${data.matchId}`).emit('matchUpdate', data);
          }
        }

        if (channel === 'match_events') {
          if (data.matchId) {
            this.io.to(`match:${data.matchId}`).emit('match:event', data);
            this.io.to(`match:${data.matchId}`).emit('matchEvent', data);
          }
        }

        if (channel === 'announcements') {
          const announcement = {
            id: uuidv4(),
            ...data,
          };
          await redis.lpush(CACHE_KEYS.announcements, JSON.stringify(announcement));
          await redis.expire(CACHE_KEYS.announcements, 86400 * 7);
          this.io.emit('announcement:new', announcement);
          this.io.emit('announcement', announcement);
        }

        if (channel === 'tournament_updates') {
          if (data.tournamentId) {
            this.io.to(`tournament:${data.tournamentId}`).emit('tournament:update', data);
            this.io.to(`tournament:${data.tournamentId}`).emit('tournamentUpdate', data);
          }
        }
      } catch (error) {
        console.error('[Redis Pub/Sub] Parse error:', error);
      }
    });
  }

  public broadcastToRoom(room: string, event: string, data: any): void {
    this.io.to(room).emit(event, data);
  }

  public broadcast(event: string, data: any): void {
    this.io.emit(event, data);
  }

  public async getOnlineCount(): Promise<number> {
    const members = await redis.smembers(CACHE_KEYS.onlinePlayers);
    return members.length;
  }
}
