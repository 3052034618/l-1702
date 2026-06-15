import mongoose, { Document, Schema } from 'mongoose';
import { CraftmanRank, GuildRank } from '../types';

export interface IUser extends Document {
  username: string;
  password: string;
  nickname: string;
  avatar: string;
  level: number;
  exp: number;
  gold: number;
  gems: number;
  rank: CraftmanRank;
  skillLevel: number;
  totalFireworksCrafted: number;
  tournamentPoints: number;
  collectionScore: number;
  guildId?: mongoose.Types.ObjectId;
  guildRank?: GuildRank;
  mana: number;
  maxMana: number;
  dailyCraftCount: number;
  lastDailyReset: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, unique: true, index: true },
    password: { type: String, required: true },
    nickname: { type: String, required: true },
    avatar: { type: String, default: '🧙' },
    level: { type: Number, default: 1 },
    exp: { type: Number, default: 0 },
    gold: { type: Number, default: 1000 },
    gems: { type: Number, default: 0 },
    rank: { type: String, default: 'apprentice' },
    skillLevel: { type: Number, default: 1 },
    totalFireworksCrafted: { type: Number, default: 0 },
    tournamentPoints: { type: Number, default: 0, index: true },
    collectionScore: { type: Number, default: 0, index: true },
    guildId: { type: Schema.Types.ObjectId, ref: 'Guild', index: true },
    guildRank: { type: String },
    mana: { type: Number, default: 100 },
    maxMana: { type: Number, default: 100 },
    dailyCraftCount: { type: Number, default: 0 },
    lastDailyReset: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

UserSchema.index({ tournamentPoints: -1 });
UserSchema.index({ collectionScore: -1 });
UserSchema.index({ level: -1 });

export const UserModel = mongoose.model<IUser>('User', UserSchema);
