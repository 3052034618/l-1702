import { v4 as uuidv4 } from 'uuid';
import {
  MATERIAL_CONFIG,
  QUALITY_CONFIG,
  SHAPE_CONFIG,
  SPECIAL_EFFECT_CONFIG,
  GUILD_CONFIG,
  FESTIVAL_CONFIG,
} from '../config';
import { MaterialQuality, MaterialType, FireworkAttributes, SpecialEffectType, FireworkShape } from '../types';
import { UserModel } from '../models/User';
import { UserMaterialModel, MaterialModel, IMaterial } from '../models/Material';
import { FireworkRecipeModel, CraftedFireworkModel, ICraftedFirework, IFireworkRecipe } from '../models/Firework';
import { GuildModel } from '../models/Guild';
import { redis, CACHE_KEYS } from '../utils/redis';

interface CraftMaterial {
  materialType: MaterialType;
  quality: MaterialQuality;
  quantity: number;
  order: number;
}

interface CraftOptions {
  userId: string;
  recipeName: string;
  materials: CraftMaterial[];
  launchAngle: number;
  shape: FireworkShape;
  primaryColor: string;
  secondaryColor: string;
  description?: string;
  isPublic?: boolean;
}

export interface CraftResult {
  success: boolean;
  firework?: ICraftedFirework;
  recipe?: IFireworkRecipe;
  message?: string;
  critTriggered?: boolean;
  festivalBonus?: boolean;
}

export class FireworkService {
  static calculateMaterialScore(materialType: MaterialType, quality: MaterialQuality): number {
    const base = MATERIAL_CONFIG[materialType];
    const qualityMult = QUALITY_CONFIG[quality].multiplier;
    return (
      (base.baseProperties.launchHeight +
        base.baseProperties.explosionRadius * 0.8 +
        base.baseProperties.specialEffectBonus * 100) *
      qualityMult
    );
  }

  static determineQualityFromScore(score: number): MaterialQuality {
    const qualities: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    for (let i = qualities.length - 1; i >= 0; i--) {
      if (score >= QUALITY_CONFIG[qualities[i]].minScore) {
        return qualities[i];
      }
    }
    return 'common';
  }

  static calculateOrderBonus(materials: CraftMaterial[]): number {
    const sorted = [...materials].sort((a, b) => a.order - b.order);
    let bonus = 1;
    let heaviness = 0;
    for (const m of sorted) {
      const props = MATERIAL_CONFIG[m.materialType].baseProperties;
      const matHeaviness = props.launchHeight / 50 + props.particleDensity / 4;
      if (matHeaviness >= heaviness - 0.2) {
        bonus += 0.02;
      } else {
        bonus -= 0.03;
      }
      heaviness = matHeaviness;
    }
    return Math.max(0.7, Math.min(1.2, bonus));
  }

  static calculateSpecialEffects(
    materials: CraftMaterial[],
    skillLevel: number,
    guildBonuses?: { effectBonus: number; critChanceBonus: number },
    festivalBonus?: boolean
  ): { triggered: SpecialEffectType[]; chances: Record<SpecialEffectType, number> } {
    const allEffects = Object.keys(SPECIAL_EFFECT_CONFIG) as SpecialEffectType[];
    const chances = {} as Record<SpecialEffectType, number>;
    const triggered: SpecialEffectType[] = [];
    let totalEffectBonus = 0;
    for (const m of materials) {
      totalEffectBonus += MATERIAL_CONFIG[m.materialType].baseProperties.specialEffectBonus * QUALITY_CONFIG[m.quality].multiplier * m.quantity;
    }
    const skillBonus = (skillLevel - 1) * 0.01;
    const guildBonus = guildBonuses?.effectBonus || 0;
    const festivalMult = festivalBonus ? 1.5 : 1;

    for (const effect of allEffects) {
      const config = SPECIAL_EFFECT_CONFIG[effect];
      const rarityRequirement = effect === 'starfall' || effect === 'aurora_borealis' ? 0.05 :
        effect === 'dragon_roar' || effect === 'phoenix_feather' ? 0.08 : 0.12;
      if (totalEffectBonus < rarityRequirement) {
        chances[effect] = 0;
        continue;
      }
      let chance = (config.baseChance + totalEffectBonus * 0.5 + skillBonus) * festivalMult;
      chance += guildBonus;
      chance = Math.min(0.9, chance);
      chances[effect] = chance;
      if (Math.random() < chance) {
        triggered.push(effect);
      }
    }
    return { triggered, chances };
  }

  static async getGuildBonuses(userId: string): Promise<{ successRateBonus: number; effectBonus: number; critChanceBonus: number } | null> {
    const user = await UserModel.findById(userId);
    if (!user?.guildId) return null;
    const cacheKey = CACHE_KEYS.guild(user.guildId.toString());
    const cached = await redis.get(cacheKey);
    if (cached) {
      const guild = JSON.parse(cached);
      return guild.workshopBonuses;
    }
    const guild = await GuildModel.findById(user.guildId);
    if (!guild) return null;
    const bonuses = {
      successRateBonus: GUILD_CONFIG.bonuses.successRatePerLevel * guild.jointWorkshopLevel,
      effectBonus: GUILD_CONFIG.bonuses.effectPerLevel * guild.jointWorkshopLevel,
      critChanceBonus: GUILD_CONFIG.bonuses.critPerLevel * guild.jointWorkshopLevel,
    };
    await redis.set(cacheKey, JSON.stringify(guild), 300);
    return bonuses;
  }

  static async checkFestivalActive(): Promise<boolean> {
    const active = await redis.get(CACHE_KEYS.activeFestival);
    return !!active;
  }

  static async calculateAttributes(
    materials: CraftMaterial[],
    launchAngle: number,
    shape: FireworkShape,
    skillLevel: number,
    guildBonuses?: { successRateBonus: number; effectBonus: number; critChanceBonus: number } | null,
    isCrit?: boolean
  ): Promise<{ attributes: FireworkAttributes; overallScore: number }> {
    const festivalActive = await this.checkFestivalActive();
    const critMult = isCrit ? 1.5 : 1;
    const festivalMult = festivalActive ? (1 + FESTIVAL_CONFIG.effects.expBonus * 0.3) : 1;
    const orderBonus = this.calculateOrderBonus(materials);

    let totalLaunchHeight = 0;
    let totalExplosionRadius = 0;
    let totalParticleDensity = 0;
    let totalMaterialScore = 0;

    for (const m of materials) {
      const props = MATERIAL_CONFIG[m.materialType].baseProperties;
      const qMult = QUALITY_CONFIG[m.quality].multiplier;
      totalLaunchHeight += props.launchHeight * qMult * m.quantity;
      totalExplosionRadius += props.explosionRadius * qMult * m.quantity;
      totalParticleDensity += props.particleDensity * qMult * m.quantity;
      totalMaterialScore += this.calculateMaterialScore(m.materialType, m.quality) * m.quantity;
    }

    const angleMult = launchAngle / 60;
    const shapeConfig = SHAPE_CONFIG[shape] || SHAPE_CONFIG.sphere;
    const guildEffectBonus = 1 + (guildBonuses?.effectBonus || 0);

    const launchHeight = Math.round(totalLaunchHeight * angleMult * orderBonus * critMult * festivalMult * guildEffectBonus);
    const explosionRadius = Math.round(totalExplosionRadius * shapeConfig.scoreMultiplier * orderBonus * critMult * festivalMult * guildEffectBonus);
    const explosionDuration = Math.round(totalParticleDensity * 0.5 * (1 + launchHeight / 500));
    const particleCount = Math.round(totalParticleDensity * 50 * (isCrit ? 1.3 : 1));

    const { triggered, chances } = this.calculateSpecialEffects(
      materials,
      skillLevel,
      guildBonuses || undefined,
      festivalActive
    );

    let specialEffectBonusScore = 0;
    let specialVisualScore = 0;
    for (const effect of triggered) {
      specialEffectBonusScore += SPECIAL_EFFECT_CONFIG[effect].scoreBonus;
      specialVisualScore += SPECIAL_EFFECT_CONFIG[effect].visualScore;
    }

    const skillScoreBonus = skillLevel * 0.5;
    const technicalScore = Math.min(100, totalMaterialScore * 0.6 + skillScoreBonus + launchHeight * 0.1 + explosionRadius * 0.1);
    const creativityScore = Math.min(100, shapeConfig.scoreMultiplier * 50 + (1 - Math.abs(60 - launchAngle) / 60) * 20 + specialEffectBonusScore);
    const visualImpact = Math.min(100, explosionRadius * 0.8 + specialVisualScore + particleCount / 20);
    const overallScore = Math.round(
      Math.min(
        100,
        (technicalScore * 0.3 + creativityScore * 0.3 + visualImpact * 0.4) * orderBonus * critMult * festivalMult
      )
    );

    const attributes: FireworkAttributes = {
      launchHeight,
      explosionRadius,
      explosionDuration,
      particleCount,
      specialEffects: triggered,
      specialEffectChances: chances,
      overallScore,
      visualImpact: Math.round(visualImpact),
      creativityScore: Math.round(creativityScore),
      technicalScore: Math.round(technicalScore),
    };

    return { attributes, overallScore };
  }

  static async validateMaterials(userId: string, materials: CraftMaterial[]): Promise<boolean> {
    for (const m of materials) {
      const userMat = await UserMaterialModel.findOne({
        userId,
        materialType: m.materialType,
        quality: m.quality,
      });
      if (!userMat || userMat.quantity < m.quantity) {
        return false;
      }
    }
    return true;
  }

  static async consumeMaterials(userId: string, materials: CraftMaterial[]): Promise<void> {
    for (const m of materials) {
      await UserMaterialModel.findOneAndUpdate(
        { userId, materialType: m.materialType, quality: m.quality },
        { $inc: { quantity: -m.quantity } },
        { new: true }
      );
    }
    await redis.del(CACHE_KEYS.userMaterials(userId));
  }

  static async craftFirework(options: CraftOptions): Promise<CraftResult> {
    const { userId, recipeName, materials, launchAngle, shape, primaryColor, secondaryColor, description, isPublic } = options;

    const user = await UserModel.findById(userId);
    if (!user) return { success: false, message: '用户不存在' };

    const hasMaterials = await this.validateMaterials(userId, materials);
    if (!hasMaterials) return { success: false, message: '材料不足' };

    if (materials.length === 0) return { success: false, message: '至少需要一种材料' };
    if (launchAngle < 30 || launchAngle > 90) return { success: false, message: '发射角度必须在30-90度之间' };

    const shapeConfig = SHAPE_CONFIG[shape];
    if (!shapeConfig) return { success: false, message: '无效的烟花形状' };
    if (user.level < shapeConfig.unlockLevel) {
      return { success: false, message: `等级不足，需要${shapeConfig.unlockLevel}级才能使用此形状` };
    }

    const guildBonuses = await this.getGuildBonuses(userId);
    const festivalActive = await this.checkFestivalActive();

    const baseCritChance = 0.05 + user.skillLevel * 0.005 + (guildBonuses?.critChanceBonus || 0);
    const critChance = festivalActive ? baseCritChance + FESTIVAL_CONFIG.effects.critRateBonus : baseCritChance;
    const isCrit = Math.random() < critChance;

    const { attributes, overallScore } = await this.calculateAttributes(
      materials,
      launchAngle,
      shape,
      user.skillLevel,
      guildBonuses,
      isCrit
    );

    const quality = this.determineQualityFromScore(overallScore);

    let totalQualityMultiplier = 0;
    let totalMaterials = 0;
    for (const m of materials) {
      totalQualityMultiplier += QUALITY_CONFIG[m.quality].multiplier * m.quantity;
      totalMaterials += m.quantity;
    }
    const avgQualityMult = totalQualityMultiplier / totalMaterials;
    const recipeRarity = this.determineQualityFromScore(avgQualityMult * 25 + materials.length * 5);

    const session = await FireworkRecipeModel.startSession();
    session.startTransaction();

    try {
      const materialObjs: Array<{ materialId: string; materialType: MaterialType; order: number; quantity: number; quality: MaterialQuality }> = [];
      for (const m of materials) {
        const materialDoc = await MaterialModel.findOne({ materialType: m.materialType, quality: m.quality });
        materialObjs.push({
          materialId: materialDoc?._id.toString() || uuidv4(),
          materialType: m.materialType,
          order: m.order,
          quantity: m.quantity,
          quality: m.quality,
        });
      }

      const recipe = new FireworkRecipeModel({
        name: recipeName,
        createdBy: userId,
        description: description || '',
        materials: materialObjs,
        launchAngle,
        shape,
        primaryColor,
        secondaryColor,
        isPublic: isPublic || false,
        approvalStatus: user.rank === 'chief' || user.rank === 'grandmaster' ? 'approved' : 'pending',
        approvedBy: user.rank === 'chief' ? userId : undefined,
        rarity: recipeRarity,
        uses: 0,
      });
      await recipe.save({ session });

      await this.consumeMaterials(userId, materials);

      const craftedFirework = new CraftedFireworkModel({
        userId,
        recipeId: recipe._id,
        recipeName,
        materials: materialObjs.map(m => ({
          materialId: m.materialId,
          materialType: m.materialType,
          quantity: m.quantity,
          quality: m.quality,
        })),
        launchAngle,
        shape,
        primaryColor,
        secondaryColor,
        attributes,
        quality,
        isCrit,
        craftedAt: new Date(),
      });
      await craftedFirework.save({ session });

      await FireworkRecipeModel.findByIdAndUpdate(recipe._id, { $inc: { uses: 1 } }, { session });

      let expGain = Math.round(overallScore * (festivalActive ? 1 + FESTIVAL_CONFIG.effects.expBonus : 1));
      let goldGain = Math.round(overallScore * 0.5 * (festivalActive ? 1 + FESTIVAL_CONFIG.effects.goldBonus : 1));

      const collectionScoreGain = QUALITY_CONFIG[quality].maxScore;

      await UserModel.findByIdAndUpdate(
        userId,
        {
          $inc: {
            exp: expGain,
            gold: goldGain,
            totalFireworksCrafted: 1,
            collectionScore: collectionScoreGain,
            dailyCraftCount: 1,
          },
        },
        { session }
      );

      await redis.zadd(CACHE_KEYS.leaderboard('collection'), user.collectionScore + collectionScoreGain, userId);
      await redis.del(CACHE_KEYS.user(userId));

      await session.commitTransaction();
      session.endSession();

      return {
        success: true,
        firework: craftedFirework,
        recipe,
        critTriggered: isCrit,
        festivalBonus: festivalActive,
      };
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  }

  static async getUserFireworks(userId: string, limit: number = 50, offset: number = 0): Promise<{ fireworks: ICraftedFirework[]; total: number }> {
    const [fireworks, total] = await Promise.all([
      CraftedFireworkModel.find({ userId, usedInTournament: { $exists: false } })
        .sort({ craftedAt: -1 })
        .skip(offset)
        .limit(limit),
      CraftedFireworkModel.countDocuments({ userId }),
    ]);
    return { fireworks, total };
  }

  static async getUserRecipes(userId: string, options: { approvalStatus?: string; isPublic?: boolean } = {}): Promise<IFireworkRecipe[]> {
    const query: any = { createdBy: userId };
    if (options.approvalStatus) query.approvalStatus = options.approvalStatus;
    if (options.isPublic !== undefined) query.isPublic = options.isPublic;
    return FireworkRecipeModel.find(query).sort({ createdAt: -1 });
  }

  static async getPublicRecipes(rarity?: MaterialQuality, limit: number = 50): Promise<IFireworkRecipe[]> {
    const query: any = { isPublic: true, approvalStatus: 'approved' };
    if (rarity) query.rarity = rarity;
    return FireworkRecipeModel.find(query).sort({ uses: -1 }).limit(limit);
  }

  static async reviewRecipe(
    reviewerId: string,
    recipeId: string,
    status: 'approved' | 'rejected'
  ): Promise<{ success: boolean; message?: string; recipe?: IFireworkRecipe }> {
    const reviewer = await UserModel.findById(reviewerId);
    if (!reviewer) return { success: false, message: '评审员不存在' };
    if (reviewer.rank !== 'grandmaster' && reviewer.rank !== 'chief') {
      return { success: false, message: '只有大师级以上工匠可以审批配方' };
    }
    const recipe = await FireworkRecipeModel.findById(recipeId);
    if (!recipe) return { success: false, message: '配方不存在' };
    if (recipe.approvalStatus !== 'pending') return { success: false, message: '该配方已被审批' };

    recipe.approvalStatus = status;
    recipe.approvedBy = reviewerId as any;
    await recipe.save();

    return { success: true, recipe };
  }

  static async promoteApprentice(
    promoterId: string,
    apprenticeId: string
  ): Promise<{ success: boolean; message?: string; newRank?: string }> {
    const promoter = await UserModel.findById(promoterId);
    if (!promoter) return { success: false, message: '首席烟花师不存在' };
    if (promoter.rank !== 'chief') {
      return { success: false, message: '只有首席烟花师可以审批晋升' };
    }
    const apprentice = await UserModel.findById(apprenticeId);
    if (!apprentice) return { success: false, message: '学徒不存在' };

    const rankOrder = ['apprentice', 'journeyman', 'artisan', 'master', 'grandmaster', 'chief'];
    const currentIdx = rankOrder.indexOf(apprentice.rank);
    if (currentIdx >= rankOrder.length - 2) {
      return { success: false, message: '已达到最高可晋升等级' };
    }

    const nextRank = rankOrder[currentIdx + 1] as any;
    apprentice.rank = nextRank;
    await apprentice.save();

    await redis.del(CACHE_KEYS.user(apprenticeId));
    return { success: true, newRank: nextRank };
  }
}
