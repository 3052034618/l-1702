import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { TournamentService } from '../services/TournamentService';
import { WEATHER_CONFIG, JUDGE_CONFIG } from '../config';
import { MaterialQuality } from '../types';

const QUALITY_LEVELS: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function qualityToNumber(q: MaterialQuality | string): number {
  return QUALITY_LEVELS.indexOf(q as MaterialQuality) + 1;
}

export class TournamentController {
  static async joinQueue(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { tournamentType, mode } = req.body;
      const result = await TournamentService.joinMatchmaking(userId, tournamentType || '1v1');
      res.json(result);
    } catch (error: any) {
      console.error('[Tournament] joinQueue error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async leaveQueue(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const result = await TournamentService.leaveMatchmaking(userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async submitFirework(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { matchId, fireworkId, round } = req.body;
      const result = await TournamentService.submitFirework(matchId, userId, fireworkId, round);
      res.json(result);
    } catch (error: any) {
      console.error('[Tournament] submitFirework error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMatchState(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { matchId } = req.params;
      const userId = req.user!.id;
      const result = await TournamentService.getMatchState(matchId, userId);

      if (!result.match) {
        res.status(404).json({ success: false, message: '比赛不存在' });
        return;
      }

      const match = result.match;
      const weatherKey = match.weather || 'clear';
      const weather = WEATHER_CONFIG[weatherKey as keyof typeof WEATHER_CONFIG] || WEATHER_CONFIG.clear;

      const player1 = match.player1;
      const player2 = match.player2;

      const judges = JUDGE_CONFIG.map(j => ({
        id: j.id,
        name: j.name,
        avatar: j.avatar,
        title: j.title,
        bias: j.bias,
        description: j.description,
        scoreMultiplier: j.scoreMultiplier,
      }));

      const participants = [
        {
          id: player1.userId,
          userId: player1.userId,
          username: player1.username || '玩家1',
          avatar: player1.avatar || '',
          skillLevel: player1.skillLevel || 1,
          score: player1.totalScore || 0,
          firework: player1.firework || null,
          isReady: !!player1.submittedAt,
          roundScore: player1.totalScore || 0,
          submittedFirework: player1.fireworkId || player1.firework?._id || null,
        },
        {
          id: player2.userId,
          userId: player2.userId,
          username: player2.username || '玩家2',
          avatar: player2.avatar || '',
          skillLevel: player2.skillLevel || 1,
          score: player2.totalScore || 0,
          firework: player2.firework || null,
          isReady: !!player2.submittedAt,
          roundScore: player2.totalScore || 0,
          submittedFirework: player2.fireworkId || player2.firework?._id || null,
        },
      ];

      const matchData = {
        id: match._id,
        matchId: match._id,
        type: match.type || '1v1',
        mode: match.type || '1v1',
        status: match.status,
        phase: match.currentPhase || 'waiting',
        stage: match.currentPhase || 'waiting',
        currentRound: match.currentRound || 1,
        totalRounds: match.totalRounds || 3,
        round: match.currentRound || 1,
        weather: {
          id: weatherKey,
          name: weather.name,
          icon: weather.icon,
          description: weather.description,
          heightModifier: weather.heightModifier,
          radiusModifier: weather.radiusModifier,
          effectChanceModifier: weather.effectChanceModifier,
          scoreMultiplier: (weather.heightModifier + weather.radiusModifier + weather.effectChanceModifier) / 3,
        },
        judges,
        jury: judges,
        participants,
        players: participants,
        playerCount: 2,
        maxPlayers: 2,
        currentPlayerIndex: 0,
        startTime: match.startTime,
        endTime: match.endTime,
        createdAt: match.createdAt,
        winner: match.winner
          ? {
              id: match.winner,
              userId: match.winner,
              username: match.winnerUsername || '获胜者',
              score: match.winnerScore || 0,
            }
          : null,
        isActive: match.status === 'in_progress',
        canSubmit: match.currentPhase === 'submission' || match.status === 'waiting_for_submissions',
        myScore:
          userId === player1.userId
            ? player1.totalScore || 0
            : userId === player2.userId
            ? player2.totalScore || 0
            : 0,
        myRank: 0,
      };

      res.json({
        success: true,
        data: matchData,
        match: matchData,
      });
    } catch (error: any) {
      console.error('[Tournament] getMatchState error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMatchHistory(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const limit = parseInt(req.query.limit as string) || 20;
      const matches = await TournamentService.getUserMatches(userId, limit);

      const history = (matches || []).map((m: any) => ({
        id: m._id,
        type: m.type,
        status: m.status,
        result: m.winner?.toString() === userId ? 'win' : m.winner ? 'lose' : 'draw',
        myScore:
          m.player1?.userId?.toString() === userId
            ? m.player1?.totalScore || m.player1?.score || 0
            : m.player2?.userId?.toString() === userId
            ? m.player2?.totalScore || m.player2?.score || 0
            : 0,
        opponentScore:
          m.player1?.userId?.toString() === userId
            ? m.player2?.totalScore || m.player2?.score || 0
            : m.player1?.totalScore || m.player1?.score || 0,
        opponentName:
          m.player1?.userId?.toString() === userId
            ? m.player2?.username || '对手'
            : m.player1?.username || '对手',
        rounds: m.currentRound || 1,
        totalRounds: m.totalRounds || 3,
        date: m.endTime || m.finishedAt || m.createdAt,
      }));

      res.json({
        success: true,
        data: history,
        history,
        matches: history,
        total: matches.length,
      });
    } catch (error: any) {
      console.error('[Tournament] getHistory error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMatchEvents(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { matchId } = req.params;
      const result = await TournamentService.getMatchEvents(matchId);

      const events = (result.events || []).map((e: any) => ({
        id: e._id || e.id || `evt-${Date.now()}-${Math.random()}`,
        type: e.eventType || e.type || 'system',
        message: e.message || e.content || '',
        timestamp: e.timestamp || e.createdAt || Date.now(),
        data: e.data || {},
      }));

      res.json({
        success: true,
        data: events,
        events,
        logs: events,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async useSkill(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { matchId, skillId } = req.body;
      const result = await TournamentService.useSkill(matchId, userId, skillId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getTournaments(req: AuthRequest, res: Response): Promise<void> {
    try {
      const result = await TournamentService.getActiveTournaments();
      res.json({
        success: true,
        data: result.tournaments || [],
        tournaments: result.tournaments || [],
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async registerTournament(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { tournamentId } = req.params;
      const result = await TournamentService.registerTournament(tournamentId, userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getSkills(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { SKILL_CONFIG } = await import('../config');
      const skills = Object.entries(SKILL_CONFIG).map(([key, val]: [string, any]) => ({
        id: key,
        skillId: key,
        name: val.name,
        icon: val.icon,
        description: val.description,
        manaCost: val.manaCost,
        cooldown: val.cooldown,
        category: val.category,
        effects: val.effects,
      }));
      res.json({
        success: true,
        data: skills,
        skills,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
