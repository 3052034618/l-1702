import dotenv from 'dotenv';
import { MaterialQuality, MaterialType } from '../types';

dotenv.config();

export const CONFIG = {
  PORT: parseInt(process.env.PORT || '3001', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/firework_world',
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-key-change-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  RATE_LIMIT: {
    windowMs: 15 * 60 * 1000,
    max: 1000,
  },
};

export const MATERIAL_CONFIG: Record<MaterialType, {
  displayName: string;
  description: string;
  basePrice: number;
  icon: string;
  baseProperties: {
    launchHeight: number;
    explosionRadius: number;
    specialEffectBonus: number;
    particleDensity: number;
  };
}> = {
  magic_powder: {
    displayName: '魔法火药',
    description: '基础能量材料，决定烟花升空高度',
    basePrice: 10,
    icon: '🔥',
    baseProperties: { launchHeight: 20, explosionRadius: 5, specialEffectBonus: 0, particleDensity: 1 },
  },
  stardust: {
    displayName: '星光粉',
    description: '赋予烟花璀璨星光，提升视觉效果',
    basePrice: 25,
    icon: '✨',
    baseProperties: { launchHeight: 0, explosionRadius: 10, specialEffectBonus: 0.05, particleDensity: 2 },
  },
  mana_crystal: {
    displayName: '魔力结晶',
    description: '稀有材料，大幅提升特效触发概率',
    basePrice: 80,
    icon: '💎',
    baseProperties: { launchHeight: 5, explosionRadius: 8, specialEffectBonus: 0.15, particleDensity: 3 },
  },
  fire_core: {
    displayName: '烈焰核心',
    description: '增加爆炸半径和持久度',
    basePrice: 45,
    icon: '⚡',
    baseProperties: { launchHeight: 10, explosionRadius: 20, specialEffectBonus: 0.02, particleDensity: 2 },
  },
  thunder_stone: {
    displayName: '雷霆石',
    description: '加速升空并增加震撼效果',
    basePrice: 60,
    icon: '🌩️',
    baseProperties: { launchHeight: 35, explosionRadius: 5, specialEffectBonus: 0.08, particleDensity: 1 },
  },
  dream_dust: {
    displayName: '梦幻之尘',
    description: '最稀有材料，解锁传说特效',
    basePrice: 200,
    icon: '🌈',
    baseProperties: { launchHeight: 15, explosionRadius: 25, specialEffectBonus: 0.3, particleDensity: 4 },
  },
};

export const QUALITY_CONFIG: Record<MaterialQuality, {
  multiplier: number;
  minScore: number;
  maxScore: number;
  color: string;
  label: string;
}> = {
  common: { multiplier: 1, minScore: 0, maxScore: 40, color: '#9CA3AF', label: '普通' },
  uncommon: { multiplier: 1.3, minScore: 40, maxScore: 55, color: '#10B981', label: '精良' },
  rare: { multiplier: 1.7, minScore: 55, maxScore: 70, color: '#3B82F6', label: '稀有' },
  epic: { multiplier: 2.2, minScore: 70, maxScore: 85, color: '#8B5CF6', label: '史诗' },
  legendary: { multiplier: 3, minScore: 85, maxScore: 100, color: '#F59E0B', label: '传说' },
};

export const SHAPE_CONFIG: Record<string, {
  name: string;
  icon: string;
  particlePattern: string;
  scoreMultiplier: number;
  unlockLevel: number;
}> = {
  sphere: { name: '球形', icon: '⚫', particlePattern: 'radial', scoreMultiplier: 1, unlockLevel: 1 },
  willow: { name: '柳树', icon: '🌳', particlePattern: 'cascade', scoreMultiplier: 1.1, unlockLevel: 3 },
  ring: { name: '环形', icon: '⭕', particlePattern: 'ring', scoreMultiplier: 1.15, unlockLevel: 5 },
  heart: { name: '心形', icon: '❤️', particlePattern: 'heart', scoreMultiplier: 1.2, unlockLevel: 8 },
  star: { name: '星形', icon: '⭐', particlePattern: 'star', scoreMultiplier: 1.25, unlockLevel: 10 },
  cascade: { name: '瀑布', icon: '💧', particlePattern: 'fountain', scoreMultiplier: 1.3, unlockLevel: 15 },
  flower: { name: '花朵', icon: '🌸', particlePattern: 'flower', scoreMultiplier: 1.4, unlockLevel: 20 },
};

export const SPECIAL_EFFECT_CONFIG: Record<string, {
  name: string;
  description: string;
  icon: string;
  baseChance: number;
  scoreBonus: number;
  visualScore: number;
}> = {
  meteor_shower: { name: '流星雨', description: '绽放后洒落无数火星', icon: '☄️', baseChance: 0.15, scoreBonus: 10, visualScore: 15 },
  rainbow_ring: { name: '彩虹环', description: '形成彩色光环环绕', icon: '🌈', baseChance: 0.12, scoreBonus: 12, visualScore: 18 },
  phoenix_feather: { name: '凤凰羽', description: '如凤凰羽翼般绽放', icon: '🦅', baseChance: 0.08, scoreBonus: 15, visualScore: 22 },
  dragon_roar: { name: '龙吟', description: '伴随震撼的龙形效果', icon: '🐉', baseChance: 0.05, scoreBonus: 20, visualScore: 28 },
  aurora_borealis: { name: '极光', description: '北极光般的梦幻效果', icon: '🌌', baseChance: 0.04, scoreBonus: 25, visualScore: 32 },
  starfall: { name: '星辰陨落', description: '漫天星辰从天而降', icon: '🌟', baseChance: 0.03, scoreBonus: 30, visualScore: 40 },
};

export const WEATHER_CONFIG: Record<string, {
  name: string;
  icon: string;
  heightModifier: number;
  radiusModifier: number;
  effectChanceModifier: number;
  cheerModifier: number;
  description: string;
}> = {
  clear: { name: '晴天', icon: '☀️', heightModifier: 1, radiusModifier: 1, effectChanceModifier: 1, cheerModifier: 1, description: '完美的烟花天气' },
  cloudy: { name: '多云', icon: '⛅', heightModifier: 0.95, radiusModifier: 0.95, effectChanceModifier: 0.95, cheerModifier: 0.95, description: '稍有影响但尚可' },
  rain: { name: '雨天', icon: '🌧️', heightModifier: 0.75, radiusModifier: 0.7, effectChanceModifier: 0.8, cheerModifier: 0.7, description: '雨水会降低烟花效果' },
  windy: { name: '大风', icon: '💨', heightModifier: 0.85, radiusModifier: 1.1, effectChanceModifier: 0.9, cheerModifier: 0.85, description: '风会改变烟花轨迹' },
  fog: { name: '大雾', icon: '🌫️', heightModifier: 0.7, radiusModifier: 0.8, effectChanceModifier: 0.75, cheerModifier: 0.6, description: '能见度降低，效果减弱' },
  snow: { name: '雪天', icon: '❄️', heightModifier: 0.8, radiusModifier: 0.85, effectChanceModifier: 0.85, cheerModifier: 0.8, description: '雪花与烟花交相辉映' },
};

export const SKILL_CONFIG: Record<string, {
  name: string;
  icon: string;
  description: string;
  cooldown: number;
  manaCost: number;
  effects: Record<string, number>;
}> = {
  speed_boost: {
    name: '加速升空',
    icon: '🚀',
    description: '使对手烟花升空速度增加，提前绽放降低高度',
    cooldown: 30,
    manaCost: 20,
    effects: { opponentHeightReduction: 0.3, opponentPrematureExplosion: 0.5 },
  },
  direction_alter: {
    name: '变向扩散',
    icon: '🧭',
    description: '干扰对手烟花绽放方向，减小爆炸半径',
    cooldown: 25,
    manaCost: 15,
    effects: { opponentRadiusReduction: 0.35, opponentSpreadBonus: 0 },
  },
  cheer_burst: {
    name: '观众欢呼',
    icon: '📣',
    description: '立即获得大量观众喝彩值',
    cooldown: 20,
    manaCost: 25,
    effects: { selfCheerBonus: 200 },
  },
  defense_shield: {
    name: '魔力护盾',
    icon: '🛡️',
    description: '抵御下一次对手的技能干扰',
    cooldown: 45,
    manaCost: 35,
    effects: { nextSkillBlockChance: 1 },
  },
};

export const JUDGE_CONFIG = [
  {
    id: 'star_master',
    name: '烟花大师·星辰',
    avatar: '🌟',
    title: '首席评审',
    bias: { visual: 1.2, creativity: 1.0, technical: 0.9 },
    description: '追求极致视觉效果的评审大师',
    scoreMultiplier: 1.0,
  },
  {
    id: 'rainbow_scholar',
    name: '色彩学家·虹光',
    avatar: '🎨',
    title: '资深评审',
    bias: { visual: 1.1, creativity: 1.2, technical: 0.8 },
    description: '注重创意和色彩的艺术评审',
    scoreMultiplier: 1.0,
  },
  {
    id: 'iron_engraver',
    name: '工程师·铸匠',
    avatar: '⚙️',
    title: '技术评审',
    bias: { visual: 0.8, creativity: 0.9, technical: 1.3 },
    description: '严谨的技术派评审专家',
    scoreMultiplier: 1.0,
  },
];

export const RANK_EXP_REQUIREMENTS: Record<string, number> = {
  apprentice: 0,
  journeyman: 500,
  artisan: 2000,
  master: 8000,
  grandmaster: 25000,
  chief: 80000,
};

export const TOURNAMENT_CONFIG = {
  dailyStartHour: 18,
  dailyEndHour: 23,
  registrationDuration: 30 * 60 * 1000,
  matchTimeout: 5 * 60 * 1000,
  baseEntryFee: 50,
  rewards: {
    winner: { points: 100, gold: 200, blueprintChance: 0.3 },
    runnerUp: { points: 50, gold: 100, blueprintChance: 0.1 },
    participant: { points: 10, gold: 20, blueprintChance: 0 },
  },
};

export const FESTIVAL_CONFIG = {
  minTradeValue: 5000,
  duration: 2 * 60 * 60 * 1000,
  effects: {
    critRateBonus: 0.15,
    goldBonus: 0.2,
    expBonus: 0.3,
  },
};

export const GUILD_CONFIG = {
  maxMembers: 50,
  baseGold: 1000,
  upgradeCosts: {
    jointWorkshop: (level: number) => Math.floor(1000 * Math.pow(1.8, level)),
    fireworksStorage: (level: number) => Math.floor(800 * Math.pow(1.7, level)),
  },
  bonuses: {
    successRatePerLevel: 0.02,
    effectPerLevel: 0.03,
    critPerLevel: 0.01,
  },
};
