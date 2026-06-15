import { create } from 'zustand';
import type { Firework, FireworkAttributes, RecipeMaterial, Announcement, FestivalEvent } from '../types';
import { fireworkAPI, reportAPI } from '../api';

interface WorkshopState {
  selectedMaterials: RecipeMaterial[];
  launchAngle: number;
  selectedShape: string;
  previewAttributes: FireworkAttributes | null;
  myFireworks: Firework[];
  isCrafting: boolean;
  config: any;

  announcements: Announcement[];
  festival: FestivalEvent;

  setLaunchAngle: (angle: number) => void;
  setSelectedShape: (shape: string) => void;
  addMaterial: (material: RecipeMaterial) => void;
  removeMaterial: (order: number) => void;
  clearMaterials: () => void;
  loadConfig: () => Promise<void>;
  preview: () => Promise<void>;
  craft: (name: string, description: string, isPublic: boolean) => Promise<Firework>;
  loadMyFireworks: (page?: number) => Promise<void>;
  loadAnnouncements: () => Promise<void>;
  loadFestivalStatus: () => Promise<void>;
}

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
  selectedMaterials: [],
  launchAngle: 45,
  selectedShape: 'sphere',
  previewAttributes: null,
  myFireworks: [],
  isCrafting: false,
  config: null,

  announcements: [],
  festival: { isActive: false, critRateBonus: 0, totalTrades: 0 },

  setLaunchAngle: (angle) => set({ launchAngle: angle }),
  setSelectedShape: (shape) => set({ selectedShape: shape }),

  addMaterial: (material) => {
    const materials = [...get().selectedMaterials];
    material.order = materials.length + 1;
    materials.push(material);
    set({ selectedMaterials: materials, previewAttributes: null });
  },

  removeMaterial: (order) => {
    const materials = get().selectedMaterials
      .filter((m) => m.order !== order)
      .map((m, i) => ({ ...m, order: i + 1 }));
    set({ selectedMaterials: materials, previewAttributes: null });
  },

  clearMaterials: () =>
    set({ selectedMaterials: [], previewAttributes: null, launchAngle: 45, selectedShape: 'sphere' }),

  loadConfig: async () => {
    try {
      const res = await fireworkAPI.getConfig();
      set({ config: res.data || res });
    } catch (error) {
      console.error('加载配置失败', error);
    }
  },

  preview: async () => {
    const { selectedMaterials, launchAngle, selectedShape } = get();
    if (selectedMaterials.length === 0) return;

    try {
      const res = await fireworkAPI.preview({
        materials: selectedMaterials,
        launchAngle,
        shape: selectedShape,
      });
      set({ previewAttributes: res.data || res });
    } catch (error) {
      console.error('预览失败', error);
    }
  },

  craft: async (name, description, isPublic) => {
    const { selectedMaterials, launchAngle, selectedShape } = get();
    set({ isCrafting: true });
    try {
      const res = await fireworkAPI.craft({
        name,
        description,
        materials: selectedMaterials,
        launchAngle,
        shape: selectedShape,
        isPublic,
      });
      const firework = (res.data || res).firework || res.data || res;
      set({
        isCrafting: false,
        myFireworks: [firework, ...get().myFireworks],
        selectedMaterials: [],
        previewAttributes: null,
      });
      return firework;
    } catch (error) {
      set({ isCrafting: false });
      throw error;
    }
  },

  loadMyFireworks: async (page = 1) => {
    try {
      const res = await fireworkAPI.getMine({ page, limit: 20 });
      const data = res.data || res;
      set({ myFireworks: data.fireworks || data });
    } catch (error) {
      console.error('加载烟花失败', error);
    }
  },

  loadAnnouncements: async () => {
    try {
      const res = await reportAPI.getAnnouncements(10);
      const data = res.data || res;
      set({ announcements: data.announcements || data });
    } catch (error) {
      console.error('加载公告失败', error);
    }
  },

  loadFestivalStatus: async () => {
    try {
      const res = await reportAPI.getFestivalStatus();
      const data = res.data || res;
      set({ festival: data });
    } catch (error) {
      console.error('加载节日状态失败', error);
    }
  },
}));
