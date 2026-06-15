import mongoose, { Document, Schema } from 'mongoose';
import { MaterialQuality, MaterialType } from '../types';

export interface IMaterial extends Document {
  materialType: MaterialType;
  name: string;
  quality: MaterialQuality;
  qualityScore: number;
  currentPrice: number;
  description: string;
  icon: string;
}

export interface IUserMaterial extends Document {
  userId: mongoose.Types.ObjectId;
  materialId: mongoose.Types.ObjectId;
  materialType: MaterialType;
  quality: MaterialQuality;
  quantity: number;
}

const MaterialSchema = new Schema<IMaterial>(
  {
    materialType: { type: String, required: true, index: true },
    name: { type: String, required: true },
    quality: { type: String, required: true, index: true },
    qualityScore: { type: Number, required: true },
    currentPrice: { type: Number, required: true },
    description: { type: String, required: true },
    icon: { type: String, required: true },
  },
  { timestamps: true }
);

const UserMaterialSchema = new Schema<IUserMaterial>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    materialId: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
    materialType: { type: String, required: true, index: true },
    quality: { type: String, required: true, index: true },
    quantity: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

UserMaterialSchema.index({ userId: 1, materialType: 1, quality: 1 }, { unique: true });

export const MaterialModel = mongoose.model<IMaterial>('Material', MaterialSchema);
export const UserMaterialModel = mongoose.model<IUserMaterial>('UserMaterial', UserMaterialSchema);
