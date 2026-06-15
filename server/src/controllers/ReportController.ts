import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { ReportService } from '../services/ReportService';
import { ReportType, LeaderboardType } from '../types';

export class ReportController {
  static async generateIndustryReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const period = (req.query.period as ReportType) || 'weekly';
      const report = await ReportService.generateIndustryReport(period);
      res.json({ success: true, report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async downloadReportPDF(req: AuthRequest, res: Response): Promise<void> {
    try {
      const period = (req.query.period as ReportType) || 'weekly';
      const report = await ReportService.generateIndustryReport(period);
      const pdfBuffer = await ReportService.generateReportPDF(report);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=firework-report-${period}-${Date.now()}.pdf`);
      res.send(pdfBuffer);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getRadarChartData(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.params.userId || req.user!.id;
      const data = await ReportService.generateRadarChartData(userId);
      res.json({ success: true, radarData: data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getLeaderboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const type = (req.query.type as LeaderboardType) || 'collection';
      const limit = parseInt(req.query.limit as string) || 100;
      const entries = await ReportService.getLeaderboard(type, limit);
      const myRank = await ReportService.getUserRank(type, req.user!.id);

      res.json({
        success: true,
        leaderboard: entries,
        myRank,
        type,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getActiveFestival(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { CACHE_KEYS } = await import('../utils/redis');
      const { redis } = await import('../utils/redis');
      const active = await redis.get(CACHE_KEYS.activeFestival);
      if (active) {
        res.json({ success: true, festival: JSON.parse(active) });
      } else {
        res.json({ success: true, festival: null });
      }
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getAnnouncements(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { CACHE_KEYS } = await import('../utils/redis');
      const { redis } = await import('../utils/redis');
      const announcements = await redis.lrange(CACHE_KEYS.announcements, 0, 49);
      res.json({
        success: true,
        announcements: announcements.map(a => JSON.parse(a)),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
