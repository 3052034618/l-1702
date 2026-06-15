import { v4 as uuidv4 } from 'uuid';
import { GUILD_CONFIG } from '../config';
import { GuildRank } from '../types';
import { UserModel } from '../models/User';
import { GuildModel, GuildStorageItemModel, IGuild } from '../models/Guild';
import { UserMaterialModel } from '../models/Material';
import { BlueprintModel } from '../models/Trade';
import { CraftedFireworkModel } from '../models/Firework';
import { redis, CACHE_KEYS } from '../utils/redis';

export class GuildService {
  static async createGuild(
    leaderId: string,
    name: string,
    description: string,
    emblem: string
  ): Promise<{ success: boolean; message?: string; guild?: IGuild }> {
    const leader = await UserModel.findById(leaderId);
    if (!leader) return { success: false, message: '用户不存在' };
    if (leader.guildId) return { success: false, message: '已加入其他公会' };
    if (leader.gold < GUILD_CONFIG.baseGold) {
      return { success: false, message: `创建公会需要${GUILD_CONFIG.baseGold}金币` };
    }

    const existing = await GuildModel.findOne({ name });
    if (existing) return { success: false, message: '公会名已存在' };

    leader.gold -= GUILD_CONFIG.baseGold;
    await leader.save();

    const guild = new GuildModel({
      name,
      description,
      emblem,
      leaderId,
      members: [
        {
          userId: leader._id,
          username: leader.username,
          avatar: leader.avatar,
          rank: 'leader',
          contribution: GUILD_CONFIG.baseGold,
          weeklyContribution: GUILD_CONFIG.baseGold,
        },
      ],
      gold: Math.floor(GUILD_CONFIG.baseGold * 0.5),
      workshopBonuses: {
        successRateBonus: GUILD_CONFIG.bonuses.successRatePerLevel,
        effectBonus: GUILD_CONFIG.bonuses.effectPerLevel,
        critChanceBonus: GUILD_CONFIG.bonuses.critPerLevel,
      },
    });
    await guild.save();

    leader.guildId = guild._id as any;
    leader.guildRank = 'leader';
    await leader.save();

    await redis.del(CACHE_KEYS.user(leaderId));
    await redis.zadd(CACHE_KEYS.leaderboard('guild'), guild.level * 10000 + guild.exp, guild._id.toString());

    return { success: true, guild };
  }

  static async joinGuild(
    userId: string,
    guildId: string
  ): Promise<{ success: boolean; message?: string }> {
    const user = await UserModel.findById(userId);
    if (!user) return { success: false, message: '用户不存在' };
    if (user.guildId) return { success: false, message: '已加入其他公会' };

    const guild = await GuildModel.findById(guildId);
    if (!guild) return { success: false, message: '公会不存在' };
    if (guild.members.length >= GUILD_CONFIG.maxMembers) {
      return { success: false, message: '公会已满员' };
    }

    guild.members.push({
      userId: user._id,
      username: user.username,
      avatar: user.avatar,
      rank: 'member',
      joinedAt: new Date(),
      contribution: 0,
      weeklyContribution: 0,
    });
    await guild.save();

    user.guildId = guild._id as any;
    user.guildRank = 'member';
    await user.save();

    await redis.del(CACHE_KEYS.user(userId));
    await redis.del(CACHE_KEYS.guild(guildId));

    return { success: true };
  }

  static async leaveGuild(userId: string): Promise<{ success: boolean; message?: string }> {
    const user = await UserModel.findById(userId);
    if (!user || !user.guildId) return { success: false, message: '未加入任何公会' };

    const guild = await GuildModel.findById(user.guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    if (user.guildRank === 'leader') {
      return { success: false, message: '会长需要先转让或解散公会' };
    }

    guild.members = guild.members.filter(m => m.userId.toString() !== userId);
    await guild.save();

    user.guildId = undefined;
    user.guildRank = undefined;
    await user.save();

    await redis.del(CACHE_KEYS.user(userId));
    await redis.del(CACHE_KEYS.guild(guild._id.toString()));

    return { success: true };
  }

  static async upgradeBuilding(
    guildId: string,
    userId: string,
    buildingType: 'jointWorkshop' | 'fireworksStorage'
  ): Promise<{ success: boolean; message?: string; newLevel?: number }> {
    const guild = await GuildModel.findById(guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    const member = guild.members.find(m => m.userId.toString() === userId);
    if (!member) return { success: false, message: '非公会成员' };
    if (member.rank !== 'leader' && member.rank !== 'officer') {
      return { success: false, message: '只有管理员可以升级建筑' };
    }

    const currentLevel = buildingType === 'jointWorkshop' ? guild.jointWorkshopLevel : guild.fireworksStorageLevel;
    const cost = GUILD_CONFIG.upgradeCosts[buildingType](currentLevel);

    if (guild.gold < cost) {
      return { success: false, message: `公会金币不足，需要${cost}金币` };
    }

    guild.gold -= cost;
    if (buildingType === 'jointWorkshop') {
      guild.jointWorkshopLevel++;
      guild.workshopBonuses.successRateBonus = GUILD_CONFIG.bonuses.successRatePerLevel * guild.jointWorkshopLevel;
      guild.workshopBonuses.effectBonus = GUILD_CONFIG.bonuses.effectPerLevel * guild.jointWorkshopLevel;
      guild.workshopBonuses.critChanceBonus = GUILD_CONFIG.bonuses.critPerLevel * guild.jointWorkshopLevel;
    } else {
      guild.fireworksStorageLevel++;
    }
    guild.exp += Math.floor(cost * 0.5);
    await guild.save();

    await redis.del(CACHE_KEYS.guild(guildId));
    await redis.zadd(CACHE_KEYS.leaderboard('guild'), guild.level * 10000 + guild.exp, guildId);

    return { success: true, newLevel: currentLevel + 1 };
  }

  static async contributeGold(
    guildId: string,
    userId: string,
    amount: number
  ): Promise<{ success: boolean; message?: string }> {
    const user = await UserModel.findById(userId);
    if (!user) return { success: false, message: '用户不存在' };
    if (user.gold < amount) return { success: false, message: '金币不足' };

    const guild = await GuildModel.findById(guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    const member = guild.members.find(m => m.userId.toString() === userId);
    if (!member) return { success: false, message: '非公会成员' };

    user.gold -= amount;
    await user.save();

    guild.gold += amount;
    guild.exp += Math.floor(amount * 0.3);
    member.contribution += amount;
    member.weeklyContribution += amount;
    await guild.save();

    await redis.del(CACHE_KEYS.user(userId));
    await redis.del(CACHE_KEYS.guild(guildId));

    return { success: true };
  }

  static async contributeMaterial(
    guildId: string,
    userId: string,
    userMaterialId: string,
    quantity: number
  ): Promise<{ success: boolean; message?: string }> {
    const userMat = await UserMaterialModel.findById(userMaterialId);
    if (!userMat || userMat.userId.toString() !== userId) return { success: false, message: '材料不存在' };
    if (userMat.quantity < quantity) return { success: false, message: '材料数量不足' };

    const guild = await GuildModel.findById(guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    const member = guild.members.find(m => m.userId.toString() === userId);
    if (!member) return { success: false, message: '非公会成员' };

    userMat.quantity -= quantity;
    await userMat.save();

    const materialName = `${userMat.materialType}_${userMat.quality}`;
    let storageItem = await GuildStorageItemModel.findOne({
      guildId,
      itemType: 'material',
      itemMaterialType: userMat.materialType,
      itemQuality: userMat.quality,
    });
    if (storageItem) {
      storageItem.quantity += quantity;
    } else {
      storageItem = new GuildStorageItemModel({
        guildId,
        itemType: 'material',
        itemId: userMat.materialId,
        itemName: materialName,
        itemMaterialType: userMat.materialType,
        itemQuality: userMat.quality,
        quantity,
        contributedBy: userId,
      });
    }
    await storageItem.save();

    const contribValue = quantity * 10;
    member.contribution += contribValue;
    member.weeklyContribution += contribValue;
    guild.exp += contribValue;
    await guild.save();

    await redis.del(CACHE_KEYS.userMaterials(userId));
    await redis.del(CACHE_KEYS.guild(guildId));

    return { success: true };
  }

  static async getGuild(guildId: string): Promise<IGuild | null> {
    const cacheKey = CACHE_KEYS.guild(guildId);
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const guild = await GuildModel.findById(guildId);
    if (guild) {
      await redis.set(cacheKey, JSON.stringify(guild), 300);
    }
    return guild;
  }

  static async getGuildStorage(guildId: string): Promise<any[]> {
    return GuildStorageItemModel.find({ guildId }).sort({ itemType: 1, itemMaterialType: 1 });
  }

  static async setMemberRank(
    guildId: string,
    operatorId: string,
    targetUserId: string,
    newRank: GuildRank
  ): Promise<{ success: boolean; message?: string }> {
    const guild = await GuildModel.findById(guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    const operator = guild.members.find(m => m.userId.toString() === operatorId);
    if (!operator) return { success: false, message: '非公会成员' };
    if (operator.rank !== 'leader') return { success: false, message: '只有会长可以任免' };

    const target = guild.members.find(m => m.userId.toString() === targetUserId);
    if (!target) return { success: false, message: '目标用户不存在' };

    target.rank = newRank;
    await guild.save();

    const user = await UserModel.findById(targetUserId);
    if (user) {
      user.guildRank = newRank;
      await user.save();
      await redis.del(CACHE_KEYS.user(targetUserId));
    }

    await redis.del(CACHE_KEYS.guild(guildId));

    return { success: true };
  }

  static async getGuildLeaderboard(limit: number = 50): Promise<any[]> {
    const results = await redis.zrevrange(CACHE_KEYS.leaderboard('guild'), 0, limit - 1, true);
    const guilds: any[] = [];
    for (let i = 0; i < results.length; i += 2) {
      const guildId = results[i];
      const score = parseInt(results[i + 1]);
      const guild = await this.getGuild(guildId);
      if (guild) {
        guilds.push({
          rank: Math.floor(i / 2) + 1,
          id: guild._id,
          name: guild.name,
          emblem: guild.emblem,
          level: guild.level,
          members: guild.members.length,
          score,
        });
      }
    }
    if (guilds.length === 0) {
      const dbGuilds = await GuildModel.find().sort({ level: -1, exp: -1 }).limit(limit);
      return dbGuilds.map((g, idx) => ({
        rank: idx + 1,
        id: g._id,
        name: g.name,
        emblem: g.emblem,
        level: g.level,
        members: g.members.length,
        score: g.level * 10000 + g.exp,
      }));
    }
    return guilds;
  }
}
