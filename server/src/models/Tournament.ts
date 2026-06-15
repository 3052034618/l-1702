import mongoose, { Document, Schema } from 'mongoose';
import { TournamentStatus, WeatherType, SkillType, LiveEvent } from '../types';

export interface ITournamentMatch extends Document {
  tournamentId: string;
  round: number;
  player1: {
    userId: mongoose.Types.ObjectId;
    username: string;
    avatar: string;
    fireworkId?: mongoose.Types.ObjectId;
    fireworkAttributes?: any;
    score: number;
    cheers: number;
    skillsUsed: SkillType[];
    shieldActive: boolean;
  };
  player2: {
    userId: mongoose.Types.ObjectId;
    username: string;
    avatar: string;
    fireworkId?: mongoose.Types.ObjectId;
    fireworkAttributes?: any;
    score: number;
    cheers: number;
    skillsUsed: SkillType[];
    shieldActive: boolean;
  };
  weather: WeatherType;
  weatherModifier: number;
  jury: Array<{ name: string; score: number; comment: string }>;
  status: 'waiting' | 'launching' | 'exploding' | 'scoring' | 'finished';
  winner?: mongoose.Types.ObjectId;
  startedAt?: Date;
  finishedAt?: Date;
  liveEvents: LiveEvent[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ITournament extends Document {
  id: string;
  date: Date;
  status: TournamentStatus;
  startHour: number;
  endHour: number;
  registeredPlayers: Array<{
    userId: mongoose.Types.ObjectId;
    username: string;
    avatar: string;
    avgScore: number;
    points: number;
    registeredAt: Date;
  }>;
  matches: mongoose.Types.ObjectId[];
  winners: Array<{
    userId: mongoose.Types.ObjectId;
    username: string;
    avatar: string;
    matchesWon: number;
    totalScore: number;
  }>;
  prizesDistributed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PlayerSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  avatar: { type: String, default: '🧙' },
  fireworkId: { type: Schema.Types.ObjectId, ref: 'CraftedFirework' },
  fireworkAttributes: Schema.Types.Mixed,
  score: { type: Number, default: 0 },
  cheers: { type: Number, default: 0 },
  skillsUsed: { type: [String], default: [] },
  shieldActive: { type: Boolean, default: false },
});

const JurySchema = new Schema({
  name: { type: String, required: true },
  score: { type: Number, required: true },
  comment: { type: String, default: '' },
});

const LiveEventSchema = new Schema({
  id: { type: String, required: true },
  timestamp: { type: Number, required: true },
  type: { type: String, required: true },
  playerId: { type: Schema.Types.ObjectId },
  data: Schema.Types.Mixed,
});

const TournamentMatchSchema = new Schema<ITournamentMatch>(
  {
    tournamentId: { type: String, required: true, index: true },
    round: { type: Number, required: true },
    player1: { type: PlayerSchema, required: true },
    player2: { type: PlayerSchema, required: true },
    weather: { type: String, default: 'clear' },
    weatherModifier: { type: Number, default: 1 },
    jury: { type: [JurySchema], default: [] },
    status: { type: String, default: 'waiting', index: true },
    winner: { type: Schema.Types.ObjectId, ref: 'User' },
    startedAt: Date,
    finishedAt: Date,
    liveEvents: { type: [LiveEventSchema], default: [] },
  },
  { timestamps: true }
);

TournamentMatchSchema.index({ status: 1, updatedAt: -1 });
TournamentMatchSchema.index({ 'player1.userId': 1, 'player2.userId': 1 });

const RegisteredPlayerSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  avatar: { type: String, default: '🧙' },
  avgScore: { type: Number, default: 0 },
  points: { type: Number, default: 0 },
  registeredAt: { type: Date, default: Date.now },
});

const WinnerSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  avatar: { type: String, default: '🧙' },
  matchesWon: { type: Number, default: 0 },
  totalScore: { type: Number, default: 0 },
});

const TournamentSchema = new Schema<ITournament>(
  {
    id: { type: String, required: true, unique: true, index: true },
    date: { type: Date, required: true, index: true },
    status: { type: String, default: 'registration', index: true },
    startHour: { type: Number, required: true },
    endHour: { type: Number, required: true },
    registeredPlayers: { type: [RegisteredPlayerSchema], default: [] },
    matches: [{ type: Schema.Types.ObjectId, ref: 'TournamentMatch' }],
    winners: { type: [WinnerSchema], default: [] },
    prizesDistributed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const TournamentMatchModel = mongoose.model<ITournamentMatch>('TournamentMatch', TournamentMatchSchema);
export const TournamentModel = mongoose.model<ITournament>('Tournament', TournamentSchema);
