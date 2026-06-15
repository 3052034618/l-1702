import { v4 as uuidv4 } from 'uuid';
import {
  WEATHER_CONFIG,
  SKILL_CONFIG,
  TOURNAMENT_CONFIG,
} from '../config';
import { SkillType, WeatherType, LiveEvent } from '../types';
import { UserModel } from '../models/User';
import { CraftedFireworkModel, ICraftedFirework } from '../models/Firework';
import { TournamentMatchModel, TournamentModel, ITournamentMatch } from '../models/Tournament';
import { BlueprintModel } from '../models/Trade';
import { redis, CACHE_KEYS } from '../utils/redis';

const JURY_MEMBERS = [
  { name: '烟花大师·星辰', bias: { visual: 1.2, creativity: 1.0, technical: 0.9 } },
  { name: '色彩学家·虹光', bias: { visual: 1.1, creativity: 1.2, technical: 0.8 } },
  { name: '工程师·铸匠', bias: { visual: 0.8, creativity: 0.9, technical: 1.3 } },
];

export class TournamentService {
  static generateTournamentId(date: Date): string {
    return `tournament_${date.toISOString().slice(0, 10)}`;
  }

  static getRandomWeather(): WeatherType {
    const weathers: WeatherType[] = ['clear', 'clear', 'clear', 'cloudy', 'cloudy', 'windy', 'rain', 'fog', 'snow'];
    return weathers[Math.floor(Math.random() * weathers.length)];
  }

  static async getOrCreateDailyTournament(date: Date = new Date()): Promise<any> {
    const tournamentId = this.generateTournamentId(date);
    const cacheKey = CACHE_KEYS.tournament(tournamentId);
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    let tournament = await TournamentModel.findOne({ id: tournamentId });
    if (!tournament) {
      tournament = new TournamentModel({
        id: tournamentId,
        date: new Date(date.toDateString()),
        status: 'registration',
        startHour: TOURNAMENT_CONFIG.dailyStartHour,
        endHour: TOURNAMENT_CONFIG.dailyEndHour,
        registeredPlayers: [],
        matches: [],
        winners: [],
        prizesDistributed: false,
      });
      await tournament.save();
    }

    await redis.set(cacheKey, JSON.stringify(tournament), 60);
    return tournament;
  }

  static async registerPlayer(userId: string): Promise<{ success: boolean; message?: string; tournament?: any }> {
    const user = await UserModel.findById(userId);
    if (!user) return { success: false, message: '用户不存在' };

    if (user.gold < TOURNAMENT_CONFIG.baseEntryFee) {
      return { success: false, message: `金币不足，需要${TOURNAMENT_CONFIG.baseEntryFee}金币报名费` };
    }

    const today = new Date();
    const tournament = await this.getOrCreateDailyTournament(today);

    if (tournament.status !== 'registration') {
      return { success: false, message: '当前不在报名期间' };
    }

    if (tournament.registeredPlayers.some((p: any) => p.userId.toString() === userId)) {
      return { success: false, message: '已报名本次大赛' };
    }

    user.gold -= TOURNAMENT_CONFIG.baseEntryFee;
    await user.save();

    const avgFirework = await CraftedFireworkModel.aggregate([
      { $match: { userId: user._id } },
      { $group: { _id: null, avgScore: { $avg: '$attributes.overallScore' } } },
    ]);

    tournament.registeredPlayers.push({
      userId: user._id,
      username: user.username,
      avatar: user.avatar,
      avgScore: avgFirework[0]?.avgScore || 50,
      points: user.tournamentPoints,
      registeredAt: new Date(),
    });
    await tournament.save();

    await redis.zadd(CACHE_KEYS.leaderboard('tournament'), user.tournamentPoints, userId);
    await redis.del(CACHE_KEYS.tournament(tournament.id));

    return { success: true, tournament };
  }

  static async getRegisteredCount(): Promise<number> {
    const tournament = await this.getOrCreateDailyTournament();
    return tournament.registeredPlayers.length;
  }

  static async joinMatchmaking(userId: string, type: string = '1v1'): Promise<{ success: boolean; message?: string; queuePosition?: number }> {
    const user = await UserModel.findById(userId);
    if (!user) return { success: false, message: '用户不存在' };

    const queueKey = CACHE_KEYS.matchQueue;
    const isInQueue = await redis.sismember(queueKey, userId);
    if (isInQueue) {
      const members = await redis.smembers(queueKey);
      return { success: true, message: '已在匹配队列中', queuePosition: members.indexOf(userId) + 1 };
    }

    await redis.sadd(queueKey, userId);
    const count = await redis.scard(queueKey);

    return { success: true, message: '已加入匹配队列', queuePosition: count };
  }

  static async leaveMatchmaking(userId: string): Promise<{ success: boolean; message?: string }> {
    const queueKey = CACHE_KEYS.matchQueue;
    await redis.srem(queueKey, userId);
    return { success: true, message: '已离开匹配队列' };
  }

  static startMatchmaking(): void {
    setInterval(() => this.processMatchmaking(), 5000);
  }

  static async processMatchmaking(): Promise<void> {
    const today = new Date();
    const tournament = await this.getOrCreateDailyTournament(today);

    if (tournament.status !== 'in_progress' && tournament.status !== 'registration') {
      return;
    }

    const queueKey = CACHE_KEYS.matchQueue;
    const waiting = await redis.smembers(queueKey);

    if (waiting.length < 2) return;

    const shuffled = waiting.sort(() => Math.random() - 0.5);
    const player1Id = shuffled[0];
    const player2Id = shuffled[1];

    await redis.srem(queueKey, player1Id, player2Id);

    const match = await this.createMatch(tournament.id, player1Id, player2Id, 1);

    tournament.matches.push(match._id);
    await tournament.save();
  }

  static async createMatch(
    tournamentId: string,
    player1Id: string,
    player2Id: string,
    round: number
  ): Promise<ITournamentMatch> {
    const [user1, user2] = await Promise.all([
      UserModel.findById(player1Id),
      UserModel.findById(player2Id),
    ]);
    if (!user1 || !user2) throw new Error('玩家不存在');

    const weather = this.getRandomWeather();
    const weatherConfig = WEATHER_CONFIG[weather];

    const match = new TournamentMatchModel({
      tournamentId,
      round,
      player1: {
        userId: user1._id,
        username: user1.username,
        avatar: user1.avatar,
        score: 0,
        cheers: 0,
        skillsUsed: [],
        shieldActive: false,
      },
      player2: {
        userId: user2._id,
        username: user2.username,
        avatar: user2.avatar,
        score: 0,
        cheers: 0,
        skillsUsed: [],
        shieldActive: false,
      },
      weather,
      weatherModifier: (weatherConfig.heightModifier + weatherConfig.radiusModifier + weatherConfig.effectChanceModifier) / 3,
      jury: [],
      status: 'waiting',
      liveEvents: [],
    });

    await match.save();
    await redis.set(CACHE_KEYS.match(match._id.toString()), JSON.stringify(match), 3600);

    return match;
  }

  static async submitFirework(matchId: string, userId: string, fireworkId: string, round?: number): Promise<{ success: boolean; message?: string; match?: any }> {
    const match = await TournamentMatchModel.findById(matchId);
    if (!match) return { success: false, message: '比赛不存在' };
    if (match.status !== 'waiting' && match.status !== 'submission') return { success: false, message: '比赛已开始或已结束' };

    const firework = await CraftedFireworkModel.findById(fireworkId);
    if (!firework) return { success: false, message: '烟花不存在' };
    if (firework.userId.toString() !== userId) return { success: false, message: '只能使用自己制作的烟花' };

    const isPlayer1 = match.player1.userId.toString() === userId;
    const isPlayer2 = match.player2.userId.toString() === userId;

    if (!isPlayer1 && !isPlayer2) return { success: false, message: '你不是本场比赛的选手' };

    if (isPlayer1) {
      match.player1.fireworkId = firework._id;
      match.player1.firework = firework;
      match.player1.fireworkAttributes = firework.attributes;
      match.player1.submittedAt = new Date();
    } else {
      match.player2.fireworkId = firework._id;
      match.player2.firework = firework;
      match.player2.fireworkAttributes = firework.attributes;
      match.player2.submittedAt = new Date();
    }

    if (match.player1.fireworkId && match.player2.fireworkId) {
      match.status = 'in_progress';
      match.currentPhase = 'launching';
      match.startedAt = new Date();
      this.simulateMatch(match);
    }

    await match.save();
    await redis.del(CACHE_KEYS.match(matchId));
    await redis.publish('match_updates', JSON.stringify({ matchId, status: match.status }));

    return { success: true, match };
  }

  static addLiveEvent(match: ITournamentMatch, type: LiveEvent['type'], playerId?: string, data: Record<string, any> = {}): void {
    match.liveEvents.push({
      id: uuidv4(),
      timestamp: Date.now(),
      type,
      playerId: playerId as any,
      data,
    });
  }

  static async simulateMatch(match: ITournamentMatch): Promise<void> {
    const weatherConfig = WEATHER_CONFIG[match.weather];

    const runPhase = async (phase: 'launching' | 'exploding' | 'scoring', duration: number) => {
      match.status = phase === 'launching' ? 'in_progress' : 'in_progress';
      match.currentPhase = phase;
      await match.save();
      await redis.set(CACHE_KEYS.match(match._id.toString()), JSON.stringify(match), 3600);
      await redis.publish('match_updates', JSON.stringify({ matchId: match._id, status: phase, currentPhase: phase }));
      await redis.publish('match_events', JSON.stringify({ matchId: match._id, type: 'phase_change', phase, timestamp: Date.now() }));
      await new Promise(r => setTimeout(r, duration));
    };

    await runPhase('launching', 3000);

    this.addLiveEvent(match, 'launch', match.player1.userId.toString(), { angle: match.player1.fireworkAttributes?.launchHeight || 0 });
    this.addLiveEvent(match, 'launch', match.player2.userId.toString(), { angle: match.player2.fireworkAttributes?.launchHeight || 0 });
    await redis.publish('match_events', JSON.stringify({ matchId: match._id, type: 'launch', playerId: match.player1.userId, data: { height: match.player1.fireworkAttributes?.launchHeight || 0 }, timestamp: Date.now() }));
    await redis.publish('match_events', JSON.stringify({ matchId: match._id, type: 'launch', playerId: match.player2.userId, data: { height: match.player2.fireworkAttributes?.launchHeight || 0 }, timestamp: Date.now() }));

    await runPhase('exploding', 4000);

    const p1Attrs = match.player1.fireworkAttributes;
    const p2Attrs = match.player2.fireworkAttributes;

    if (p1Attrs) {
      const finalHeight = Math.round(p1Attrs.launchHeight * weatherConfig.heightModifier);
      const finalRadius = Math.round(p1Attrs.explosionRadius * weatherConfig.radiusModifier);
      const finalEffects = p1Attrs.specialEffects.filter(() => Math.random() < weatherConfig.effectChanceModifier);
      this.addLiveEvent(match, 'explosion', match.player1.userId.toString(), {
        height: finalHeight,
        radius: finalRadius,
        effects: finalEffects,
        particleCount: p1Attrs.particleCount,
      });
      await redis.publish('match_events', JSON.stringify({ matchId: match._id, type: 'explosion', playerId: match.player1.userId, data: { height: finalHeight, radius: finalRadius, effects: finalEffects }, timestamp: Date.now() }));
    }
    if (p2Attrs) {
      const finalHeight = Math.round(p2Attrs.launchHeight * weatherConfig.heightModifier);
      const finalRadius = Math.round(p2Attrs.explosionRadius * weatherConfig.radiusModifier);
      const finalEffects = p2Attrs.specialEffects.filter(() => Math.random() < weatherConfig.effectChanceModifier);
      this.addLiveEvent(match, 'explosion', match.player2.userId.toString(), {
        height: finalHeight,
        radius: finalRadius,
        effects: finalEffects,
        particleCount: p2Attrs.particleCount,
      });
      await redis.publish('match_events', JSON.stringify({ matchId: match._id, type: 'explosion', playerId: match.player2.userId, data: { height: finalHeight, radius: finalRadius, effects: finalEffects }, timestamp: Date.now() }));
    }

    await runPhase('scoring', 3000);

    const p1FinalScore = this.calculateFinalScore(match.player1, weatherConfig, match);
    const p2FinalScore = this.calculateFinalScore(match.player2, weatherConfig, match);

    match.player1.score = p1FinalScore;
    match.player2.score = p2FinalScore;

    for (const jury of JURY_MEMBERS) {
      const p1JuryScore = Math.round(
        (p1Attrs?.visualImpact || 0) * jury.bias.visual * 0.3 +
        (p1Attrs?.creativityScore || 0) * jury.bias.creativity * 0.35 +
        (p1Attrs?.technicalScore || 0) * jury.bias.technical * 0.35
      );
      const p2JuryScore = Math.round(
        (p2Attrs?.visualImpact || 0) * jury.bias.visual * 0.3 +
        (p2Attrs?.creativityScore || 0) * jury.bias.creativity * 0.35 +
        (p2Attrs?.technicalScore || 0) * jury.bias.technical * 0.35
      );
      match.jury.push({
        name: jury.name,
        score: Math.round((p1JuryScore + p2JuryScore) / 2),
        comment: p1JuryScore > p2JuryScore ? `${match.player1.username}的作品更有感染力` : `${match.player2.username}的作品令人印象深刻`,
      });
      this.addLiveEvent(match, 'jury', undefined, { juror: jury.name, p1Score: p1JuryScore, p2Score: p2JuryScore });
    }

    const totalP1Score = match.player1.score + match.jury.reduce((sum, j) => {
      const diff = (p1Attrs?.overallScore || 0) - (p2Attrs?.overallScore || 0);
      return sum + (diff > 0 ? j.score : j.score * 0.4);
    }, 0);
    const totalP2Score = match.player2.score + match.jury.reduce((sum, j) => {
      const diff = (p2Attrs?.overallScore || 0) - (p1Attrs?.overallScore || 0);
      return sum + (diff > 0 ? j.score : j.score * 0.4);
    }, 0);

    match.winner = totalP1Score >= totalP2Score ? match.player1.userId : match.player2.userId;
    match.winnerUsername = totalP1Score >= totalP2Score ? match.player1.username : match.player2.username;
    match.winnerScore = totalP1Score >= totalP2Score ? totalP1Score : totalP2Score;
    match.player1.totalScore = totalP1Score;
    match.player2.totalScore = totalP2Score;
    match.player1.score = totalP1Score;
    match.player2.score = totalP2Score;
    match.status = 'finished';
    match.currentPhase = 'finished';
    match.finishedAt = new Date();

    await match.save();
    await redis.del(CACHE_KEYS.match(match._id.toString()));
    await redis.publish('match_updates', JSON.stringify({ matchId: match._id, status: 'finished', winner: match.winner, winnerScore: match.winnerScore }));
    await redis.publish('match_events', JSON.stringify({ matchId: match._id, type: 'result', data: { winner: match.winner, winnerUsername: match.winnerUsername, winnerScore: match.winnerScore, p1Score: totalP1Score, p2Score: totalP2Score }, timestamp: Date.now() }));

    await this.distributeRewards(match, totalP1Score, totalP2Score);
  }

  static calculateFinalScore(player: ITournamentMatch['player1'], weatherConfig: any, match: ITournamentMatch): number {
    const attrs = player.fireworkAttributes;
    if (!attrs) return 0;

    let score = attrs.overallScore;
    score = Math.round(score * (weatherConfig.cheerModifier * 0.5 + 0.5));
    score += Math.round(player.cheers * 0.01);
    score += (attrs.specialEffects?.length || 0) * 5;

    if (match.player1.userId.toString() !== player.userId.toString()) {
      if (match.player2.shieldActive && player.skillsUsed.length > 0) {
        score -= 5;
      }
    }
    return Math.min(150, score);
  }

  static async distributeRewards(match: ITournamentMatch, p1Total: number, p2Total: number): Promise<void> {
    const winnerId = match.winner?.toString();
    const loserId = winnerId === match.player1.userId.toString() ? match.player2.userId.toString() : match.player1.userId.toString();

    const [winner, loser] = await Promise.all([
      UserModel.findById(winnerId),
      UserModel.findById(loserId),
    ]);

    if (winner) {
      winner.tournamentPoints += TOURNAMENT_CONFIG.rewards.winner.points;
      winner.gold += TOURNAMENT_CONFIG.rewards.winner.gold;
      await winner.save();
      await redis.zadd(CACHE_KEYS.leaderboard('tournament'), winner.tournamentPoints, winnerId!);

      if (Math.random() < TOURNAMENT_CONFIG.rewards.winner.blueprintChance) {
        await this.awardBlueprint(winnerId!, 'rare');
      }
    }

    if (loser) {
      loser.tournamentPoints += TOURNAMENT_CONFIG.rewards.runnerUp.points;
      loser.gold += TOURNAMENT_CONFIG.rewards.runnerUp.gold;
      await loser.save();
      await redis.zadd(CACHE_KEYS.leaderboard('tournament'), loser.tournamentPoints, loserId);
    }

    await redis.publish('announcements', JSON.stringify({
      type: 'tournament',
      title: '大赛战报',
      content: `${winner?.username || '某位玩家'}战胜了${loser?.username || '对手'}，赢得本轮比赛！`,
      timestamp: new Date(),
    }));
  }

  static async awardBlueprint(userId: string, rarity: 'rare' | 'epic' | 'legendary'): Promise<void> {
    const blueprintTemplates = {
      rare: [
        { name: '星辰雨图', shape: 'willow', effects: ['meteor_shower'] },
        { name: '虹桥图纸', shape: 'ring', effects: ['rainbow_ring'] },
      ],
      epic: [
        { name: '凤凰涅槃图', shape: 'flower', effects: ['phoenix_feather', 'meteor_shower'] },
        { name: '龙吟九天图', shape: 'star', effects: ['dragon_roar'] },
      ],
      legendary: [
        { name: '极光星辰谱', shape: 'cascade', effects: ['aurora_borealis', 'starfall'] },
      ],
    };
    const templates = blueprintTemplates[rarity];
    const template = templates[Math.floor(Math.random() * templates.length)];

    const blueprint = new BlueprintModel({
      id: uuidv4(),
      name: template.name,
      rarity,
      description: `传说级烟花图纸，蕴含神秘力量`,
      recipeTemplate: {
        materials: [
          { materialType: 'magic_powder', minQuantity: 5, maxQuantity: 10 },
          { materialType: 'stardust', minQuantity: 3, maxQuantity: 8 },
          { materialType: 'mana_crystal', minQuantity: 1, maxQuantity: 3 },
        ],
        shape: template.shape,
        specialEffects: template.effects,
        bonusScore: rarity === 'legendary' ? 20 : rarity === 'epic' ? 12 : 6,
      },
      ownerId: userId,
      isTradeable: true,
    });
    await blueprint.save();
  }

  static async useSkill(
    matchId: string,
    userId: string,
    skill: SkillType,
    targetOpponent: boolean = true
  ): Promise<{ success: boolean; message?: string; effects?: Record<string, any> }> {
    const match = await TournamentMatchModel.findById(matchId);
    if (!match) return { success: false, message: '比赛不存在' };
    if (match.status === 'finished') return { success: false, message: '比赛已结束' };

    const skillConfig = SKILL_CONFIG[skill];
    if (!skillConfig) return { success: false, message: '无效技能' };

    const isPlayer1 = match.player1.userId.toString() === userId;
    const isPlayer2 = match.player2.userId.toString() === userId;
    if (!isPlayer1 && !isPlayer2) return { success: false, message: '你不是本场比赛的选手' };

    const self = isPlayer1 ? match.player1 : match.player2;
    const opponent = isPlayer1 ? match.player2 : match.player1;

    if (self.skillsUsed.includes(skill)) {
      const lastUse = match.liveEvents.filter(e => e.type === 'skill' && e.playerId?.toString() === userId);
      if (lastUse.length > 0 && Date.now() - lastUse[lastUse.length - 1].timestamp < skillConfig.cooldown * 1000) {
        return { success: false, message: '技能冷却中' };
      }
    }

    const user = await UserModel.findById(userId);
    if (!user || user.mana < skillConfig.manaCost) {
      return { success: false, message: '魔力不足' };
    }

    let effects: Record<string, any> = {};

    if (targetOpponent && (skill === 'speed_boost' || skill === 'direction_alter')) {
      if (opponent.shieldActive) {
        opponent.shieldActive = false;
        effects = { blocked: true, message: '对手的护盾抵御了技能' };
      } else {
        if (skill === 'speed_boost' && opponent.fireworkAttributes) {
          opponent.fireworkAttributes.launchHeight = Math.round(opponent.fireworkAttributes.launchHeight * (1 - skillConfig.effects.opponentHeightReduction));
          effects = { opponentHeightReduction: skillConfig.effects.opponentHeightReduction };
        }
        if (skill === 'direction_alter' && opponent.fireworkAttributes) {
          opponent.fireworkAttributes.explosionRadius = Math.round(opponent.fireworkAttributes.explosionRadius * (1 - skillConfig.effects.opponentRadiusReduction));
          effects = { opponentRadiusReduction: skillConfig.effects.opponentRadiusReduction };
        }
      }
    } else if (skill === 'cheer_burst') {
      self.cheers += skillConfig.effects.selfCheerBonus;
      effects = { selfCheerBonus: skillConfig.effects.selfCheerBonus, totalCheers: self.cheers };
    } else if (skill === 'defense_shield') {
      self.shieldActive = true;
      effects = { shieldActive: true };
    }

    self.skillsUsed.push(skill);
    user.mana -= skillConfig.manaCost;
    await user.save();

    this.addLiveEvent(match, 'skill', userId, { skill, effects });
    await match.save();
    await redis.del(CACHE_KEYS.match(matchId));
    await redis.publish('match_updates', JSON.stringify({ matchId, status: match.status, skillUsed: { userId, skill } }));

    return { success: true, effects };
  }

  static async getUserMatches(userId: string, limit: number = 20): Promise<ITournamentMatch[]> {
    return TournamentMatchModel.find({
      $or: [{ 'player1.userId': userId }, { 'player2.userId': userId }],
    })
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  static async getMatch(matchId: string): Promise<ITournamentMatch | null> {
    const cacheKey = CACHE_KEYS.match(matchId);
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
    const match = await TournamentMatchModel.findById(matchId);
    if (match) {
      await redis.set(cacheKey, JSON.stringify(match), 60);
    }
    return match;
  }

  static async getMatchState(matchId: string, userId?: string): Promise<{ success: boolean; match?: any; message?: string }> {
    const match = await this.getMatch(matchId);
    if (!match) {
      return { success: false, message: '比赛不存在' };
    }
    return { success: true, match };
  }

  static async getMatchEvents(matchId: string): Promise<{ success: boolean; events: any[] }> {
    const match = await this.getMatch(matchId);
    if (!match) {
      return { success: false, events: [] };
    }
    const events = (match.liveEvents || []).map(e => ({
      id: e.id,
      type: e.type,
      message: this.getEventMessage(e),
      timestamp: e.timestamp,
      playerId: e.playerId,
      data: e.data,
    }));
    return { success: true, events };
  }

  private static getEventMessage(event: any): string {
    const msgs: Record<string, string> = {
      launch: '烟花升空！',
      explosion: '烟花绽放！',
      skill: '释放技能！',
      jury: '评审打分',
      cheer: '观众喝彩！',
      phase_change: '阶段切换',
      result: '比赛结束',
    };
    return msgs[event.type] || event.type;
  }

  static async getActiveTournaments(): Promise<{ success: boolean; tournaments: any[] }> {
    const today = new Date();
    const tournament = await this.getOrCreateDailyTournament(today);
    return {
      success: true,
      tournaments: [tournament],
    };
  }

  static async registerTournament(tournamentId: string, userId: string): Promise<{ success: boolean; message?: string; tournament?: any }> {
    return this.registerPlayer(userId);
  }
}
