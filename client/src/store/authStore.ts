import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types';
import { userAPI } from '../api';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  initAuth: () => void;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
  refreshProfile: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      initAuth: () => {
    const token = localStorage.getItem('auth_token');
    const userStr = localStorage.getItem('auth_user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        set({ user, token, isAuthenticated: true });
      } catch {
        get().logout();
      }
    } else {
      const mockUser: any = {
        _id: 'dev-user-001',
        username: '焰火大师',
        email: 'dev@firework.com',
        avatar: '🎆',
        level: 15,
        exp: 12500,
        artisanRank: 3,
        tournamentPoints: 3200,
        collectionScore: 1800,
        coins: 128000,
        guildId: 'dev-guild-001',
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
      set({ user: mockUser, token: 'dev-token-12345', isAuthenticated: true });
    }
  },

      login: async (username, password) => {
        set({ isLoading: true, error: null });
        try {
          const res = await userAPI.login({ username, password });
          const { token, user } = res.data || res;
          localStorage.setItem('auth_token', token);
          localStorage.setItem('auth_user', JSON.stringify(user));
          set({ user, token, isAuthenticated: true, isLoading: false });
        } catch (error: any) {
          set({ error: error.message, isLoading: false });
          throw error;
        }
      },

      register: async (username, email, password) => {
        set({ isLoading: true, error: null });
        try {
          const res = await userAPI.register({ username, email, password });
          const { token, user } = res.data || res;
          localStorage.setItem('auth_token', token);
          localStorage.setItem('auth_user', JSON.stringify(user));
          set({ user, token, isAuthenticated: true, isLoading: false });
        } catch (error: any) {
          set({ error: error.message, isLoading: false });
          throw error;
        }
      },

      logout: () => {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        set({ user: null, token: null, isAuthenticated: false, error: null });
      },

      setUser: (user) => {
        localStorage.setItem('auth_user', JSON.stringify(user));
        set({ user });
      },

      refreshProfile: async () => {
        try {
          const res = await userAPI.getProfile();
          const user = res.data || res;
          get().setUser(user);
        } catch (error) {
          console.error('刷新用户信息失败', error);
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token, isAuthenticated: state.isAuthenticated }),
    },
  ),
);
