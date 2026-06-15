import { Request, Response, NextFunction } from 'express';

const MOCK_USER = {
  _id: 'mock-user-001',
  username: '焰火大师',
  email: 'mock@firework.com',
  avatar: '🎆',
  level: 15,
  exp: 12500,
  artisanRank: 3,
  tournamentPoints: 3200,
  collectionScore: 1800,
  coins: 128000,
  guildId: 'mock-guild-001',
  guildRole: 'member',
  inventory: [
    { materialId: 'magic_powder', materialName: '魔法火药', quantity: 500, quality: 3 },
    { materialId: 'star_dust', materialName: '星光粉', quantity: 300, quality: 3 },
    { materialId: 'mana_crystal', materialName: '魔力结晶', quantity: 150, quality: 2 },
    { materialId: 'dragon_scale', materialName: '龙鳞碎片', quantity: 50, quality: 4 },
    { materialId: 'phoenix_feather', materialName: '凤凰羽毛', quantity: 30, quality: 5 },
  ],
  createdAt: new Date().toISOString(),
};

const MOCK_LISTINGS = [
  {
    id: 'listing-001',
    itemId: 'magic_powder',
    itemName: '魔法火药',
    itemType: 'material',
    itemIcon: '🔥',
    quantity: 100,
    quality: 3,
    qualityLevel: 3,
    unitPrice: 15,
    totalPrice: 1500,
    sellerId: 'seller-001',
    sellerName: '星光工匠',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'listing-002',
    itemId: 'star_dust',
    itemName: '星光粉',
    itemType: 'material',
    itemIcon: '✨',
    quantity: 50,
    quality: 4,
    qualityLevel: 4,
    unitPrice: 35,
    totalPrice: 1750,
    sellerId: 'seller-002',
    sellerName: '月影大师',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'listing-003',
    itemId: 'mana_crystal',
    itemName: '魔力结晶',
    itemType: 'material',
    itemIcon: '💎',
    quantity: 30,
    quality: 5,
    qualityLevel: 5,
    unitPrice: 80,
    totalPrice: 2400,
    sellerId: 'seller-003',
    sellerName: '紫晶守护者',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
  },
];

const MOCK_FIREWORKS = [
  {
    _id: 'firework-001',
    name: '星辰之舞',
    description: '融合星光粉与魔力结晶的优雅作品',
    materials: [
      { materialId: 'magic_powder', quantity: 20, quality: 3 },
      { materialId: 'star_dust', quantity: 15, quality: 3 },
      { materialId: 'mana_crystal', quantity: 10, quality: 2 },
    ],
    attributes: {
      launchHeight: 150,
      burstRadius: 80,
      particleCount: 500,
      visualScore: 85,
      colorScore: 90,
      shapeScore: 80,
      totalScore: 85,
    },
    specialEffects: [
      { id: 'sparkle_trail', type: 'sparkle', name: '闪耀拖尾', icon: '✨', chance: 75 },
    ],
    quality: 3,
    qualityLevel: 3,
    shape: 'sphere',
    angle: 45,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

const MOCK_MATCH = {
  id: 'match-001',
  matchId: 'match-001',
  type: 'ranked',
  mode: '1v1',
  status: 'in_progress',
  phase: 'waiting',
  stage: 'round1',
  currentRound: 1,
  totalRounds: 3,
  weather: {
    id: 'clear_sky',
    name: '晴朗星空',
    icon: '☀️',
    description: '完美的烟花绽放天气',
    scoreMultiplier: 1.0,
  },
  judges: [
    { id: 'star_master', name: '星辰大师', icon: '⭐', specialty: '视觉效果', bias: 0.1 },
    { id: 'rainbow_scholar', name: '彩虹学者', icon: '🌈', specialty: '色彩搭配', bias: 0.05 },
    { id: 'iron_engraver', name: '铸铁师', icon: '⚙️', specialty: '工艺技术', bias: -0.05 },
  ],
  jury: [
    { id: 'star_master', name: '星辰大师', icon: '⭐', specialty: '视觉效果' },
    { id: 'rainbow_scholar', name: '彩虹学者', icon: '🌈', specialty: '色彩搭配' },
    { id: 'iron_engraver', name: '铸铁师', icon: '⚙️', specialty: '工艺技术' },
  ],
  participants: [
    {
      playerId: 'mock-user-001',
      username: '焰火大师',
      avatar: '🎆',
      score: 0,
      totalScore: 0,
      fireworks: [],
    },
    {
      playerId: 'opponent-001',
      username: '烈焰挑战者',
      avatar: '🔥',
      score: 0,
      totalScore: 0,
      fireworks: [],
    },
  ],
  players: [
    {
      id: 'mock-user-001',
      username: '焰火大师',
      avatar: '🎆',
      score: 0,
      totalScore: 0,
    },
    {
      id: 'opponent-001',
      username: '烈焰挑战者',
      avatar: '🔥',
      score: 0,
      totalScore: 0,
    },
  ],
  winner: null,
  winnerUsername: null,
  winnerScore: 0,
  createdAt: new Date(Date.now() - 300000).toISOString(),
};

const MOCK_MATCH_EVENTS = [
  { id: 'event-001', type: 'system', message: '比赛开始！选手准备入场', timestamp: new Date(Date.now() - 300000).toISOString(), playerId: null, data: {} },
  { id: 'event-002', type: 'info', message: '今日天气：晴朗星空，评分加成 +0%', timestamp: new Date(Date.now() - 280000).toISOString(), playerId: null, data: {} },
  { id: 'event-003', type: 'player_join', message: '焰火大师 加入比赛', timestamp: new Date(Date.now() - 250000).toISOString(), playerId: 'mock-user-001', data: {} },
  { id: 'event-004', type: 'player_join', message: '烈焰挑战者 加入比赛', timestamp: new Date(Date.now() - 240000).toISOString(), playerId: 'opponent-001', data: {} },
];

const MOCK_REPORT = {
  overview: {
    totalFireworks: 15234,
    totalCrafted: 15234,
    totalMatches: 1256,
    totalTournaments: 1256,
    totalTrades: 8972,
    totalUsers: 3421,
    avgFireworkScore: 72.5,
    totalVolume: 2456000,
    tradeVolume: 2456000,
  },
  summary: {
    totalFireworks: 15234,
    totalMatches: 1256,
    totalTrades: 8972,
    totalUsers: 3421,
  },
  materialUsage: [
    { materialId: 'magic_powder', name: '魔法火药', usageCount: 8500, percentage: 85, icon: '🔥' },
    { materialId: 'star_dust', name: '星光粉', usageCount: 7200, percentage: 72, icon: '✨' },
    { materialId: 'mana_crystal', name: '魔力结晶', usageCount: 6500, percentage: 65, icon: '💎' },
    { materialId: 'flame_core', name: '烈焰核心', usageCount: 4500, percentage: 45, icon: '⚡' },
    { materialId: 'thunder_stone', name: '雷霆石', usageCount: 3800, percentage: 38, icon: '🌩️' },
    { materialId: 'dream_dust', name: '梦幻之尘', usageCount: 2800, percentage: 28, icon: '🌈' },
  ],
  materialUsageHeatmap: [
    { materialId: 'magic_powder', name: '魔法火药', usage: 85, icon: '🔥' },
    { materialId: 'star_dust', name: '星光粉', usage: 72, icon: '✨' },
    { materialId: 'mana_crystal', name: '魔力结晶', usage: 65, icon: '💎' },
    { materialId: 'flame_core', name: '烈焰核心', usage: 45, icon: '⚡' },
    { materialId: 'thunder_stone', name: '雷霆石', usage: 38, icon: '🌩️' },
    { materialId: 'dream_dust', name: '梦幻之尘', usage: 28, icon: '🌈' },
  ],
  tournamentScores: [
    { day: '周一', date: '周一', avgScore: 68, highScore: 92, maxScore: 92 },
    { day: '周二', date: '周二', avgScore: 71, highScore: 88, maxScore: 88 },
    { day: '周三', date: '周三', avgScore: 75, highScore: 95, maxScore: 95 },
    { day: '周四', date: '周四', avgScore: 70, highScore: 90, maxScore: 90 },
    { day: '周五', date: '周五', avgScore: 73, highScore: 94, maxScore: 94 },
    { day: '周六', date: '周六', avgScore: 78, highScore: 97, maxScore: 97 },
    { day: '周日', date: '周日', avgScore: 76, highScore: 93, maxScore: 93 },
  ],
  tournamentTrends: [
    { date: '周一', avgScore: 68, highScore: 92 },
    { date: '周二', avgScore: 71, highScore: 88 },
    { date: '周三', avgScore: 75, highScore: 95 },
    { date: '周四', avgScore: 70, highScore: 90 },
    { date: '周五', avgScore: 73, highScore: 94 },
    { date: '周六', avgScore: 78, highScore: 97 },
    { date: '周日', avgScore: 76, highScore: 93 },
  ],
  priceTrends: [
    { itemId: 'magic_powder', name: '魔法火药', history: [{ price: 12 }, { price: 14 }, { price: 13 }, { price: 15 }, { price: 16 }, { price: 14 }, { price: 15 }] },
    { itemId: 'star_dust', name: '星光粉', history: [{ price: 28 }, { price: 30 }, { price: 32 }, { price: 31 }, { price: 35 }, { price: 33 }, { price: 34 }] },
    { itemId: 'mana_crystal', name: '魔力结晶', history: [{ price: 65 }, { price: 68 }, { price: 70 }, { price: 72 }, { price: 75 }, { price: 73 }, { price: 78 }] },
  ],
  priceHistory: [
    { date: '周一', magic_powder: 12, star_dust: 28, mana_crystal: 65 },
    { date: '周二', magic_powder: 14, star_dust: 30, mana_crystal: 68 },
    { date: '周三', magic_powder: 13, star_dust: 32, mana_crystal: 70 },
    { date: '周四', magic_powder: 15, star_dust: 31, mana_crystal: 72 },
    { date: '周五', magic_powder: 16, star_dust: 35, mana_crystal: 75 },
    { date: '周六', magic_powder: 14, star_dust: 33, mana_crystal: 73 },
    { date: '周日', magic_powder: 15, star_dust: 34, mana_crystal: 78 },
  ],
  topArtisans: [
    { userId: 'user-1', username: '星辰之主', score: 9850, crafted: 256, level: 50, avatar: '⭐' },
    { userId: 'user-2', username: '烈焰女王', score: 9120, crafted: 198, level: 48, avatar: '🔥' },
    { userId: 'user-3', username: '紫晶大师', score: 8750, crafted: 175, level: 46, avatar: '💎' },
    { userId: 'user-4', username: '彩虹术士', score: 8200, crafted: 142, level: 44, avatar: '🌈' },
    { userId: 'user-5', username: '雷霆铁匠', score: 7800, crafted: 128, level: 42, avatar: '⚡' },
  ],
  topCrafters: [
    { rank: 1, username: '星辰之主', score: 9850, level: 50, avatar: '⭐' },
    { rank: 2, username: '烈焰女王', score: 9120, level: 48, avatar: '🔥' },
    { rank: 3, username: '紫晶大师', score: 8750, level: 46, avatar: '💎' },
  ],
  topTournaments: [
    { matchId: 'match-101', players: ['星辰之主', '烈焰女王'], scores: [95, 88] },
    { matchId: 'match-102', players: ['紫晶大师', '彩虹术士'], scores: [92, 90] },
    { matchId: 'match-103', players: ['雷霆铁匠', '月影刺客'], scores: [87, 85] },
  ],
  radarData: {
    creativity: 75,
    technique: 82,
    beauty: 78,
    rarity: 65,
    popularity: 70,
    innovation: 72,
    visual: 75,
    color: 82,
    shape: 78,
    height: 70,
    radius: 65,
  },
  personalRadar: {
    creativity: 75,
    technique: 82,
    beauty: 78,
    rarity: 65,
    popularity: 70,
    innovation: 72,
    visual: 75,
    color: 82,
    shape: 78,
    height: 70,
    radius: 65,
  },
};

const MOCK_CONFIG = {
  materials: [
    { id: 'magic_powder', name: '魔法火药', icon: '🔥', description: '基础燃烧材料，提供升空动力', basePrice: 10, baseHeight: 20, baseRadius: 5, baseParticles: 50, rarity: 1 },
    { id: 'star_dust', name: '星光粉', icon: '✨', description: '增添闪耀效果，提升视觉评分', basePrice: 25, baseHeight: 5, baseRadius: 10, baseParticles: 100, rarity: 2 },
    { id: 'mana_crystal', name: '魔力结晶', icon: '💎', description: '核心能量来源，增加绽放半径', basePrice: 50, baseHeight: 10, baseRadius: 25, baseParticles: 80, rarity: 3 },
    { id: 'flame_core', name: '烈焰核心', icon: '⚡', description: '提升升空高度和爆发力', basePrice: 80, baseHeight: 30, baseRadius: 15, baseParticles: 60, rarity: 3 },
    { id: 'thunder_stone', name: '雷霆石', icon: '🌩️', description: '触发特效概率提升', basePrice: 100, baseHeight: 8, baseRadius: 8, baseParticles: 40, rarity: 4 },
    { id: 'dream_dust', name: '梦幻之尘', icon: '🌈', description: '创造稀有特效的神秘材料', basePrice: 200, baseHeight: 15, baseRadius: 20, baseParticles: 120, rarity: 5 },
  ],
  shapes: [
    { id: 'sphere', name: '球形', icon: '⭕', description: '经典圆形绽放', scoreMultiplier: 1.0 },
    { id: 'ring', name: '环形', icon: '💍', description: '优雅的圆环造型', scoreMultiplier: 1.1 },
    { id: 'heart', name: '心形', icon: '❤️', description: '浪漫的心形绽放', scoreMultiplier: 1.15 },
    { id: 'star', name: '星形', icon: '⭐', description: '璀璨的星形效果', scoreMultiplier: 1.2 },
    { id: 'flower', name: '花形', icon: '🌸', description: '绚丽的花瓣造型', scoreMultiplier: 1.1 },
    { id: 'chrysanthemum', name: '菊花', icon: '🌼', description: '传统菊花形绽放', scoreMultiplier: 1.05 },
    { id: 'willow', name: '柳树', icon: '🌿', description: '垂柳般的优美效果', scoreMultiplier: 1.15 },
  ],
  qualities: [
    { level: 1, name: '普通', color: 'gray', multiplier: 1.0 },
    { level: 2, name: '优秀', color: 'green', multiplier: 1.3 },
    { level: 3, name: '稀有', color: 'blue', multiplier: 1.7 },
    { level: 4, name: '史诗', color: 'purple', multiplier: 2.2 },
    { level: 5, name: '传说', color: 'orange', multiplier: 3.0 },
  ],
  specialEffects: [
    { id: 'sparkle_trail', name: '闪耀拖尾', icon: '✨', description: '留下闪耀的尾迹', baseChance: 30 },
    { id: 'rainbow_ring', name: '彩虹光环', icon: '🌈', description: '七彩渐变光环', baseChance: 20 },
    { id: 'thunder_crack', name: '雷霆炸裂', icon: '⚡', description: '炸裂伴随雷鸣', baseChance: 15 },
    { id: 'phoenix_rise', name: '凤凰涅槃', icon: '🔥', description: '火凤凰形态绽放', baseChance: 10 },
    { id: 'star_burst', name: '星辰爆裂', icon: '💫', description: '千万星光同时闪耀', baseChance: 8 },
    { id: 'dragon_breath', name: '龙之吐息', icon: '🐉', description: '巨龙吐息般的壮观', baseChance: 5 },
  ],
};

const MOCK_SKILLS = [
  { id: 'time_freeze', name: '时间凝滞', icon: '⏰', description: '暂停对手操作2秒', cooldown: 60, cost: 1 },
  { id: 'power_surge', name: '能量爆发', icon: '⚡', description: '本次作品得分+20%', cooldown: 90, cost: 2 },
  { id: 'inspiration', name: '灵感迸发', icon: '💡', description: '获得额外创意加成', cooldown: 120, cost: 2 },
  { id: 'lucky_strike', name: '幸运一击', icon: '🍀', description: '立即触发一次暴击', cooldown: 150, cost: 3 },
];

const MOCK_ANNOUNCEMENTS = [
  { id: 'ann-001', type: 'event', title: '烟花节活动开始！', message: '一年一度的魔法烟花节盛大开幕，活动期间制作烟花有暴击加成！', timestamp: new Date(Date.now() - 3600000).toISOString() },
  { id: 'ann-002', type: 'system', title: '系统维护完成', message: '服务器已完成更新，新增3种特殊效果配方', timestamp: new Date(Date.now() - 7200000).toISOString() },
  { id: 'ann-003', type: 'tournament', title: '每日大赛报名中', message: '今日烟花大赛正在火热报名，18:00准时开始！', timestamp: new Date(Date.now() - 10800000).toISOString() },
];

export const mockMiddleware = (req: Request, res: Response, next: NextFunction) => {
  console.log('[Mock] Request:', req.method, req.path);
  
  if (process.env.ENABLE_MOCK !== 'true') {
    console.log('[Mock] Mock disabled, skipping');
    return next();
  }

  const path = req.path;
  console.log('[Mock] Processing path:', path);

  if (path === '/users/login' || path === '/auth/login') {
    return res.json({
      success: true,
      data: {
        token: 'mock-token-' + Date.now(),
        user: MOCK_USER,
      },
      token: 'mock-token-' + Date.now(),
      user: MOCK_USER,
    });
  }

  if (path === '/users/register' || path === '/auth/register') {
    return res.json({
      success: true,
      data: {
        token: 'mock-token-' + Date.now(),
        user: { ...MOCK_USER, username: req.body.username || '新用户' },
      },
      token: 'mock-token-' + Date.now(),
      user: { ...MOCK_USER, username: req.body.username || '新用户' },
    });
  }

  if (path === '/users/profile' || path === '/user/profile') {
    return res.json({
      success: true,
      data: MOCK_USER,
      ...MOCK_USER,
    });
  }

  if (path === '/users/inventory' || path === '/user/materials') {
    return res.json({
      success: true,
      data: MOCK_USER.inventory,
      materials: MOCK_USER.inventory,
      inventory: MOCK_USER.inventory,
    });
  }

  if (path.startsWith('/fireworks') && path.includes('config')) {
    return res.json({
      success: true,
      data: MOCK_CONFIG,
      config: MOCK_CONFIG,
      materials: MOCK_CONFIG.materials,
    });
  }

  if (path === '/fireworks/my' || path === '/fireworks/mine') {
    return res.json({
      success: true,
      data: MOCK_FIREWORKS,
      fireworks: MOCK_FIREWORKS,
      list: MOCK_FIREWORKS,
      total: MOCK_FIREWORKS.length,
    });
  }

  if (path === '/fireworks/craft') {
    const firework = {
      ...MOCK_FIREWORKS[0],
      _id: 'firework-' + Date.now(),
      createdAt: new Date().toISOString(),
    };
    return res.json({
      success: true,
      data: firework,
      firework,
    });
  }

  if (path === '/fireworks/preview') {
    return res.json({
      success: true,
      data: {
        attributes: {
          launchHeight: 180,
          burstRadius: 95,
          explosionRadius: 95,
          particleCount: 600,
          visualScore: 88,
          colorScore: 92,
          shapeScore: 85,
          totalScore: 88,
          explosionDuration: 2.5,
        },
        specialEffects: [
          { id: 'sparkle_trail', type: 'sparkle', name: '闪耀拖尾', icon: '✨', chance: 75, probability: 75 },
          { id: 'rainbow_ring', type: 'rainbow', name: '彩虹光环', icon: '🌈', chance: 45, probability: 45 },
        ],
        specialEffectChances: [
          { id: 'sparkle_trail', name: '闪耀拖尾', icon: '✨', chance: 75, probability: 75 },
          { id: 'rainbow_ring', name: '彩虹光环', icon: '🌈', chance: 45, probability: 45 },
        ],
        quality: 3,
        qualityLevel: 3,
      },
      preview: {
        attributes: {
          launchHeight: 180,
          burstRadius: 95,
          particleCount: 600,
          totalScore: 88,
        },
        specialEffects: [
          { id: 'sparkle_trail', name: '闪耀拖尾', chance: 75 },
        ],
      },
    });
  }

  if (path.startsWith('/trades') && path.includes('listings')) {
    return res.json({
      success: true,
      data: MOCK_LISTINGS,
      listings: MOCK_LISTINGS,
      list: MOCK_LISTINGS,
      total: MOCK_LISTINGS.length,
    });
  }

  if (path.startsWith('/trades') && path.includes('price-suggestion')) {
    return res.json({
      success: true,
      data: {
        avgPrice: 25,
        minPrice: 18,
        maxPrice: 35,
        suggestedPrice: 25,
        trend: 'up',
        last24hVolume: 1250,
      },
      avgPrice: 25,
      minPrice: 18,
      maxPrice: 35,
      suggestedPrice: 25,
    });
  }

  if (path === '/trades/my-listings' || path === '/trade/my-listings') {
    return res.json({
      success: true,
      data: [MOCK_LISTINGS[0]],
      listings: [MOCK_LISTINGS[0]],
      total: 1,
    });
  }

  if (path.includes('listings') && path.includes('buy')) {
    return res.json({
      success: true,
      data: { message: '购买成功' },
      message: '购买成功',
    });
  }

  if (path.includes('tournaments') && path.includes('daily') || path.includes('tournament') && path.includes('daily') || path === '/tournaments' || path === '/tournament') {
    return res.json({
      success: true,
      data: [
        {
          id: 'daily-tournament-001',
          name: '每日烟花大赛',
          type: 'daily',
          status: 'registration',
          startHour: 18,
          endHour: 22,
          participants: 156,
          maxParticipants: 512,
          prizePool: 50000,
          description: '每日烟花竞技大赛',
        },
      ],
      tournaments: [
        {
          id: 'daily-tournament-001',
          name: '每日烟花大赛',
          type: 'daily',
          status: 'registration',
          participants: 156,
          prizePool: 50000,
        },
      ],
      total: 1,
    });
  }

  if (path.includes('register') || path.includes('enroll')) {
    return res.json({
      success: true,
      data: { message: '报名成功' },
      message: '报名成功',
    });
  }

  if (path.includes('matchmaking/join')) {
    return res.json({
      success: true,
      data: { message: '已加入匹配队列' },
      message: '已加入匹配队列',
      matchId: 'match-' + Date.now(),
    });
  }

  if (path.includes('matchmaking/leave')) {
    return res.json({
      success: true,
      data: { message: '已退出匹配队列' },
      message: '已退出匹配队列',
    });
  }

  if (path.includes('matches') || path.includes('match')) {
    if (path.includes('events') || path.includes('logs')) {
      return res.json({
        success: true,
        data: MOCK_MATCH_EVENTS,
        events: MOCK_MATCH_EVENTS,
        logs: MOCK_MATCH_EVENTS,
      });
    }
    return res.json({
      success: true,
      data: MOCK_MATCH,
      match: MOCK_MATCH,
      matchData: MOCK_MATCH,
    });
  }

  if (path.includes('submit')) {
    return res.json({
      success: true,
      data: { message: '作品提交成功' },
      message: '作品提交成功',
    });
  }

  if (path.includes('skill') && req.method === 'GET') {
    return res.json({
      success: true,
      data: MOCK_SKILLS,
      skills: MOCK_SKILLS,
    });
  }

  if (path.includes('skill') && req.method === 'POST') {
    return res.json({
      success: true,
      data: { message: '技能使用成功' },
      message: '技能使用成功',
    });
  }

  if (path.includes('history') || path.includes('my-matches')) {
    return res.json({
      success: true,
      data: [],
      matches: [],
      total: 0,
    });
  }

  if (path.includes('reports/industry') || path.includes('reports/weekly')) {
    if (path.includes('pdf') || path.includes('export')) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="industry-report.pdf"');
      return res.send(Buffer.from('%PDF-1.4 mock pdf content', 'utf-8'));
    }
    return res.json({
      success: true,
      data: MOCK_REPORT,
      report: MOCK_REPORT,
      ...MOCK_REPORT,
    });
  }

  if (path.includes('reports/personal') || path.includes('reports/radar')) {
    return res.json({
      success: true,
      data: MOCK_REPORT.radarData,
      radarData: MOCK_REPORT.radarData,
      personalRadar: MOCK_REPORT.personalRadar,
    });
  }

  if (path.includes('leaderboard')) {
    return res.json({
      success: true,
      data: MOCK_REPORT.topArtisans,
      leaderboard: MOCK_REPORT.topArtisans,
      list: MOCK_REPORT.topArtisans,
    });
  }

  if (path.includes('festival') || path.includes('festival-status')) {
    return res.json({
      success: true,
      data: {
        active: true,
        festival: {
          id: 'firework_festival',
          name: '魔法烟花节',
          description: '一年一度的盛大节日',
          startDate: new Date(Date.now() - 86400000).toISOString(),
          endDate: new Date(Date.now() + 604800000).toISOString(),
          bonusMultiplier: 1.5,
        },
      },
      active: true,
      festival: {
        id: 'firework_festival',
        name: '魔法烟花节',
        bonusMultiplier: 1.5,
      },
    });
  }

  if (path.includes('announcements')) {
    return res.json({
      success: true,
      data: MOCK_ANNOUNCEMENTS,
      announcements: MOCK_ANNOUNCEMENTS,
      list: MOCK_ANNOUNCEMENTS,
    });
  }

  next();
};

export default mockMiddleware;
