const BASE_URL = '/api';

interface RequestOptions extends RequestInit {
  auth?: boolean;
}

class APIClient {
  private getToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  private async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { auth = true, headers, ...rest } = options;
    const url = `${BASE_URL}${endpoint}`;

    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(headers as Record<string, string>),
    };

    if (auth) {
      const token = this.getToken();
      if (token) {
        requestHeaders['Authorization'] = `Bearer ${token}`;
      }
    }

    try {
      const response = await fetch(url, {
        ...rest,
        headers: requestHeaders,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }

      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('网络请求失败');
    }
  }

  async get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async post<T>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new APIClient();

export const userAPI = {
  login: (data: { username: string; password: string }) =>
    api.post<any>('/users/login', data, { auth: false }),
  register: (data: { username: string; email: string; password: string }) =>
    api.post<any>('/users/register', data, { auth: false }),
  getProfile: () => api.get<any>('/users/profile'),
  getInventory: () => api.get<any>('/users/inventory'),
  gatherMaterial: (materialId: string) => api.post<any>(`/users/gather/${materialId}`),
};

export const fireworkAPI = {
  craft: (data: any) => api.post<any>('/fireworks/craft', data),
  preview: (data: any) => api.post<any>('/fireworks/preview', data),
  getMine: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return api.get<any>(`/fireworks/mine${query}`);
  },
  getById: (id: string) => api.get<any>(`/fireworks/${id}`),
  getConfig: () => api.get<any>('/fireworks/config', { auth: false }),
  saveRecipe: (data: any) => api.post<any>('/fireworks/recipes', data),
  getRecipes: () => api.get<any>('/fireworks/recipes'),
  reviewRecipe: (id: string, approved: boolean, comment?: string) =>
    api.post<any>(`/fireworks/recipes/${id}/review`, { approved, comment }),
  promoteApprentice: (userId: string, approved: boolean, comment?: string) =>
    api.post<any>(`/fireworks/promote/${userId}`, { approved, comment }),
};

export const tournamentAPI = {
  getDaily: () => api.get<any>('/tournaments/daily'),
  enroll: (tournamentId: string) => api.post<any>(`/tournaments/${tournamentId}/enroll`),
  getMatchStatus: (matchId: string) => api.get<any>(`/tournaments/matches/${matchId}`),
  submitFirework: (matchId: string, fireworkId: string) =>
    api.post<any>(`/tournaments/matches/${matchId}/submit`, { fireworkId }),
  useSkill: (matchId: string, skillId: string, targetId?: string) =>
    api.post<any>(`/tournaments/matches/${matchId}/skill`, { skillId, targetId }),
};

export const tradeAPI = {
  getPriceSuggestion: (itemId: string, itemType: 'material' | 'blueprint') =>
    api.get<any>(`/trades/price-suggestion?itemId=${itemId}&itemType=${itemType}`),
  createListing: (data: any) => api.post<any>('/trades/listings', data),
  cancelListing: (id: string) => api.delete<any>(`/trades/listings/${id}`),
  buyListing: (id: string) => api.post<any>(`/trades/listings/${id}/buy`),
  getListings: (params?: any) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return api.get<any>(`/trades/listings${query}`);
  },
  getMyListings: () => api.get<any>('/trades/my-listings'),
  getMyBlueprints: () => api.get<any>('/trades/blueprints'),
};

export const guildAPI = {
  create: (data: any) => api.post<any>('/guilds', data),
  getMine: () => api.get<any>('/guilds/mine'),
  search: (name: string) => api.get<any>(`/guilds/search?name=${name}`),
  join: (guildId: string) => api.post<any>(`/guilds/${guildId}/join`),
  leave: () => api.post<any>('/guilds/leave'),
  upgradeBuilding: (buildingType: 'workshop' | 'warehouse') =>
    api.post<any>(`/guilds/upgrade/${buildingType}`),
  contribute: (data: { coins?: number; materials?: Record<string, number> }) =>
    api.post<any>('/guilds/contribute', data),
  appointOfficer: (userId: string) => api.post<any>(`/guilds/appoint/${userId}`),
  dismissOfficer: (userId: string) => api.post<any>(`/guilds/dismiss/${userId}`),
};

export const reportAPI = {
  getIndustryReport: (period?: string) => {
    const query = period ? `?period=${period}` : '';
    return api.get<any>(`/reports/industry${query}`);
  },
  downloadPDF: (period?: string) => {
    const query = period ? `?period=${period}` : '';
    return `${BASE_URL}/reports/pdf${query}`;
  },
  getRadarChart: (userId?: string) => {
    const query = userId ? `?userId=${userId}` : '';
    return api.get<any>(`/reports/radar${query}`);
  },
  getLeaderboard: (type: 'collection' | 'tournament' | 'guild', limit?: number) => {
    const query = limit ? `?type=${type}&limit=${limit}` : `?type=${type}`;
    return api.get<any>(`/reports/leaderboard${query}`);
  },
  getFestivalStatus: () => api.get<any>('/reports/festival-status'),
  getAnnouncements: (limit?: number) => {
    const query = limit ? `?limit=${limit}` : '';
    return api.get<any>(`/reports/announcements${query}`);
  },
};
