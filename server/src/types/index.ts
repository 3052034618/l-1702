export type MaterialQuality = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type MaterialType = 'magic_powder' | 'stardust' | 'mana_crystal' | 'fire_core' | 'thunder_stone' | 'dream_dust';

export type SpecialEffectType = 
  | 'meteor_shower'
  | 'rainbow_ring'
  | 'phoenix_feather'
  | 'dragon_roar'
  | 'aurora_borealis'
  | 'starfall';

export type FireworkShape = 
  | 'sphere'
  | 'willow'
  | 'ring'
  | 'heart'
  | 'star'
  | 'cascade'
  | 'flower';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'windy' | 'fog' | 'snow';

export type CraftmanRank = 
  | 'apprentice'
  | 'journeyman'
  | 'artisan'
  | 'master'
  | 'grandmaster'
  | 'chief';

export type TournamentStatus = 
  | 'registration'
  | 'matching'
  | 'in_progress'
  | 'finished';

export type GuildRank = 'member' | 'officer' | 'leader';

export type TradeStatus = 'listed' | 'sold' | 'cancelled' | 'expired';

export type ReportType = 'weekly' | 'monthly';

export interface UserInfo {
  id: string;
  username: string;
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
  guildId?: string;
  guildRank?: GuildRank;
  createdAt: Date;
}

export interface Material {
  id: string;
  name: MaterialType;
  displayName: string;
  description: string;
  quality: MaterialQuality;
  qualityScore: number;
  basePrice: number;
  icon: string;
}

export interface UserMaterial {
  userId: string;
  materialId: string;
  quantity: number;
}

export interface FireworkRecipe {
  id: string;
  name: string;
  createdBy: string;
  description: string;
  materials: Array<{
    materialId: string;
    materialType: MaterialType;
    order: number;
    quantity: number;
  }>;
  launchAngle: number;
  shape: FireworkShape;
  primaryColor: string;
  secondaryColor: string;
  isPublic: boolean;
  isApproved: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  createdAt: Date;
  rarity: MaterialQuality;
}

export interface FireworkAttributes {
  launchHeight: number;
  explosionRadius: number;
  explosionDuration: number;
  particleCount: number;
  specialEffects: SpecialEffectType[];
  specialEffectChances: Record<SpecialEffectType, number>;
  overallScore: number;
  visualImpact: number;
  creativityScore: number;
  technicalScore: number;
}

export interface CraftedFirework {
  id: string;
  userId: string;
  recipeId: string;
  recipeName: string;
  materials: Array<{ materialId: string; quantity: number }>;
  attributes: FireworkAttributes;
  quality: MaterialQuality;
  isCrit: boolean;
  craftedAt: Date;
  usedInTournament?: string;
}

export interface TournamentMatch {
  id: string;
  tournamentId: string;
  round: number;
  player1: {
    userId: string;
    username: string;
    firework?: CraftedFirework;
    score: number;
    cheers: number;
    skillsUsed: SkillType[];
  };
  player2: {
    userId: string;
    username: string;
    firework?: CraftedFirework;
    score: number;
    cheers: number;
    skillsUsed: SkillType[];
  };
  weather: WeatherType;
  weatherModifier: number;
  jury: Array<{ name: string; score: number; comment: string }>;
  status: 'waiting' | 'launching' | 'exploding' | 'scoring' | 'finished';
  winner?: string;
  startedAt?: Date;
  finishedAt?: Date;
  liveEvents: LiveEvent[];
}

export type SkillType = 'speed_boost' | 'direction_alter' | 'cheer_burst' | 'defense_shield';

export interface LiveEvent {
  id: string;
  timestamp: number;
  type: 'launch' | 'explosion' | 'skill' | 'weather' | 'jury' | 'cheer';
  playerId?: string;
  data: Record<string, any>;
}

export interface TradeListing {
  id: string;
  sellerId: string;
  sellerName: string;
  itemType: 'material' | 'recipe' | 'blueprint';
  itemId: string;
  itemName: string;
  itemQuality?: MaterialQuality;
  quantity: number;
  price: number;
  suggestedPriceMin: number;
  suggestedPriceMax: number;
  status: TradeStatus;
  buyerId?: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface Guild {
  id: string;
  name: string;
  description: string;
  emblem: string;
  leaderId: string;
  members: Array<{
    userId: string;
    username: string;
    rank: GuildRank;
    joinedAt: Date;
    contribution: number;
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
  createdAt: Date;
}

export interface IndustryReport {
  id: string;
  period: ReportType;
  startDate: Date;
  endDate: Date;
  materialUsage: Record<MaterialType, { total: number; byQuality: Record<MaterialQuality, number> }>;
  tournamentScores: Array<{ day: string; avgScore: number; maxScore: number }>;
  priceTrends: Array<{ day: string; prices: Record<string, number> }>;
  topCrafters: Array<{ userId: string; username: string; score: number }>;
  topTournaments: Array<{ matchId: string; maxScore: number; playerNames: string[] }>;
  generatedAt: Date;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar: string;
  value: number;
  previousRank?: number;
}

export type LeaderboardType = 'collection' | 'tournament' | 'guild';

export interface Announcement {
  id: string;
  type: 'trade' | 'tournament' | 'festival' | 'system';
  title: string;
  content: string;
  data?: Record<string, any>;
  timestamp: Date;
}

export interface FestivalEvent {
  id: string;
  name: string;
  type: 'firework_festival';
  startTime: Date;
  endTime: Date;
  effects: {
    critRateBonus: number;
    goldBonus: number;
    expBonus: number;
  };
  triggeredBy?: {
    type: 'trade';
    tradeId: string;
  };
  isActive: boolean;
}
