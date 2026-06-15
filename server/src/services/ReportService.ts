import { v4 as uuidv4 } from 'uuid';
import PDFDocument from 'pdfkit';
import { MATERIAL_CONFIG, QUALITY_CONFIG } from '../config';
import { MaterialType, MaterialQuality, ReportType } from '../types';
import { TradeHistoryModel } from '../models/Trade';
import { CraftedFireworkModel } from '../models/Firework';
import { TournamentMatchModel, TournamentModel } from '../models/Tournament';
import { UserModel } from '../models/User';
import { GuildModel } from '../models/Guild';
import { UserMaterialModel } from '../models/Material';
import { LeaderboardEntry, LeaderboardType } from '../types';
import { redis, CACHE_KEYS } from '../utils/redis';

export interface MaterialUsageData {
  total: number;
  byQuality: Record<MaterialQuality, number>;
}

export interface DailyScoreData {
  day: string;
  avgScore: number;
  maxScore: number;
  matchCount: number;
}

export interface PriceTrendData {
  day: string;
  prices: Record<string, number>;
}

export interface IndustryReportData {
  id: string;
  period: ReportType;
  startDate: Date;
  endDate: Date;
  materialUsage: Record<MaterialType, MaterialUsageData>;
  tournamentScores: DailyScoreData[];
  priceTrends: PriceTrendData[];
  topCrafters: Array<{ userId: string; username: string; avatar: string; score: number; fireworks: number }>;
  topTournaments: Array<{ matchId: string; maxScore: number; playerNames: string[]; date: Date }>;
  totalTrades: number;
  totalTradeVolume: number;
  activeGuilds: number;
  generatedAt: Date;
}

export class ReportService {
  static async generateIndustryReport(period: ReportType = 'weekly'): Promise<IndustryReportData> {
    const endDate = new Date();
    const startDate = new Date();
    if (period === 'weekly') {
      startDate.setDate(startDate.getDate() - 7);
    } else {
      startDate.setMonth(startDate.getMonth() - 1);
    }

    const materialTypes: MaterialType[] = ['magic_powder', 'stardust', 'mana_crystal', 'fire_core', 'thunder_stone', 'dream_dust'];
    const qualities: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

    const materialUsage = {} as Record<MaterialType, MaterialUsageData>;
    for (const mt of materialTypes) {
      const qualityData = {} as Record<MaterialQuality, number>;
      let total = 0;
      for (const q of qualities) {
        const used = await CraftedFireworkModel.aggregate([
          { $match: { craftedAt: { $gte: startDate, $lte: endDate } } },
          { $unwind: '$materials' },
          { $match: { 'materials.materialType': mt, 'materials.quality': q } },
          { $group: { _id: null, count: { $sum: '$materials.quantity' } } },
        ]);
        const count = used[0]?.count || 0;
        qualityData[q] = count;
        total += count;
      }
      materialUsage[mt] = { total, byQuality: qualityData };
    }

    const days = period === 'weekly' ? 7 : 30;
    const tournamentScores: DailyScoreData[] = [];
    const priceTrends: PriceTrendData[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const dayStart = new Date(endDate);
      dayStart.setDate(dayStart.getDate() - i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const matches = await TournamentMatchModel.find({
        createdAt: { $gte: dayStart, $lte: dayEnd },
        status: 'finished',
      });

      const scores = matches.map(m => Math.max(m.player1.score, m.player2.score));
      tournamentScores.push({
        day: dayStart.toISOString().slice(0, 10),
        avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
        maxScore: scores.length ? Math.max(...scores) : 0,
        matchCount: matches.length,
      });

      const trades = await TradeHistoryModel.find({ tradeDate: { $gte: dayStart, $lte: dayEnd } });
      const priceMap: Record<string, number> = {};
      for (const trade of trades) {
        const key = trade.itemMaterialType ? `${trade.itemMaterialType}_${trade.itemQuality}` : trade.itemName;
        if (!priceMap[key]) {
          priceMap[key] = trade.price;
        } else {
          priceMap[key] = Math.round((priceMap[key] + trade.price) / 2);
        }
      }
      priceTrends.push({ day: dayStart.toISOString().slice(0, 10), prices: priceMap });
    }

    const topCraftersAgg = await CraftedFireworkModel.aggregate([
      { $match: { craftedAt: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: '$userId',
          avgScore: { $avg: '$attributes.overallScore' },
          fireworks: { $sum: 1 },
          maxScore: { $max: '$attributes.overallScore' },
        },
      },
      { $sort: { avgScore: -1 } },
      { $limit: 10 },
    ]);

    const topCrafters = [];
    for (const c of topCraftersAgg) {
      const user = await UserModel.findById(c._id);
      if (user) {
        topCrafters.push({
          userId: user._id.toString(),
          username: user.username,
          avatar: user.avatar,
          score: Math.round(c.avgScore),
          fireworks: c.fireworks,
        });
      }
    }

    const topTournamentsMatches = await TournamentMatchModel.find({
      createdAt: { $gte: startDate, $lte: endDate },
      status: 'finished',
    })
      .sort({ $expr: { $max: ['$player1.score', '$player2.score'] } } as any)
      .limit(10);

    const topTournaments = topTournamentsMatches.map(m => ({
      matchId: m._id.toString(),
      maxScore: Math.max(m.player1.score, m.player2.score),
      playerNames: [m.player1.username, m.player2.username],
      date: m.createdAt,
    }));

    const totalTrades = await TradeHistoryModel.countDocuments({ tradeDate: { $gte: startDate, $lte: endDate } });
    const tradeAgg = await TradeHistoryModel.aggregate([
      { $match: { tradeDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: null, volume: { $sum: { $multiply: ['$price', '$quantity'] } } } },
    ]);
    const totalTradeVolume = tradeAgg[0]?.volume || 0;
    const activeGuilds = await GuildModel.countDocuments({ createdAt: { $lte: endDate } });

    return {
      id: uuidv4(),
      period,
      startDate,
      endDate,
      materialUsage,
      tournamentScores,
      priceTrends,
      topCrafters,
      topTournaments,
      totalTrades,
      totalTradeVolume,
      activeGuilds,
      generatedAt: new Date(),
    };
  }

  static async generateRadarChartData(userId: string): Promise<{
    attributes: string[];
    values: number[];
    maxValues: number[];
  }> {
    const fireworks = await CraftedFireworkModel.find({ userId }).sort({ craftedAt: -1 }).limit(50);
    if (fireworks.length === 0) {
      return {
        attributes: ['升空高度', '绽放半径', '持久度', '视觉冲击', '创意得分', '技术得分'],
        values: [0, 0, 0, 0, 0, 0],
        maxValues: [300, 300, 60, 100, 100, 100],
      };
    }
    const avg = fireworks.reduce((acc, f) => {
      acc.height += f.attributes.launchHeight;
      acc.radius += f.attributes.explosionRadius;
      acc.duration += f.attributes.explosionDuration;
      acc.visual += f.attributes.visualImpact;
      acc.creative += f.attributes.creativityScore;
      acc.technical += f.attributes.technicalScore;
      return acc;
    }, { height: 0, radius: 0, duration: 0, visual: 0, creative: 0, technical: 0 });

    const len = fireworks.length;
    return {
      attributes: ['升空高度', '绽放半径', '持久度', '视觉冲击', '创意得分', '技术得分'],
      values: [
        Math.round(avg.height / len),
        Math.round(avg.radius / len),
        Math.round(avg.duration / len),
        Math.round(avg.visual / len),
        Math.round(avg.creative / len),
        Math.round(avg.technical / len),
      ],
      maxValues: [300, 300, 60, 100, 100, 100],
    };
  }

  static async getLeaderboard(
    type: LeaderboardType,
    limit: number = 100
  ): Promise<LeaderboardEntry[]> {
    const key = CACHE_KEYS.leaderboard(type);
    const cached = await redis.zrevrange(key, 0, limit - 1, true);

    if (cached.length > 0) {
      const entries: LeaderboardEntry[] = [];
      for (let i = 0; i < cached.length; i += 2) {
        const id = cached[i];
        const score = parseFloat(cached[i + 1]);
        let user: any = null;
        if (type !== 'guild') {
          const cacheUser = await redis.get(CACHE_KEYS.user(id));
          user = cacheUser ? JSON.parse(cacheUser) : await UserModel.findById(id);
        }
        entries.push({
          rank: Math.floor(i / 2) + 1,
          userId: id,
          username: type === 'guild' ? (await GuildModel.findById(id))?.name || id : user?.username || 'Unknown',
          avatar: type === 'guild' ? (await GuildModel.findById(id))?.emblem || '🏰' : user?.avatar || '🧙',
          value: score,
        });
      }
      return entries;
    }

    let query: any;
    let sortField: string;
    if (type === 'collection') {
      query = UserModel.find().sort({ collectionScore: -1 }).limit(limit);
      sortField = 'collectionScore';
    } else if (type === 'tournament') {
      query = UserModel.find().sort({ tournamentPoints: -1 }).limit(limit);
      sortField = 'tournamentPoints';
    } else {
      query = GuildModel.find().sort({ level: -1, exp: -1 }).limit(limit);
    }

    const docs: any[] = await query;
    return docs.map((doc, idx) => ({
      rank: idx + 1,
      userId: doc._id.toString(),
      username: type === 'guild' ? doc.name : doc.username,
      avatar: type === 'guild' ? doc.emblem : doc.avatar,
      value: type === 'guild' ? doc.level * 10000 + doc.exp : doc[sortField],
    }));
  }

  static async getUserRank(type: LeaderboardType, userId: string): Promise<{ rank: number; value: number } | null> {
    const key = CACHE_KEYS.leaderboard(type);
    const [rank, score] = await Promise.all([
      redis.zrevrank(key, userId),
      redis.zscore(key, userId),
    ]);

    if (rank !== null) {
      return { rank: rank + 1, value: parseFloat(score || '0') };
    }

    if (type === 'collection') {
      const user = await UserModel.findById(userId);
      if (!user) return null;
      const rankCount = await UserModel.countDocuments({ collectionScore: { $gt: user.collectionScore } });
      return { rank: rankCount + 1, value: user.collectionScore };
    } else if (type === 'tournament') {
      const user = await UserModel.findById(userId);
      if (!user) return null;
      const rankCount = await UserModel.countDocuments({ tournamentPoints: { $gt: user.tournamentPoints } });
      return { rank: rankCount + 1, value: user.tournamentPoints };
    }
    return null;
  }

  static async generateReportPDF(report: IndustryReportData): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      doc
        .fontSize(24)
        .fillColor('#8B5CF6')
        .text(`${report.period === 'weekly' ? '每周' : '每月'}烟花产业报告`, { align: 'center' });

      doc
        .moveDown()
        .fontSize(12)
        .fillColor('#666666')
        .text(`报告周期: ${report.startDate.toLocaleDateString()} - ${report.endDate.toLocaleDateString()}`, { align: 'center' })
        .moveDown(2);

      doc
        .fontSize(16)
        .fillColor('#333333')
        .text('📊 概览数据')
        .moveDown(0.5)
        .fontSize(11)
        .fillColor('#555555');
      doc.text(`• 总交易次数: ${report.totalTrades}`);
      doc.text(`• 总交易金额: ${report.totalTradeVolume.toLocaleString()} 金币`);
      doc.text(`• 活跃公会数: ${report.activeGuilds}`);
      doc.moveDown(1.5);

      doc
        .fontSize(16)
        .fillColor('#333333')
        .text('🧪 材料使用率热力图数据')
        .moveDown(0.5);

      const materialTypes = Object.keys(MATERIAL_CONFIG);
      const qualities: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

      for (const mt of materialTypes) {
        const config = MATERIAL_CONFIG[mt as MaterialType];
        const usage = report.materialUsage[mt as MaterialType];
        doc
          .fontSize(12)
          .fillColor(QUALITY_CONFIG[qualities[Math.min(qualities.length - 1, Math.floor(usage.total / 1000))]].color)
          .text(`${config.icon} ${config.displayName}: 总计 ${usage.total} 使用`);
        const qText = qualities.map(q => `${QUALITY_CONFIG[q].label} ${usage.byQuality[q]}`).join(' | ');
        doc.fontSize(9).fillColor('#999999').text(qText).moveDown(0.2);
      }

      doc.moveDown();

      doc
        .addPage()
        .fontSize(16)
        .fillColor('#333333')
        .text('🏆 大赛评分曲线')
        .moveDown(0.5);

      doc.fontSize(10).fillColor('#666666');
      const maxAvg = Math.max(...report.tournamentScores.map(d => d.avgScore), 1);
      for (const day of report.tournamentScores) {
        const barLen = Math.round((day.avgScore / maxAvg) * 40);
        const bar = '█'.repeat(barLen) + '░'.repeat(40 - barLen);
        doc.text(`${day.day} | ${bar} | 平均${day.avgScore} 最高${day.maxScore} (${day.matchCount}场)`);
      }

      doc.moveDown(2);

      doc
        .fontSize(16)
        .fillColor('#333333')
        .text('⭐ 顶级工匠排行')
        .moveDown(0.5)
        .fontSize(11);

      for (let i = 0; i < Math.min(5, report.topCrafters.length); i++) {
        const c = report.topCrafters[i];
        const medal = ['🥇', '🥈', '🥉', '🏅', '🏅'][i];
        doc.fillColor(i === 0 ? '#F59E0B' : i === 1 ? '#9CA3AF' : i === 2 ? '#B45309' : '#666666');
        doc.text(`${medal} 第${i + 1}名 ${c.username} - 平均分${c.score} 制作${c.fireworks}件`);
      }

      doc.moveDown(2);

      doc
        .fontSize(16)
        .fillColor('#333333')
        .text('🎯 最高评分大赛对局')
        .moveDown(0.5)
        .fontSize(11);

      for (let i = 0; i < Math.min(5, report.topTournaments.length); i++) {
        const t = report.topTournaments[i];
        doc.fillColor('#666666');
        doc.text(`${i + 1}. ${t.playerNames.join(' vs ')} - 最高分${t.maxScore} (${t.date.toLocaleDateString()})`);
      }

      doc
        .moveDown(3)
        .fontSize(10)
        .fillColor('#999999')
        .text(`报告生成时间: ${report.generatedAt.toLocaleString()}`, { align: 'center' });

      doc.end();
    });
  }
}
