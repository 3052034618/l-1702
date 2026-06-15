import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { CONFIG } from '../config';
import { UserModel } from '../models/User';
import { UserMaterialModel, MaterialModel } from '../models/Material';
import { AuthRequest } from '../middleware/auth';
import { redis, CACHE_KEYS } from '../utils/redis';
import { MATERIAL_CONFIG, QUALITY_CONFIG, RANK_EXP_REQUIREMENTS } from '../config';
import { MaterialType, MaterialQuality } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class UserController {
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { username, password, nickname } = req.body;
      if (!username || !password || !nickname) {
        res.status(400).json({ success: false, message: '缺少必要信息' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ success: false, message: '密码至少6位' });
        return;
      }

      const existing = await UserModel.findOne({ username });
      if (existing) {
        res.status(400).json({ success: false, message: '用户名已存在' });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const avatars = ['🧙', '🧚', '🔮', '✨', '⭐', '🎆', '🌈', '🦄'];
      const user = new UserModel({
        username,
        password: hashedPassword,
        nickname,
        avatar: avatars[Math.floor(Math.random() * avatars.length)],
      });
      await user.save();

      const materialTypes: MaterialType[] = ['magic_powder', 'stardust', 'mana_crystal', 'fire_core', 'thunder_stone', 'dream_dust'];
      const qualities: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

      for (const mt of materialTypes) {
        for (const q of qualities) {
          const config = MATERIAL_CONFIG[mt];
          const qMult = QUALITY_CONFIG[q].multiplier;
          const material = new MaterialModel({
            materialType: mt,
            name: config.displayName,
            quality: q,
            qualityScore: Math.round(QUALITY_CONFIG[q].minScore + Math.random() * (QUALITY_CONFIG[q].maxScore - QUALITY_CONFIG[q].minScore)),
            currentPrice: Math.round(config.basePrice * qMult * (0.9 + Math.random() * 0.2)),
            description: config.description,
            icon: config.icon,
          });
          await material.save();

          const initQty = q === 'common' ? 50 : q === 'uncommon' ? 20 : q === 'rare' ? 5 : 0;
          if (initQty > 0) {
            await new UserMaterialModel({
              userId: user._id,
              materialId: material._id,
              materialType: mt,
              quality: q,
              quantity: initQty,
            }).save();
          }
        }
      }

      const token = (jwt as any).sign({ id: user._id.toString() }, CONFIG.JWT_SECRET, {
        expiresIn: CONFIG.JWT_EXPIRES_IN,
      });

      res.status(201).json({
        success: true,
        token,
        user: {
          id: user._id,
          username: user.username,
          nickname: user.nickname,
          avatar: user.avatar,
          level: user.level,
          rank: user.rank,
        },
      });
    } catch (error: any) {
      console.error('[Register]', error);
      res.status(500).json({ success: false, message: '注册失败', error: error.message });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        res.status(400).json({ success: false, message: '缺少用户名或密码' });
        return;
      }

      const user = await UserModel.findOne({ username });
      if (!user) {
        res.status(401).json({ success: false, message: '用户名或密码错误' });
        return;
      }

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        res.status(401).json({ success: false, message: '用户名或密码错误' });
        return;
      }

      const token = (jwt as any).sign({ id: user._id.toString() }, CONFIG.JWT_SECRET, {
        expiresIn: CONFIG.JWT_EXPIRES_IN,
      });

      await redis.set(
        CACHE_KEYS.user(user._id.toString()),
        JSON.stringify({
          id: user._id.toString(),
          username: user.username,
          nickname: user.nickname,
          avatar: user.avatar,
          rank: user.rank,
          level: user.level,
        }),
        300
      );

      res.json({
        success: true,
        token,
        user: {
          id: user._id,
          username: user.username,
          nickname: user.nickname,
          avatar: user.avatar,
          level: user.level,
          exp: user.exp,
          gold: user.gold,
          rank: user.rank,
          skillLevel: user.skillLevel,
          tournamentPoints: user.tournamentPoints,
          collectionScore: user.collectionScore,
          guildId: user.guildId,
          guildRank: user.guildRank,
        },
      });
    } catch (error: any) {
      console.error('[Login]', error);
      res.status(500).json({ success: false, message: '登录失败', error: error.message });
    }
  }

  static async getProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const user = await UserModel.findById(userId).select('-password');
      if (!user) {
        res.status(404).json({ success: false, message: '用户不存在' });
        return;
      }

      const rankOrder = ['apprentice', 'journeyman', 'artisan', 'master', 'grandmaster', 'chief'];
      const currentRankIdx = rankOrder.indexOf(user.rank);
      const nextRank = currentRankIdx < rankOrder.length - 1 ? rankOrder[currentRankIdx + 1] : null;
      const currentRankExp = RANK_EXP_REQUIREMENTS[user.rank] || 0;
      const nextRankExp = nextRank ? RANK_EXP_REQUIREMENTS[nextRank] : currentRankExp;
      const progress = nextRank ? Math.min(100, ((user.exp - currentRankExp) / (nextRankExp - currentRankExp)) * 100) : 100;

      res.json({
        success: true,
        user: {
          id: user._id,
          username: user.username,
          nickname: user.nickname,
          avatar: user.avatar,
          level: user.level,
          exp: user.exp,
          gold: user.gold,
          gems: user.gems,
          rank: user.rank,
          skillLevel: user.skillLevel,
          mana: user.mana,
          maxMana: user.maxMana,
          totalFireworksCrafted: user.totalFireworksCrafted,
          tournamentPoints: user.tournamentPoints,
          collectionScore: user.collectionScore,
          guildId: user.guildId,
          guildRank: user.guildRank,
          levelProgress: progress,
          nextRank,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMaterials(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const cacheKey = CACHE_KEYS.userMaterials(userId);
      const cached = await redis.get(cacheKey);
      if (cached) {
        res.json({ success: true, materials: JSON.parse(cached) });
        return;
      }

      const userMaterials = await UserMaterialModel.find({ userId }).populate('materialId');
      const result = userMaterials.map(um => ({
        id: um._id,
        materialId: um.materialId,
        materialType: um.materialType,
        quality: um.quality,
        quantity: um.quantity,
        config: um.materialId ? {
          name: (um.materialId as any).name,
          displayName: MATERIAL_CONFIG[um.materialType as MaterialType]?.displayName || um.materialType,
          icon: (um.materialId as any).icon,
          description: (um.materialId as any).description,
          qualityScore: (um.materialId as any).qualityScore,
          currentPrice: (um.materialId as any).currentPrice,
        } : MATERIAL_CONFIG[um.materialType as MaterialType],
      }));

      await redis.set(cacheKey, JSON.stringify(result), 60);
      res.json({ success: true, materials: result });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async collectMaterials(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const user = await UserModel.findById(userId);
      if (!user) {
        res.status(404).json({ success: false, message: '用户不存在' });
        return;
      }

      const today = new Date();
      const lastReset = new Date(user.lastDailyReset);
      if (today.toDateString() !== lastReset.toDateString()) {
        user.dailyCraftCount = 0;
        user.lastDailyReset = today;
        user.mana = user.maxMana;
      }

      if (user.dailyCraftCount >= 100) {
        res.status(400).json({ success: false, message: '今日采集次数已达上限' });
        return;
      }
      if (user.mana < 10) {
        res.status(400).json({ success: false, message: '魔力不足' });
        return;
      }

      const materialTypes: MaterialType[] = ['magic_powder', 'magic_powder', 'magic_powder', 'stardust', 'stardust', 'mana_crystal', 'fire_core', 'thunder_stone', 'dream_dust'];
      const qualities: MaterialQuality[] = ['common', 'common', 'common', 'common', 'uncommon', 'uncommon', 'rare', 'epic', 'legendary'];

      const collected: Array<{ materialType: MaterialType; quality: MaterialQuality; quantity: number }> = [];
      const collectCount = 1 + Math.floor(Math.random() * 3);

      for (let i = 0; i < collectCount; i++) {
        const mt = materialTypes[Math.floor(Math.random() * materialTypes.length)];
        const qIdx = Math.max(0, Math.min(qualities.length - 1, Math.floor(Math.random() * qualities.length) + Math.floor(user.skillLevel / 3)));
        const q = qualities[qIdx];
        const qty = 1 + Math.floor(Math.random() * (q === 'common' ? 10 : q === 'uncommon' ? 5 : 2));

        const material = await MaterialModel.findOne({ materialType: mt, quality: q });
        if (material) {
          await UserMaterialModel.findOneAndUpdate(
            { userId, materialType: mt, quality: q },
            { $inc: { quantity: qty }, $set: { materialId: material._id } },
            { upsert: true }
          );
          collected.push({ materialType: mt, quality: q, quantity: qty });
        }
      }

      user.mana -= 10;
      user.dailyCraftCount += 1;
      user.exp += 10;
      await user.save();

      await redis.del(CACHE_KEYS.userMaterials(userId));
      await redis.del(CACHE_KEYS.user(userId));

      res.json({
        success: true,
        collected: collected.map(c => ({
          ...c,
          displayName: MATERIAL_CONFIG[c.materialType].displayName,
          icon: MATERIAL_CONFIG[c.materialType].icon,
          qualityLabel: QUALITY_CONFIG[c.quality].label,
        })),
        remainingMana: user.mana,
        dailyCraftCount: user.dailyCraftCount,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
