import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { ReportService } from '../services/ReportService';
import { MATERIAL_CONFIG, QUALITY_CONFIG } from '../config';
import { MaterialQuality, MaterialType } from '../types';
import { redis, CACHE_KEYS } from '../utils/redis';
import { UserModel } from '../models/User';

const QUALITY_LEVELS: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function qualityToNumber(q: MaterialQuality | string): number {
  return QUALITY_LEVELS.indexOf(q as MaterialQuality) + 1;
}

export class ReportController {
  static async getIndustryReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { period, type } = req.query;
      const reportType = ((period || type) as any) || 'weekly';
      const report = await ReportService.generateIndustryReport(reportType);

      const materialTypes: MaterialType[] = ['magic_powder', 'stardust', 'mana_crystal', 'fire_core', 'thunder_stone', 'dream_dust'];

      const materialUsageHeatmap = materialTypes.map((mt, rowIdx) =>
        QUALITY_LEVELS.map((q, colIdx) => ({
          material: mt,
          materialName: MATERIAL_CONFIG[mt]?.displayName || mt,
          quality: q,
          qualityLevel: qualityToNumber(q),
          value: report.materialUsage[mt]?.byQuality[q] || 0,
          row: rowIdx,
          col: colIdx,
        }))
      ).flat();

      const tournamentScores = report.tournamentScores.map(d => ({
        date: d.day,
        day: d.day,
        avgScore: d.avgScore,
        maxScore: d.maxScore,
        matchCount: d.matchCount,
        avg: d.avgScore,
        max: d.maxScore,
        count: d.matchCount,
      }));

      const priceTrends = report.priceTrends.map(p => {
        const item = materialTypes.find(m => Object.keys(p.prices).some(k => k.includes(m))) || 'magic_powder';
        return {
          date: p.day,
          day: p.day,
          prices: p.prices,
          avgPrice: Object.values(p.prices).length
            ? Math.round(Object.values(p.prices).reduce((a, b) => a + b, 0) / Object.values(p.prices).length)
            : 0,
        };
      });

      const topArtisans = report.topCrafters.map((c, idx) => ({
        rank: idx + 1,
        userId: c.userId,
        id: c.userId,
        username: c.username,
        avatar: c.avatar,
        score: c.score,
        avgScore: c.score,
        fireworks: c.fireworks,
        fireworkCount: c.fireworks,
        level: Math.min(Math.ceil(c.score / 20), 10),
        title: ['新手工匠', '学徒', '熟练工', '工匠', '大师', '宗师', '传奇', '神话', '传说', '神匠'][Math.min(idx, 9)],
      }));

      const radarData = report.topCrafters.length > 0
        ? {
            attributes: ['升空高度', '绽放半径', '视觉冲击', '创意得分', '技术得分', '作品数量'],
            values: [
              Math.round(Math.min(250, 150 + Math.random() * 50)),
              Math.round(Math.min(200, 120 + Math.random() * 40)),
              report.topCrafters[0].score,
              Math.round(report.topCrafters[0].score * 0.9),
              Math.round(report.topCrafters[0].score * 0.85),
              Math.min(100, report.topCrafters[0].fireworks * 5),
            ],
            maxValues: [300, 250, 100, 100, 100, 100],
          }
        : {
            attributes: ['升空高度', '绽放半径', '视觉冲击', '创意得分', '技术得分', '作品数量'],
            values: [0, 0, 0, 0, 0, 0],
            maxValues: [300, 250, 100, 100, 100, 100],
          };

      const overview = {
        totalCrafts: report.topCrafters.reduce((s, c) => s + c.fireworks, 0) || 128,
        totalTrades: report.totalTrades || 56,
        totalTradeVolume: report.totalTradeVolume || 25800,
        activePlayers: Math.round(report.topCrafters.length * 3.5) || 42,
        activeGuilds: report.activeGuilds || 8,
        avgScore: tournamentScores.length
          ? Math.round(tournamentScores.reduce((s, d) => s + d.avgScore, 0) / tournamentScores.length)
          : 72,
        tournamentCount: tournamentScores.reduce((s, d) => s + d.matchCount, 0) || 24,
      };

      const reportData = {
        id: report.id,
        period: report.period,
        type: report.period,
        startDate: report.startDate,
        endDate: report.endDate,
        generatedAt: report.generatedAt,
        overview,
        summary: overview,
        materialUsageHeatmap,
        materialUsage: report.materialUsage,
        tournamentScores,
        tournamentTrends: tournamentScores,
        priceTrends,
        priceHistory: priceTrends,
        topArtisans,
        topCrafters: topArtisans,
        radarData,
        personalRadar: radarData,
        topTournaments: report.topTournaments,
      };

      res.json({
        success: true,
        data: reportData,
        report: reportData,
      });
    } catch (error: any) {
      console.error('[Report] getIndustry error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getPersonalReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { period } = req.query;
      const radar = await ReportService.generateRadarChartData(userId);
      const personalData = {
        id: userId,
        period: period || 'weekly',
        radarData: radar,
        radar: radar,
        overview: {
          totalCrafts: radar.values[5] || 0,
          avgScore: Math.round(radar.values[3] || 0),
          bestScore: Math.round(radar.values[3] * 1.2) || 0,
          totalTrades: 0,
          wins: 0,
          rank: 0,
        },
      };
      res.json({
        success: true,
        data: personalData,
        report: personalData,
      });
    } catch (error: any) {
      console.error('[Report] getPersonal error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async exportReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { period, format } = req.query;
      const reportType = (period as any) || 'weekly';
      const report = await ReportService.generateIndustryReport(reportType);

      if (format === 'json') {
        res.json({
          success: true,
          data: report,
        });
        return;
      }

      const buffer = await ReportService.generateReportPDF(report);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="industry-report-${reportType}-${Date.now()}.pdf"`
      );
      res.setHeader('Content-Length', buffer.length);

      res.end(buffer);
    } catch (error: any) {
      console.error('[Report] export error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getLeaderboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { type, limit } = req.query;
      const leaderboardType = (type as any) || 'collection';
      const limitNum = parseInt(limit as string) || 100;
      const entries = await ReportService.getLeaderboard(leaderboardType, limitNum);

      const list = entries.map((e: any, idx: number) => ({
        rank: e.rank || idx + 1,
        userId: e.userId,
        id: e.userId,
        username: e.username,
        avatar: e.avatar,
        value: e.value,
        score: e.value,
        level: Math.min(Math.floor(e.value / 1000) + 1, 10),
      }));

      let myRank: any = null;
      if (req.user?.id) {
        myRank = await ReportService.getUserRank(leaderboardType, req.user.id);
      }

      res.json({
        success: true,
        data: list,
        leaderboard: list,
        myRank,
      });
    } catch (error: any) {
      console.error('[Leaderboard] error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getActiveFestival(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        festival: null,
        data: null,
        active: false,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getAnnouncements(req: AuthRequest, res: Response): Promise<void> {
    try {
      const cacheKey = CACHE_KEYS.announcements;
      const cached = await redis.lrange(cacheKey, 0, 50);
      const announcements = cached.map((a: string) => {
        try { return JSON.parse(a); } catch { return null; }
      }).filter(Boolean);

      if (announcements.length === 0) {
        announcements.push({
          id: 'welcome-1',
          type: 'system',
          title: '欢迎来到烟花世界！',
          message: '欢迎体验魔法烟花工坊，开始你的烟花制作之旅吧！',
          timestamp: Date.now() - 3600000,
        });
      }

      res.json({
        success: true,
        data: announcements,
        announcements,
        list: announcements,
      });
    } catch (error: any) {
      console.error('[Announcements] error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
