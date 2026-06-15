import mongoose, { Document, Schema } from 'mongoose';
import { GuildRank } from '../types';

export interface IGuild extends Document {
  name: string;
  description: string;
  emblem: string;
  leaderId: mongoose.Types.ObjectId;
  members: Array<{
    userId: mongoose.Types.ObjectId;
    username: string;
    avatar: string;
    rank: GuildRank;
    joinedAt: Date;
    contribution: number;
    weeklyContribution: number;
  }>;
  level: number;
  exp: number;
  gold: number;
  jointWorkshopLevel: number;
  fireworksStorageLevel: number;
  workshopBonuses: {
    successRateBonus: number;
    effectBonus: number;
    critChanceBonus: number;
  };
  weeklyContributionReset: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IGuildStorageItem extends Document {
  guildId: mongoose.Types.ObjectId;
  itemType: 'material' | 'blueprint' | 'crafted_firework';
  itemId: mongoose.Types.ObjectId;
  itemName: string;
  itemMaterialType?: string;
  itemQuality?: string;
  quantity: number;
  contributedBy: mongoose.Types.ObjectId;
  contributedAt: Date;
}

const MemberSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  avatar: { type: String, default: '🧙' },
  rank: { type: String, default: 'member' },
  joinedAt: { type: Date, default: Date.now },
  contribution: { type: Number, default: 0 },
  weeklyContribution: { type: Number, default: 0 },
});

const GuildSchema = new Schema<IGuild>(
  {
    name: { type: String, required: true, unique: true, index: true },
    description: { type: String, default: '' },
    emblem: { type: String, default: '🏰' },
    leaderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    members: { type: [MemberSchema], required: true },
    level: { type: Number, default: 1 },
    exp: { type: Number, default: 0 },
    gold: { type: Number, default: 0 },
    jointWorkshopLevel: { type: Number, default: 1 },
    fireworksStorageLevel: { type: Number, default: 1 },
    workshopBonuses: {
      successRateBonus: { type: Number, default: 0 },
      effectBonus: { type: Number, default: 0 },
      critChanceBonus: { type: Number, default: 0 },
    },
    weeklyContributionReset: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

GuildSchema.index({ level: -1, exp: -1 });

const GuildStorageItemSchema = new Schema<IGuildStorageItem>(
  {
    guildId: { type: Schema.Types.ObjectId, ref: 'Guild', required: true, index: true },
    itemType: { type: String, required: true },
    itemId: { type: Schema.Types.ObjectId, required: true },
    itemName: { type: String, required: true },
    itemMaterialType: { type: String, index: true },
    itemQuality: { type: String, index: true },
    quantity: { type: Number, required: true, min: 0 },
    contributedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contributedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

GuildStorageItemSchema.index({ guildId: 1, itemType: 1, itemMaterialType: 1 });

export const GuildModel = mongoose.model<IGuild>('Guild', GuildSchema);
export const GuildStorageItemModel = mongoose.model<IGuildStorageItem>('GuildStorageItem', GuildStorageItemSchema);
