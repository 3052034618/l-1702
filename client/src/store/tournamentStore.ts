import { create } from 'zustand';
import type { Match, MatchEvent, Skill } from '../types';
import { tournamentAPI } from '../api';
import { socket } from '../socket';

interface TournamentState {
  dailyTournament: any;
  currentMatch: Match | null;
  isMatching: boolean;
  matchEvents: MatchEvent[];
  availableSkills: Skill[];
  skillCooldowns: Record<string, number>;
  error: string | null;

  loadDaily: () => Promise<void>;
  enroll: () => Promise<void>;
  submitFirework: (fireworkId: string) => Promise<void>;
  useSkill: (skillId: string, targetId?: string) => Promise<void>;
  loadMatch: (matchId: string) => Promise<void>;
  setCurrentMatch: (match: Match | null) => void;
  addEvent: (event: MatchEvent) => void;
  clearMatch: () => void;
}

export const useTournamentStore = create<TournamentState>((set, get) => ({
  dailyTournament: null,
  currentMatch: null,
  isMatching: false,
  matchEvents: [],
  availableSkills: [
    {
      id: 'speed_launch',
      name: '加速升空',
      icon: '🚀',
      description: '自身升空高度+20%，对手升空高度-10%',
      category: 'attack',
      cooldown: 30,
    },
    {
      id: 'direction_shift',
      name: '变向扩散',
      icon: '🧭',
      description: '自身绽放半径+25%，对手绽放半径-15%',
      category: 'attack',
      cooldown: 35,
    },
    {
      id: 'audience_cheer',
      name: '观众欢呼',
      icon: '📣',
      description: '自身观众喝彩值+30点',
      category: 'buff',
      cooldown: 25,
    },
    {
      id: 'magic_shield',
      name: '魔力护盾',
      icon: '🛡️',
      description: '免疫下一次对手技能攻击',
      category: 'defense',
      cooldown: 40,
    },
  ],
  skillCooldowns: {},
  error: null,

  loadDaily: async () => {
    try {
      const res = await tournamentAPI.getDaily();
      set({ dailyTournament: res.data || res });
    } catch (error) {
      console.error('加载每日大赛失败', error);
    }
  },

  enroll: async () => {
    const { dailyTournament } = get();
    if (!dailyTournament) throw new Error('大赛未开放');
    set({ isMatching: true });
    try {
      const res = await tournamentAPI.enroll(dailyTournament._id);
      const data = res.data || res;
      socket.emit('joinMatch', data.matchId || data._id);
    } catch (error) {
      set({ isMatching: false });
      throw error;
    }
  },

  submitFirework: async (fireworkId) => {
    const { currentMatch } = get();
    if (!currentMatch) throw new Error('未在比赛中');
    await tournamentAPI.submitFirework(currentMatch._id, fireworkId);
  },

  useSkill: async (skillId, targetId) => {
    const { currentMatch, skillCooldowns } = get();
    if (!currentMatch) throw new Error('未在比赛中');
    if (skillCooldowns[skillId] > 0) throw new Error('技能冷却中');

    try {
      await tournamentAPI.useSkill(currentMatch._id, skillId, targetId);
      const skill = get().availableSkills.find((s) => s.id === skillId);
      if (skill) {
        set({
          skillCooldowns: { ...skillCooldowns, [skillId]: skill.cooldown },
        });
      }
    } catch (error) {
      throw error;
    }
  },

  loadMatch: async (matchId) => {
    try {
      const res = await tournamentAPI.getMatchStatus(matchId);
      const match = res.data || res;
      set({ currentMatch: match });
      socket.emit('joinMatch', matchId);
    } catch (error) {
      console.error('加载比赛失败', error);
    }
  },

  setCurrentMatch: (match) => {
    set({ currentMatch: match, isMatching: false });
  },

  addEvent: (event) => {
    set({ matchEvents: [...get().matchEvents, event] });
  },

  clearMatch: () => {
    set({
      currentMatch: null,
      matchEvents: [],
      isMatching: false,
      skillCooldowns: {},
    });
  },
}));
