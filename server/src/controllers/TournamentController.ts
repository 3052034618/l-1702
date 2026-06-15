import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { TournamentService } from '../services/TournamentService';
import { WEATHER_CONFIG, SKILL_CONFIG, TOURNAMENT_CONFIG } from '../config';
import { SkillType } from '../types';

export class TournamentController {
  static async getDailyTournament(req: AuthRequest, res: Response): Promise<void> {
    try {
      const tournament = await TournamentService.getOrCreateDailyTournament();
      const registeredCount = tournament.registeredPlayers.length;
      const userId = req.user!.id;
      const isRegistered = tournament.registeredPlayers.some((p: any) => p.userId.toString() === userId);

      res.json({
        success: true,
        tournament: {
          id: tournament.id,
          status: tournament.status,
          date: tournament.date,
          registeredCount,
          isRegistered,
          startHour: tournament.startHour,
          endHour: tournament.endHour,
          config: TOURNAMENT_CONFIG,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async register(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const result = await TournamentService.registerPlayer(userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async submitFirework(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { matchId, fireworkId } = req.body;
      const result = await TournamentService.submitFirework(matchId, userId, fireworkId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async useSkill(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { matchId, skill, targetOpponent } = req.body;
      const result = await TournamentService.useSkill(matchId, userId, skill as SkillType, targetOpponent);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMatch(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { matchId } = req.params;
      const match = await TournamentService.getMatch(matchId);
      if (!match) {
        res.status(404).json({ success: false, message: '比赛不存在' });
        return;
      }
      const weather = WEATHER_CONFIG[match.weather];

      res.json({
        success: true,
        match: {
          id: match._id,
          tournamentId: match.tournamentId,
          round: match.round,
          status: match.status,
          weather: match.weather,
          weatherConfig: weather,
          player1: {
            userId: match.player1.userId,
            username: match.player1.username,
            avatar: match.player1.avatar,
            score: match.player1.score,
            cheers: match.player1.cheers,
            shieldActive: match.player1.shieldActive,
            firework: match.player1.fireworkAttributes ? {
              score: match.player1.fireworkAttributes.overallScore,
              height: match.player1.fireworkAttributes.launchHeight,
              radius: match.player1.fireworkAttributes.explosionRadius,
              effects: match.player1.fireworkAttributes.specialEffects,
            } : null,
          },
          player2: {
            userId: match.player2.userId,
            username: match.player2.username,
            avatar: match.player2.avatar,
            score: match.player2.score,
            cheers: match.player2.cheers,
            shieldActive: match.player2.shieldActive,
            firework: match.player2.fireworkAttributes ? {
              score: match.player2.fireworkAttributes.overallScore,
              height: match.player2.fireworkAttributes.launchHeight,
              radius: match.player2.fireworkAttributes.explosionRadius,
              effects: match.player2.fireworkAttributes.specialEffects,
            } : null,
          },
          jury: match.jury,
          winner: match.winner,
          liveEvents: match.liveEvents.slice(-50),
          startedAt: match.startedAt,
          finishedAt: match.finishedAt,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getUserMatches(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const limit = parseInt(req.query.limit as string) || 20;
      const matches = await TournamentService.getUserMatches(userId, limit);

      res.json({
        success: true,
        matches: matches.map(m => ({
          id: m._id,
          round: m.round,
          status: m.status,
          weather: m.weather,
          player1: { username: m.player1.username, avatar: m.player1.avatar, score: m.player1.score },
          player2: { username: m.player2.username, avatar: m.player2.avatar, score: m.player2.score },
          winner: m.winner,
          isWinner: m.winner && m.winner.toString() === userId,
          finishedAt: m.finishedAt,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getSkills(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        skills: Object.entries(SKILL_CONFIG).map(([key, val]) => ({
          type: key,
          ...val,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async joinMatchmaking(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { CACHE_KEYS } = await import('../utils/redis');
      const { redis } = await import('../utils/redis');
      await redis.sadd(CACHE_KEYS.matchQueue, userId);
      res.json({ success: true, message: '已加入匹配队列' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async leaveMatchmaking(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { CACHE_KEYS } = await import('../utils/redis');
      const { redis } = await import('../utils/redis');
      await redis.srem(CACHE_KEYS.matchQueue, userId);
      res.json({ success: true, message: '已离开匹配队列' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
