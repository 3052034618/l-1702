import Redis from 'ioredis';
import { CONFIG } from '../config';

class RedisClient {
  private client: Redis;
  private static instance: RedisClient;

  private constructor() {
    this.client = new Redis(CONFIG.REDIS_URL, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) {
          return null;
        }
        return 5000;
      },
    });

    let errorLogged = false;
    this.client.on('error', (err) => {
      if (!errorLogged) {
        console.warn('[Redis] Connection error (will retry):', err.message);
        errorLogged = true;
      }
    });

    this.client.on('connect', () => {
      console.log('[Redis] Connected successfully');
    });
  }

  public static getInstance(): RedisClient {
    if (!RedisClient.instance) {
      RedisClient.instance = new RedisClient();
    }
    return RedisClient.instance;
  }

  public getClient(): Redis {
    return this.client;
  }

  public async connect(): Promise<void> {
    await this.client.connect();
  }

  public async disconnect(): Promise<void> {
    await this.client.quit();
  }

  public async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  public async set(key: string, value: string, ttl?: number): Promise<void> {
    if (ttl) {
      await this.client.set(key, value, 'EX', ttl);
    } else {
      await this.client.set(key, value);
    }
  }

  public async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  public async incrby(key: string, increment: number): Promise<number> {
    return this.client.incrby(key, increment);
  }

  public async hget(key: string, field: string): Promise<string | null> {
    return this.client.hget(key, field);
  }

  public async hset(key: string, field: string, value: string): Promise<number> {
    return this.client.hset(key, field, value);
  }

  public async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }

  public async lpush(key: string, ...values: string[]): Promise<number> {
    return this.client.lpush(key, ...values);
  }

  public async lrange(key: string, start: number, stop: number): Promise<string[]> {
    return this.client.lrange(key, start, stop);
  }

  public async zadd(key: string, score: number, member: string): Promise<number> {
    return this.client.zadd(key, score, member);
  }

  public async zrevrange(key: string, start: number, stop: number, withScores?: boolean): Promise<string[]> {
    if (withScores) {
      return this.client.zrevrange(key, start, stop, 'WITHSCORES');
    }
    return this.client.zrevrange(key, start, stop);
  }

  public async zrevrank(key: string, member: string): Promise<number | null> {
    const rank = await this.client.zrevrank(key, member);
    return rank;
  }

  public async zscore(key: string, member: string): Promise<string | null> {
    return this.client.zscore(key, member);
  }

  public async publish(channel: string, message: string): Promise<number> {
    return this.client.publish(channel, message);
  }

  public async subscribe(channel: string): Promise<void> {
    await this.client.subscribe(channel);
  }

  public async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client.sadd(key, ...members);
  }

  public async smembers(key: string): Promise<string[]> {
    return this.client.smembers(key, undefined as any);
  }

  public async srem(key: string, ...members: string[]): Promise<number> {
    return this.client.srem(key, ...members);
  }

  public async sismember(key: string, member: string): Promise<boolean> {
    const result = await this.client.sismember(key, member);
    return result === 1;
  }

  public async scard(key: string): Promise<number> {
    return this.client.scard(key);
  }

  public async expire(key: string, seconds: number): Promise<number> {
    return this.client.expire(key, seconds);
  }

  public async ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }
}

export const redis = RedisClient.getInstance();

export const CACHE_KEYS = {
  user: (userId: string) => `user:${userId}`,
  userMaterials: (userId: string) => `user:${userId}:materials`,
  leaderboard: (type: string) => `leaderboard:${type}`,
  leaderboardRank: (type: string, userId: string) => `leaderboard:${type}:${userId}`,
  tournament: (tournamentId: string) => `tournament:${tournamentId}`,
  match: (matchId: string) => `match:${matchId}`,
  matchLive: (matchId: string) => `match:${matchId}:live`,
  announcements: 'announcements',
  activeFestival: 'festival:active',
  priceHistory: (itemType: string, itemId: string) => `price:history:${itemType}:${itemId}`,
  session: (socketId: string) => `session:${socketId}`,
  guild: (guildId: string) => `guild:${guildId}`,
  onlinePlayers: 'players:online',
  craftingQueue: 'crafting:queue',
  matchQueue: 'matchmaking:queue',
};
