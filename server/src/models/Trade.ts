import mongoose, { Document, Schema } from 'mongoose';
import { TradeStatus, MaterialQuality } from '../types';

export interface ITradeListing extends Document {
  sellerId: mongoose.Types.ObjectId;
  sellerName: string;
  itemType: 'material' | 'recipe' | 'blueprint';
  itemId: mongoose.Types.ObjectId;
  itemName: string;
  itemMaterialType?: string;
  itemQuality?: MaterialQuality;
  itemIcon?: string;
  qualityLevel?: number;
  totalPrice?: number;
  quantity: number;
  price: number;
  suggestedPriceMin: number;
  suggestedPriceMax: number;
  status: TradeStatus;
  buyerId?: mongoose.Types.ObjectId;
  buyerName?: string;
  soldAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITradeHistory extends Document {
  itemType: 'material' | 'recipe' | 'blueprint';
  itemMaterialType?: string;
  itemQuality?: MaterialQuality;
  itemName: string;
  price: number;
  quantity: number;
  sellerId: mongoose.Types.ObjectId;
  buyerId: mongoose.Types.ObjectId;
  tradeDate: Date;
}

export interface IBlueprint extends Document {
  id: string;
  name: string;
  rarity: MaterialQuality;
  description: string;
  recipeTemplate: {
    materials: Array<{ materialType: string; minQuantity: number; maxQuantity: number }>;
    shape: string;
    specialEffects: string[];
    bonusScore: number;
  };
  ownerId?: mongoose.Types.ObjectId;
  isTradeable: boolean;
  createdAt: Date;
}

const TradeListingSchema = new Schema<ITradeListing>(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sellerName: { type: String, required: true },
    itemType: { type: String, required: true, index: true },
    itemId: { type: Schema.Types.ObjectId, required: true },
    itemName: { type: String, required: true },
    itemMaterialType: { type: String, index: true },
    itemQuality: { type: String, index: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 1 },
    suggestedPriceMin: { type: Number, required: true },
    suggestedPriceMax: { type: Number, required: true },
    status: { type: String, default: 'listed', index: true },
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    buyerName: { type: String },
    soldAt: Date,
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

TradeListingSchema.index({ status: 1, itemType: 1, itemMaterialType: 1, createdAt: -1 });
TradeListingSchema.index({ price: 1 });

const TradeHistorySchema = new Schema<ITradeHistory>(
  {
    itemType: { type: String, required: true, index: true },
    itemMaterialType: { type: String, index: true },
    itemQuality: { type: String, index: true },
    itemName: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tradeDate: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

TradeHistorySchema.index({ tradeDate: -1, itemMaterialType: 1, itemQuality: 1 });

const BlueprintSchema = new Schema<IBlueprint>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    rarity: { type: String, required: true, index: true },
    description: { type: String, default: '' },
    recipeTemplate: {
      materials: [
        {
          materialType: { type: String, required: true },
          minQuantity: { type: Number, required: true },
          maxQuantity: { type: Number, required: true },
        },
      ],
      shape: { type: String, required: true },
      specialEffects: { type: [String], default: [] },
      bonusScore: { type: Number, default: 0 },
    },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    isTradeable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TradeListingModel = mongoose.model<ITradeListing>('TradeListing', TradeListingSchema);
export const TradeHistoryModel = mongoose.model<ITradeHistory>('TradeHistory', TradeHistorySchema);
export const BlueprintModel = mongoose.model<IBlueprint>('Blueprint', BlueprintSchema);
