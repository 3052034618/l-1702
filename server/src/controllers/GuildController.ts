import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { GuildService } from '../services/GuildService';

export class GuildController {
  static async createGuild(req: AuthRequest, res: Response): Promise<void> {
    try {
      const leaderId = req.user!.id;
      const { name, description, emblem } = req.body;
      const result = await GuildService.createGuild(leaderId, name, description || '', emblem || '🏰');
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async joinGuild(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { guildId } = req.body;
      const result = await GuildService.joinGuild(userId, guildId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async leaveGuild(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const result = await GuildService.leaveGuild(userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMyGuild(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { UserModel } = await import('../models/User');
      const user = await UserModel.findById(userId);
      if (!user?.guildId) {
        res.json({ success: true, guild: null });
        return;
      }

      const guild = await GuildService.getGuild(user.guildId.toString());
      if (!guild) {
        res.json({ success: true, guild: null });
        return;
      }

      const storage = await GuildService.getGuildStorage(user.guildId.toString());
      const myMember = guild.members.find(m => m.userId.toString() === userId);

      res.json({
        success: true,
        guild: {
          id: guild._id,
          name: guild.name,
          description: guild.description,
          emblem: guild.emblem,
          level: guild.level,
          exp: guild.exp,
          gold: guild.gold,
          jointWorkshopLevel: guild.jointWorkshopLevel,
          fireworksStorageLevel: guild.fireworksStorageLevel,
          workshopBonuses: guild.workshopBonuses,
          memberCount: guild.members.length,
          maxMembers: 50,
          myRank: myMember?.rank,
          myContribution: myMember?.contribution || 0,
          myWeeklyContribution: myMember?.weeklyContribution || 0,
          members: guild.members.slice(0, 50).map(m => ({
            userId: m.userId,
            username: m.username,
            avatar: m.avatar,
            rank: m.rank,
            contribution: m.contribution,
            joinedAt: m.joinedAt,
          })),
          storage: storage.map(s => ({
            id: s._id,
            itemType: s.itemType,
            itemName: s.itemName,
            itemMaterialType: s.itemMaterialType,
            itemQuality: s.itemQuality,
            quantity: s.quantity,
            contributedBy: s.contributedBy,
            contributedAt: s.contributedAt,
          })),
          createdAt: guild.createdAt,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async upgradeBuilding(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { UserModel } = await import('../models/User');
      const user = await UserModel.findById(userId);
      if (!user?.guildId) {
        res.status(400).json({ success: false, message: '未加入公会' });
        return;
      }
      const { buildingType } = req.body;
      const result = await GuildService.upgradeBuilding(user.guildId.toString(), userId, buildingType);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async contributeGold(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { UserModel } = await import('../models/User');
      const user = await UserModel.findById(userId);
      if (!user?.guildId) {
        res.status(400).json({ success: false, message: '未加入公会' });
        return;
      }
      const { amount } = req.body;
      const result = await GuildService.contributeGold(user.guildId.toString(), userId, amount);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async contributeMaterial(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { UserModel } = await import('../models/User');
      const user = await UserModel.findById(userId);
      if (!user?.guildId) {
        res.status(400).json({ success: false, message: '未加入公会' });
        return;
      }
      const { userMaterialId, quantity } = req.body;
      const result = await GuildService.contributeMaterial(user.guildId.toString(), userId, userMaterialId, quantity);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async setMemberRank(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { UserModel } = await import('../models/User');
      const user = await UserModel.findById(userId);
      if (!user?.guildId) {
        res.status(400).json({ success: false, message: '未加入公会' });
        return;
      }
      const { targetUserId, newRank } = req.body;
      const result = await GuildService.setMemberRank(user.guildId.toString(), userId, targetUserId, newRank);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getGuildLeaderboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const guilds = await GuildService.getGuildLeaderboard(limit);
      res.json({ success: true, guilds });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async searchGuilds(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { GuildModel } = await import('../models/Guild');
      const keyword = req.query.keyword as string;
      const query: any = {};
      if (keyword) query.name = { $regex: keyword, $options: 'i' };
      const guilds = await GuildModel.find(query).sort({ level: -1 }).limit(50);

      res.json({
        success: true,
        guilds: guilds.map(g => ({
          id: g._id,
          name: g.name,
          emblem: g.emblem,
          level: g.level,
          memberCount: g.members.length,
          description: g.description,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
