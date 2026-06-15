export interface User {
  _id: string;
  username: string;
  email: string;
  avatar?: string;
  level: number;
  exp: number;
  artisanRank: number;
  tournamentPoints: number;
  collectionScore: number;
  coins: number;
  guildId?: string;
  guildRole?: string;
  inventory: MaterialInventory[];
  createdAt: string;
}

export interface MaterialInventory {
  materialId: string;
  materialName: string;
  quantity: number;
  quality: number;
}

export interface MaterialConfig {
  id: string;
  name: string;
  icon: string;
  description: string;
  baseWeight: number;
  basePower: number;
  baseColor: string;
  baseHeight: number;
  baseRadius: number;
  baseParticles: number;
  rarity: number;
}

export interface RecipeMaterial {
  materialId: string;
  materialName: string;
  quality: number;
  order: number;
  quantity: number;
}

export interface FireworkAttributes {
  launchHeight: number;
  burstRadius: number;
  particleCount: number;
  visualScore: number;
  colorScore: number;
  shapeScore: number;
  creativityScore: number;
  totalScore: number;
  primaryColor: string;
  secondaryColor: string;
  shape: string;
  specialEffects: string[];
}

export interface Firework {
  _id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  description: string;
  recipeMaterials: RecipeMaterial[];
  launchAngle: number;
  shape: string;
  attributes: FireworkAttributes;
  isPublic: boolean;
  isApproved: boolean;
  rarity: number;
  createdAt: string;
}

export interface Tournament {
  _id: string;
  date: string;
  status: 'pending' | 'matching' | 'in-progress' | 'completed';
  matches: Match[];
}

export interface Match {
  _id: string;
  players: MatchPlayer[];
  jury: JuryMember[];
  weather: string;
  phase: 'waiting' | 'launching' | 'bursting' | 'scoring' | 'finished';
  events: MatchEvent[];
  startTime?: string;
  winnerId?: string;
}

export interface MatchPlayer {
  userId: string;
  username: string;
  fireworkId?: string;
  firework?: Firework;
  audienceCheer: number;
  juryScore: number;
  totalScore: number;
  rank: number;
  skillsUsed: string[];
}

export interface JuryMember {
  id: string;
  name: string;
  avatar: string;
  preferences: string[];
  style: string;
}

export interface MatchEvent {
  timestamp: number;
  type: string;
  data: any;
}

export interface Skill {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: 'attack' | 'buff' | 'defense';
  cooldown: number;
}

export interface TradeListing {
  _id: string;
  sellerId: string;
  sellerName: string;
  itemType: 'material' | 'blueprint';
  itemId: string;
  itemName: string;
  itemIcon?: string;
  quantity: number;
  quality?: number;
  price: number;
  totalPrice: number;
  createdAt: string;
  expiresAt: string;
}

export interface PriceSuggestion {
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  suggestedMin: number;
  suggestedMax: number;
  last24hVolume: number;
  trend: number;
}

export interface Guild {
  _id: string;
  name: string;
  description: string;
  leaderId: string;
  leaderName: string;
  members: GuildMember[];
  level: number;
  coins: number;
  materials: Record<string, number>;
  workshopLevel: number;
  warehouseLevel: number;
  workshopBonus: {
    heightBonus: number;
    radiusBonus: number;
    successRateBonus: number;
  };
  warehouseCapacity: number;
  createdAt: string;
}

export interface GuildMember {
  userId: string;
  username: string;
  role: 'leader' | 'officer' | 'member';
  joinedAt: string;
  contribution: {
    coins: number;
    materials: Record<string, number>;
    tournaments: number;
  };
}

export interface IndustryReport {
  period: string;
  generatedAt: string;
  overview: {
    totalCrafted: number;
    totalTournaments: number;
    totalTrades: number;
    tradeVolume: number;
  };
  materialUsage: Array<{ materialId: string; name: string; usageCount: number; percentage: number }>;
  tournamentScores: Array<{ day: string; avgScore: number; maxScore: number }>;
  priceTrends: Array<{ itemId: string; name: string; history: Array<{ date: string; price: number }> }>;
  topArtisans: Array<{ userId: string; username: string; score: number; crafted: number }>;
  topTournaments: Array<{ matchId: string; players: string[]; scores: number[] }>;
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  value: number;
  rank: number;
  change?: number;
}

export interface FestivalEvent {
  isActive: boolean;
  triggeredBy?: string;
  expiresAt?: string;
  critRateBonus: number;
  totalTrades: number;
}

export interface Announcement {
  id: string;
  type: 'festival' | 'trade' | 'tournament' | 'system';
  title: string;
  message: string;
  timestamp: number;
}

export interface WeatherEffect {
  id: string;
  name: string;
  icon: string;
  description: string;
  heightModifier: number;
  radiusModifier: number;
  visualModifier: number;
}

export interface QualityConfig {
  level: number;
  name: string;
  icon: string;
  multiplier: number;
  color: string;
}
