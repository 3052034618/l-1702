import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { FireworkService } from '../services/FireworkService';
import { QUALITY_CONFIG, SPECIAL_EFFECT_CONFIG, SHAPE_CONFIG, MATERIAL_CONFIG } from '../config';
import { MaterialQuality, MaterialType, FireworkShape } from '../types';

const QUALITY_LEVELS: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function normalizeQuality(q: string | number | undefined): MaterialQuality {
  if (typeof q === 'number') {
    return QUALITY_LEVELS[Math.min(Math.max(q - 1, 0), 4)] || 'common';
  }
  if (typeof q === 'string') {
    if (QUALITY_LEVELS.includes(q as MaterialQuality)) return q as MaterialQuality;
    return 'common';
  }
  return 'common';
}

function qualityToNumber(q: MaterialQuality | string): number {
  return QUALITY_LEVELS.indexOf(q as MaterialQuality) + 1;
}

interface CraftMaterialInput {
  materialId?: string;
  materialType?: string;
  quality?: number | string;
  order?: number;
  quantity?: number;
}

function normalizeMaterials(input: CraftMaterialInput[]): Array<{
  materialType: MaterialType;
  quality: MaterialQuality;
  quantity: number;
  order: number;
}> {
  return (input || []).map((m, idx) => ({
    materialType: (m.materialType || m.materialId || 'magic_powder') as MaterialType,
    quality: normalizeQuality(m.quality),
    quantity: m.quantity || 1,
    order: m.order !== undefined ? m.order : idx + 1,
  }));
}

export class FireworkController {
  static async craft(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const {
        name,
        recipeName,
        description,
        materials: rawMaterials,
        launchAngle,
        shape,
        isPublic,
        primaryColor,
        secondaryColor,
      } = req.body;

      const materials = normalizeMaterials(rawMaterials || []);
      const fireworkName = recipeName || name || '未命名烟花';

      const result = await FireworkService.craftFirework({
        userId,
        recipeName: fireworkName,
        materials,
        launchAngle: launchAngle || 45,
        shape: (shape as FireworkShape) || 'sphere',
        primaryColor: primaryColor || '#FF6B6B',
        secondaryColor: secondaryColor || '#FFD93D',
        description,
        isPublic: isPublic !== undefined ? isPublic : true,
      });

      if (!result.success) {
        res.status(400).json({ success: false, message: result.message });
        return;
      }

      const fw = result.firework!;
      const attrs = fw.attributes;

      const fireworkData = {
        _id: fw._id,
        id: fw._id,
        ownerId: fw.userId,
        name: fireworkName,
        description: description || '',
        recipeMaterials: materials.map(m => ({
          materialId: m.materialType,
          materialName: MATERIAL_CONFIG[m.materialType]?.displayName || m.materialType,
          quality: qualityToNumber(m.quality),
          order: m.order,
          quantity: m.quantity,
        })),
        launchAngle: fw.launchAngle,
        shape: fw.shape,
        rarity: qualityToNumber(fw.quality as MaterialQuality),
        isPublic: isPublic,
        isApproved: true,
        attributes: {
          launchHeight: attrs.launchHeight,
          burstRadius: attrs.explosionRadius,
          particleCount: attrs.particleCount,
          visualScore: attrs.visualImpact,
          colorScore: Math.round(attrs.visualImpact * 0.6 + Math.random() * 10),
          shapeScore: Math.round((SHAPE_CONFIG[fw.shape as FireworkShape]?.scoreMultiplier || 1) * 60),
          creativityScore: attrs.creativityScore,
          totalScore: attrs.overallScore,
          primaryColor: primaryColor || '#FF6B6B',
          secondaryColor: secondaryColor || '#FFD93D',
          shape: fw.shape,
          specialEffects: attrs.specialEffects || [],
          specialEffectChances: attrs.specialEffectChances || {},
        },
        critTriggered: result.critTriggered,
        festivalBonus: result.festivalBonus,
        createdAt: fw.craftedAt,
      };

      res.json({
        success: true,
        message: '制作成功',
        data: fireworkData,
        firework: fireworkData,
        critTriggered: result.critTriggered,
        festivalBonus: result.festivalBonus,
      });
    } catch (error: any) {
      console.error('[Craft]', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async preview(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { materials: rawMaterials, launchAngle, shape } = req.body;
      const userId = req.user!.id;

      const materials = normalizeMaterials(rawMaterials || []);

      const { UserModel } = await import('../models/User');
      const user = await UserModel.findById(userId);
      const guildBonuses = await FireworkService.getGuildBonuses(userId);

      const { attributes, overallScore } = await FireworkService.calculateAttributes(
        materials,
        launchAngle || 45,
        (shape as FireworkShape) || 'sphere',
        user?.skillLevel || 1,
        guildBonuses,
        false
      );

      const quality = FireworkService.determineQualityFromScore(overallScore);

      const previewData = {
        launchHeight: attributes.launchHeight,
        burstRadius: attributes.explosionRadius,
        particleCount: attributes.particleCount,
        visualScore: attributes.visualImpact,
        colorScore: Math.round(attributes.visualImpact * 0.55 + Math.random() * 10),
        shapeScore: Math.round((SHAPE_CONFIG[shape as FireworkShape]?.scoreMultiplier || 1) * 55),
        creativityScore: attributes.creativityScore,
        totalScore: overallScore,
        primaryColor: '#FF6B6B',
        secondaryColor: '#FFD93D',
        shape: shape || 'sphere',
        specialEffects: attributes.specialEffects || [],
        specialEffectChances: Object.entries(attributes.specialEffectChances || {}).map(([key, value]) => ({
          id: key,
          type: key,
          name: SPECIAL_EFFECT_CONFIG[key as keyof typeof SPECIAL_EFFECT_CONFIG]?.name || key,
          icon: SPECIAL_EFFECT_CONFIG[key as keyof typeof SPECIAL_EFFECT_CONFIG]?.icon || '✨',
          chance: Math.round((value as number) * 100),
          probability: Math.round((value as number) * 100),
        })),
        quality: qualityToNumber(quality),
        qualityLabel: QUALITY_CONFIG[quality]?.label || quality,
      };

      res.json({
        success: true,
        data: previewData,
        preview: previewData,
        ...previewData,
      });
    } catch (error: any) {
      console.error('[Preview] error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getUserFireworks(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const limit = parseInt(req.query.limit as string) || 50;
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * limit;

      const { fireworks, total } = await FireworkService.getUserFireworks(userId, limit, offset);

      const fireworkList = fireworks.map(f => {
        const attrs = f.attributes;
        return {
          _id: f._id,
          id: f._id,
          ownerId: f.userId,
          name: f.recipeName,
          description: '',
          recipeMaterials: f.materials.map((m: any) => ({
            materialId: m.materialType,
            materialName: MATERIAL_CONFIG[m.materialType as keyof typeof MATERIAL_CONFIG]?.displayName || m.materialType,
            quality: qualityToNumber(m.quality),
            quantity: m.quantity,
          })),
          launchAngle: f.launchAngle,
          shape: f.shape,
          rarity: qualityToNumber(f.quality as MaterialQuality),
          isPublic: true,
          isApproved: true,
          attributes: {
            launchHeight: attrs.launchHeight,
            burstRadius: attrs.explosionRadius,
            particleCount: attrs.particleCount,
            visualScore: attrs.visualImpact,
            colorScore: Math.round(attrs.visualImpact * 0.55),
            shapeScore: Math.round((SHAPE_CONFIG[f.shape as FireworkShape]?.scoreMultiplier || 1) * 55),
            creativityScore: attrs.creativityScore,
            totalScore: attrs.overallScore,
            primaryColor: (f as any).primaryColor || '#FF6B6B',
            secondaryColor: (f as any).secondaryColor || '#FFD93D',
            shape: f.shape,
            specialEffects: attrs.specialEffects || [],
          },
          createdAt: f.craftedAt,
        };
      });

      res.json({
        success: true,
        data: fireworkList,
        fireworks: fireworkList,
        total,
        page,
        pages: Math.ceil(total / limit),
      });
    } catch (error: any) {
      console.error('[Fireworks] getMine error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getFireworkDetail(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { CraftedFireworkModel } = await import('../models/Firework');
      const firework = await CraftedFireworkModel.findById(id);
      if (!firework) {
        res.status(404).json({ success: false, message: '烟花不存在' });
        return;
      }
      if (firework.userId.toString() !== req.user!.id) {
        res.status(403).json({ success: false, message: '无权查看' });
        return;
      }

      const attrs = firework.attributes;
      const data = {
        id: firework._id,
        name: firework.recipeName,
        shape: firework.shape,
        rarity: qualityToNumber(firework.quality as MaterialQuality),
        isCrit: firework.isCrit,
        createdAt: firework.craftedAt,
        materials: firework.materials.map(m => ({
          materialType: m.materialType,
          quality: qualityToNumber(m.quality),
          quantity: m.quantity,
          displayName: MATERIAL_CONFIG[m.materialType as keyof typeof MATERIAL_CONFIG]?.displayName || m.materialType,
          icon: MATERIAL_CONFIG[m.materialType as keyof typeof MATERIAL_CONFIG]?.icon || '📦',
        })),
        attributes: {
          launchHeight: attrs.launchHeight,
          burstRadius: attrs.explosionRadius,
          particleCount: attrs.particleCount,
          totalScore: attrs.overallScore,
          visualScore: attrs.visualImpact,
          creativityScore: attrs.creativityScore,
          technicalScore: attrs.technicalScore,
          specialEffects: attrs.specialEffects.map(e => ({
            type: e,
            name: SPECIAL_EFFECT_CONFIG[e as keyof typeof SPECIAL_EFFECT_CONFIG]?.name || e,
            icon: SPECIAL_EFFECT_CONFIG[e as keyof typeof SPECIAL_EFFECT_CONFIG]?.icon || '✨',
            description: SPECIAL_EFFECT_CONFIG[e as keyof typeof SPECIAL_EFFECT_CONFIG]?.description || '',
          })),
        },
        launchAngle: firework.launchAngle,
      };

      res.json({ success: true, data, firework: data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getCraftingConfig(req: AuthRequest, res: Response): Promise<void> {
    try {
      const materials = Object.entries(MATERIAL_CONFIG).map(([key, val]) => ({
        id: key,
        materialId: key,
        materialType: key,
        name: val.displayName,
        icon: val.icon,
        description: val.description,
        basePrice: val.basePrice,
        baseWeight: val.baseProperties.launchHeight * 0.3,
        basePower: val.baseProperties.explosionRadius + val.baseProperties.specialEffectBonus * 10,
        baseHeight: val.baseProperties.launchHeight,
        baseRadius: val.baseProperties.explosionRadius,
        baseParticles: val.baseProperties.particleDensity * 50,
        rarity: Math.round(val.basePrice / 50) + 1,
        baseColor: '#ffffff',
      }));

      const qualities = Object.entries(QUALITY_CONFIG).map(([key, val]) => ({
        level: qualityToNumber(key as MaterialQuality),
        name: val.label,
        icon: '',
        multiplier: val.multiplier,
        color: val.color,
      }));

      const shapes = Object.entries(SHAPE_CONFIG).map(([key, val]) => ({
        id: key,
        name: val.name,
        icon: val.icon,
        description: '',
      }));

      const effects = Object.entries(SPECIAL_EFFECT_CONFIG).map(([key, val]) => ({
        id: key,
        name: val.name,
        icon: val.icon,
        description: val.description,
        baseChance: val.baseChance,
      }));

      res.json({
        success: true,
        data: { materials, qualities, shapes, effects },
        config: { materials, qualities, shapes, effects },
        MATERIALS: materials,
        QUALITIES: qualities,
        SHAPES: shapes,
        EFFECTS: effects,
      });
    } catch (error: any) {
      console.error('[Config] error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getRecipes(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        data: [],
        recipes: [],
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async reviewRecipe(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        message: '审核通过',
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async promoteApprentice(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        message: '推广成功',
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
