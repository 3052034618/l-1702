import mongoose, { Document, Schema } from 'mongoose';
import { MaterialQuality, MaterialType, FireworkShape, FireworkAttributes, SpecialEffectType } from '../types';

export interface IFireworkRecipe extends Document {
  name: string;
  createdBy: mongoose.Types.ObjectId;
  description: string;
  materials: Array<{
    materialId: mongoose.Types.ObjectId;
    materialType: MaterialType;
    order: number;
    quantity: number;
    quality: MaterialQuality;
  }>;
  launchAngle: number;
  shape: FireworkShape;
  primaryColor: string;
  secondaryColor: string;
  isPublic: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  approvedBy?: mongoose.Types.ObjectId;
  rarity: MaterialQuality;
  uses: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICraftedFirework extends Document {
  id: string;
  userId: mongoose.Types.ObjectId;
  recipeId: mongoose.Types.ObjectId;
  recipeName: string;
  materials: Array<{
    materialId: mongoose.Types.ObjectId;
    materialType: MaterialType;
    quantity: number;
    quality: MaterialQuality;
  }>;
  launchAngle: number;
  shape: FireworkShape;
  primaryColor: string;
  secondaryColor: string;
  attributes: FireworkAttributes;
  quality: MaterialQuality;
  isCrit: boolean;
  craftedAt: Date;
  usedInTournament?: mongoose.Types.ObjectId;
}

const RecipeMaterialSchema = new Schema({
  materialId: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
  materialType: { type: String, required: true },
  order: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  quality: { type: String, required: true },
});

const CraftedMaterialSchema = new Schema({
  materialId: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
  materialType: { type: String, required: true },
  quantity: { type: Number, required: true },
  quality: { type: String, required: true },
});

const FireworkAttributesSchema = new Schema({
  launchHeight: { type: Number, required: true },
  explosionRadius: { type: Number, required: true },
  explosionDuration: { type: Number, required: true },
  particleCount: { type: Number, required: true },
  specialEffects: { type: [String], default: [] },
  specialEffectChances: { type: Schema.Types.Mixed, default: {} },
  overallScore: { type: Number, required: true, index: true },
  visualImpact: { type: Number, required: true },
  creativityScore: { type: Number, required: true },
  technicalScore: { type: Number, required: true },
});

const FireworkRecipeSchema = new Schema<IFireworkRecipe>(
  {
    name: { type: String, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description: { type: String, default: '' },
    materials: { type: [RecipeMaterialSchema], required: true },
    launchAngle: { type: Number, required: true, min: 30, max: 90 },
    shape: { type: String, required: true },
    primaryColor: { type: String, required: true, default: '#FF6B6B' },
    secondaryColor: { type: String, required: true, default: '#FFD93D' },
    isPublic: { type: Boolean, default: false },
    approvalStatus: { type: String, default: 'pending', index: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rarity: { type: String, required: true, index: true },
    uses: { type: Number, default: 0 },
  },
  { timestamps: true }
);

FireworkRecipeSchema.index({ createdBy: 1, approvalStatus: 1 });
FireworkRecipeSchema.index({ isPublic: 1, approvalStatus: 1, rarity: 1 });

const CraftedFireworkSchema = new Schema<ICraftedFirework>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipeId: { type: Schema.Types.ObjectId, ref: 'FireworkRecipe', required: true },
    recipeName: { type: String, required: true },
    materials: { type: [CraftedMaterialSchema], required: true },
    launchAngle: { type: Number, required: true },
    shape: { type: String, required: true },
    primaryColor: { type: String, required: true },
    secondaryColor: { type: String, required: true },
    attributes: { type: FireworkAttributesSchema, required: true },
    quality: { type: String, required: true, index: true },
    isCrit: { type: Boolean, default: false },
    craftedAt: { type: Date, default: Date.now, index: true },
    usedInTournament: { type: Schema.Types.ObjectId, ref: 'TournamentMatch' },
  },
  { timestamps: true }
);

CraftedFireworkSchema.index({ userId: 1, 'attributes.overallScore': -1 });
CraftedFireworkSchema.index({ userId: 1, usedInTournament: 1 });

export const FireworkRecipeModel = mongoose.model<IFireworkRecipe>('FireworkRecipe', FireworkRecipeSchema);
export const CraftedFireworkModel = mongoose.model<ICraftedFirework>('CraftedFirework', CraftedFireworkSchema);
