import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useWorkshopStore } from '../store/workshopStore';
import StatCard from '../components/common/StatCard';
import FireworkCard from '../components/common/FireworkCard';
import { userAPI, fireworkAPI, reportAPI } from '../api';
import type { Firework, MaterialInventory } from '../types';

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuthStore();
  const { myFireworks, loadMyFireworks, festival } = useWorkshopStore();
  const [inventory, setInventory] = useState<MaterialInventory[]>([]);
  const [recentFireworks, setRecentFireworks] = useState<Firework[]>([]);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    refreshProfile();
    loadMyFireworks();
    loadInventory();
    loadStats();
  }, []);

  const loadInventory = async () => {
    try {
      const res = await userAPI.getInventory();
      setInventory(res.data?.inventory || res.data || res || []);
    } catch (e) {
      console.error(e);
    }
  };

  const loadStats = async () => {
    try {
      const res = await reportAPI.getIndustryReport('weekly');
      setStats(res.data?.overview || res.data || res);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    setRecentFireworks(myFireworks.slice(0, 4));
  }, [myFireworks]);

  const gatherMaterial = async (materialId: string) => {
    try {
      await userAPI.gatherMaterial(materialId);
      await loadInventory();
      await refreshProfile();
    } catch (e) {
      console.error(e);
    }
  };

  const totalMaterials = inventory.reduce((s, m) => s + m.quantity, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">🏰</span>
            魔法工作台
          </h1>
          <p className="text-slate-400 mt-1">
            欢迎回来，{user?.username}！今天也是制作烟花的好日子
          </p>
        </div>
        {festival.isActive && (
          <div className="card-glow px-6 py-3 animate-glow">
            <div className="flex items-center gap-3">
              <span className="text-3xl animate-sparkle">🎉</span>
              <div>
                <div className="font-bold text-pink-300">烟花节进行中</div>
                <div className="text-xs text-slate-400">暴击率 +{Math.round(festival.critRateBonus * 100)}%</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon="🏆"
          label="大赛积分"
          value={user?.tournamentPoints?.toLocaleString() || 0}
          color="amber"
          onClick={() => navigate('/tournament')}
          subValue="全服排名"
        />
        <StatCard
          icon="🎆"
          label="藏品分数"
          value={user?.collectionScore?.toLocaleString() || 0}
          color="purple"
          onClick={() => navigate('/leaderboard')}
          subValue={`${myFireworks.length} 件作品`}
        />
        <StatCard
          icon="💰"
          label="金币"
          value={user?.coins?.toLocaleString() || 0}
          color="green"
          onClick={() => navigate('/market')}
        />
        <StatCard
          icon="📦"
          label="材料库存"
          value={totalMaterials}
          color="blue"
          onClick={() => navigate('/workshop')}
          subValue={`${inventory.length} 种材料`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <span>✨</span> 快速操作
              </h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { icon: '🎨', title: '开始制作', desc: '前往工坊创作', path: '/workshop', color: 'from-purple-500 to-pink-500' },
                { icon: '🏆', title: '参加大赛', desc: '今日赛事', path: '/tournament', color: 'from-amber-500 to-orange-500' },
                { icon: '🏪', title: '交易市场', desc: '买卖材料图纸', path: '/market', color: 'from-emerald-500 to-teal-500' },
                { icon: '⚔️', title: '公会系统', desc: '联合工坊', path: '/guild', color: 'from-blue-500 to-cyan-500' },
              ].map((action) => (
                <button
                  key={action.title}
                  onClick={() => navigate(action.path)}
                  className={`p-5 rounded-xl bg-gradient-to-br ${action.color} shadow-lg hover:shadow-xl transition-all hover:scale-[1.02] text-left`}
                >
                  <div className="text-3xl mb-2">{action.icon}</div>
                  <div className="font-bold text-white">{action.title}</div>
                  <div className="text-xs text-white/70 mt-1">{action.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <span>🎆</span> 最近作品
              </h2>
              <button onClick={() => navigate('/workshop')} className="text-sm text-purple-400 hover:text-purple-300">
                查看全部 →
              </button>
            </div>

            {recentFireworks.length === 0 ? (
              <div className="text-center py-16">
                <div className="text-6xl mb-4 opacity-30">🎆</div>
                <p className="text-slate-400 mb-4">还没有作品，快去制作你的第一支烟花吧！</p>
                <button onClick={() => navigate('/workshop')} className="btn-primary">
                  开始创作
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recentFireworks.map((fw) => (
                  <FireworkCard key={fw._id} firework={fw} onClick={() => {}} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-xl font-bold flex items-center gap-2 mb-5">
              <span>🌿</span> 材料采集
            </h2>
            <p className="text-sm text-slate-400 mb-4">点击材料可快速采集</p>
            <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin pr-2">
              {[
                { id: 'magic_powder', name: '魔法火药', icon: '🔥', color: 'text-orange-400' },
                { id: 'stardust', name: '星光粉', icon: '✨', color: 'text-yellow-400' },
                { id: 'mana_crystal', name: '魔力结晶', icon: '💎', color: 'text-cyan-400' },
                { id: 'flame_core', name: '烈焰核心', icon: '⚡', color: 'text-red-400' },
                { id: 'thunder_stone', name: '雷霆石', icon: '🌩️', color: 'text-violet-400' },
                { id: 'dream_dust', name: '梦幻之尘', icon: '🌈', color: 'text-pink-400' },
              ].map((mat) => {
                const inv = inventory.find((i) => i.materialId === mat.id);
                return (
                  <button
                    key={mat.id}
                    onClick={() => gatherMaterial(mat.id)}
                    className="w-full flex items-center gap-3 p-3 rounded-lg bg-slate-900/40 hover:bg-slate-800/60 border border-slate-700/50 hover:border-purple-500/30 transition-all text-left"
                  >
                    <span className="text-2xl">{mat.icon}</span>
                    <div className="flex-1">
                      <div className="font-medium">{mat.name}</div>
                      <div className="text-xs text-slate-500">
                        库存: <span className={mat.color}>{inv?.quantity || 0}</span>
                      </div>
                    </div>
                    <span className="text-xs text-slate-500 bg-slate-800 px-2 py-1 rounded">+1</span>
                  </button>
                );
              })}
            </div>
          </div>

          {stats && (
            <div className="card p-6">
              <h2 className="text-xl font-bold flex items-center gap-2 mb-5">
                <span>📊</span> 产业概览
              </h2>
              <div className="space-y-4">
                {[
                  { label: '本周制作烟花', value: stats.totalCrafted?.toLocaleString() || 0, suffix: '支', color: 'text-purple-400' },
                  { label: '本周大赛场次', value: stats.totalTournaments?.toLocaleString() || 0, suffix: '场', color: 'text-amber-400' },
                  { label: '本周交易笔数', value: stats.totalTrades?.toLocaleString() || 0, suffix: '笔', color: 'text-emerald-400' },
                  { label: '本周交易额', value: stats.tradeVolume?.toLocaleString() || 0, suffix: '金', color: 'text-pink-400' },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">{item.label}</span>
                    <span className={`font-bold ${item.color}`}>
                      {item.value} <span className="text-xs text-slate-500">{item.suffix}</span>
                    </span>
                  </div>
                ))}
              </div>
              <button
                onClick={() => navigate('/report')}
                className="w-full mt-5 btn-secondary text-sm"
              >
                查看详细报告 →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
