import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { CONFIG } from '../config';
import { UserModel } from '../models/User';
import { redis, CACHE_KEYS } from '../utils/redis';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    username: string;
    rank?: string;
  };
}

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ success: false, message: '未提供认证令牌' });
      return;
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, CONFIG.JWT_SECRET) as any;

    const cacheKey = CACHE_KEYS.user(decoded.id);
    const cached = await redis.get(cacheKey);
    let userData: any;

    if (cached) {
      userData = JSON.parse(cached);
    } else {
      const user = await UserModel.findById(decoded.id);
      if (!user) {
        res.status(401).json({ success: false, message: '用户不存在' });
        return;
      }
      userData = {
        id: user._id.toString(),
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar,
        rank: user.rank,
        level: user.level,
      };
      await redis.set(cacheKey, JSON.stringify(userData), 300);
    }

    req.user = {
      id: userData.id,
      username: userData.username,
      rank: userData.rank,
    };

    next();
  } catch (error) {
    res.status(401).json({ success: false, message: '认证失败或令牌已过期' });
  }
};

export const requireRank = (requiredRank: string) => {
  const rankOrder = ['apprentice', 'journeyman', 'artisan', 'master', 'grandmaster', 'chief'];
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: '未认证' });
      return;
    }
    const userIdx = rankOrder.indexOf(req.user.rank || 'apprentice');
    const requiredIdx = rankOrder.indexOf(requiredRank);
    if (userIdx < requiredIdx) {
      res.status(403).json({ success: false, message: `需要工匠等级: ${requiredRank}` });
      return;
    }
    next();
  };
};
