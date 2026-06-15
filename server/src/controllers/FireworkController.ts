import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { FireworkService } from '../services/FireworkService';
import { QUALITY_CONFIG, SPECIAL_EFFECT_CONFIG, SHAPE_CONFIG, MATERIAL_CONFIG } from '../config';
import { FireworkShape } from '../types';

export class FireworkController {
  static async craft(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { recipeName, materials, launchAngle, shape, primaryColor, secondaryColor, description, isPublic } = req.body;

      const result = await FireworkService.craftFirework({
        userId,
        recipeName,
        materials,
        launchAngle,
        shape,
        primaryColor: primaryColor || '#FF6B6B',
        secondaryColor: secondaryColor || '#FFD93D',
        description,
        isPublic,
      });

      if (!result.success) {
        res.status(400).json(result);
        return;
      }

      res.json({
        ...result,
        firework: result.firework ? {
          id: result.firework._id,
          recipeName: result.firework.recipeName,
          shape: result.firework.shape,
          quality: result.firework.quality,
          qualityLabel: QUALITY_CONFIG[result.firework.quality].label,
          qualityColor: QUALITY_CONFIG[result.firework.quality].color,
          isCrit: result.firework.isCrit,
          attributes: {
            ...result.firework.attributes,
            specialEffects: result.firework.attributes.specialEffects.map(e => ({
              type: e,
              name: SPECIAL_EFFECT_CONFIG[e]?.name || e,
              icon: SPECIAL_EFFECT_CONFIG[e]?.icon || '✨',
            })),
          },
        } : undefined,
        recipe: result.recipe ? {
          id: result.recipe._id,
          name: result.recipe.name,
          approvalStatus: result.recipe.approvalStatus,
        } : undefined,
      });
    } catch (error: any) {
      console.error('[Craft]', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async preview(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { materials, launchAngle, shape } = req.body;
      const userId = req.user!.id;
      const user = await (await import('../models/User')).UserModel.findById(userId);
      const guildBonuses = await FireworkService.getGuildBonuses(userId);
      const { attributes, overallScore } = await FireworkService.calculateAttributes(
        materials,
        launchAngle,
        shape as FireworkShape,
        user?.skillLevel || 1,
        guildBonuses,
        false
      );
      const quality = FireworkService.determineQualityFromScore(overallScore);

      res.json({
        success: true,
        preview: {
          attributes: {
            ...attributes,
            specialEffects: attributes.specialEffects.map(e => ({
              type: e,
              name: SPECIAL_EFFECT_CONFIG[e]?.name || e,
              icon: SPECIAL_EFFECT_CONFIG[e]?.icon || '✨',
            })),
            specialEffectChances: Object.entries(attributes.specialEffectChances).map(([key, value]) => ({
              type: key,
              name: SPECIAL_EFFECT_CONFIG[key]?.name || key,
              icon: SPECIAL_EFFECT_CONFIG[key]?.icon || '✨',
              chance: Math.round((value as number) * 100),
            })),
          },
          overallScore,
          quality,
          qualityLabel: QUALITY_CONFIG[quality].label,
          qualityColor: QUALITY_CONFIG[quality].color,
          shapeConfig: SHAPE_CONFIG[shape],
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getUserFireworks(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const { fireworks, total } = await FireworkService.getUserFireworks(userId, limit, offset);

      res.json({
        success: true,
        fireworks: fireworks.map(f => ({
          id: f._id,
          recipeName: f.recipeName,
          shape: f.shape,
          quality: f.quality,
          qualityLabel: QUALITY_CONFIG[f.quality].label,
          qualityColor: QUALITY_CONFIG[f.quality].color,
          isCrit: f.isCrit,
          craftedAt: f.craftedAt,
          overallScore: f.attributes.overallScore,
          specialEffects: f.attributes.specialEffects.map(e => SPECIAL_EFFECT_CONFIG[e]?.icon || '✨'),
          usedInTournament: !!f.usedInTournament,
        })),
        total,
        page: Math.floor(offset / limit) + 1,
        pages: Math.ceil(total / limit),
      });
    } catch (error: any) {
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

      res.json({
        success: true,
        firework: {
          id: firework._id,
          recipeName: firework.recipeName,
          shape: firework.shape,
          quality: firework.quality,
          qualityLabel: QUALITY_CONFIG[firework.quality].label,
          qualityColor: QUALITY_CONFIG[firework.quality].color,
          isCrit: firework.isCrit,
          craftedAt: firework.craftedAt,
          materials: firework.materials.map(m => ({
            materialType: m.materialType,
            quality: m.quality,
            quantity: m.quantity,
            displayName: MATERIAL_CONFIG[m.materialType as keyof typeof MATERIAL_CONFIG]?.displayName || m.materialType,
            icon: MATERIAL_CONFIG[m.materialType as keyof typeof MATERIAL_CONFIG]?.icon || '📦',
          })),
          attributes: {
            ...firework.attributes,
            specialEffects: firework.attributes.specialEffects.map(e => ({
              type: e,
              name: SPECIAL_EFFECT_CONFIG[e]?.name || e,
              icon: SPECIAL_EFFECT_CONFIG[e]?.icon || '✨',
              description: SPECIAL_EFFECT_CONFIG[e]?.description || '',
            })),
          },
          colors: {
            primary: firework.primaryColor,
            secondary: firework.secondaryColor,
          },
          launchAngle: firework.launchAngle,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getRecipes(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const type = req.query.type as string;
      let recipes;
      if (type === 'public') {
        const rarity = req.query.rarity as any;
        recipes = await FireworkService.getPublicRecipes(rarity);
      } else {
        const approvalStatus = req.query.approvalStatus as string;
        recipes = await FireworkService.getUserRecipes(userId, { approvalStatus });
      }

      res.json({
        success: true,
        recipes: recipes.map(r => ({
          id: r._id,
          name: r.name,
          description: r.description,
          rarity: r.rarity,
          rarityLabel: QUALITY_CONFIG[r.rarity].label,
          rarityColor: QUALITY_CONFIG[r.rarity].color,
          shape: r.shape,
          approvalStatus: r.approvalStatus,
          isPublic: r.isPublic,
          uses: r.uses,
          materialCount: r.materials.length,
          createdAt: r.createdAt,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async reviewRecipe(req: AuthRequest, res: Response): Promise<void> {
    try {
      const reviewerId = req.user!.id;
      const { recipeId, status } = req.body;
      const result = await FireworkService.reviewRecipe(reviewerId, recipeId, status);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async promoteApprentice(req: AuthRequest, res: Response): Promise<void> {
    try {
      const promoterId = req.user!.id;
      const { apprenticeId } = req.body;
      const result = await FireworkService.promoteApprentice(promoterId, apprenticeId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getCraftingConfig(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        config: {
          materials: Object.entries(MATERIAL_CONFIG).map(([key, val]) => ({
            type: key,
            ...val,
          })),
          qualities: Object.entries(QUALITY_CONFIG).map(([key, val]) => ({
            type: key,
            ...val,
          })),
          shapes: Object.entries(SHAPE_CONFIG).map(([key, val]) => ({
            type: key,
            ...val,
          })),
          effects: Object.entries(SPECIAL_EFFECT_CONFIG).map(([key, val]) => ({
            type: key,
            ...val,
          })),
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
