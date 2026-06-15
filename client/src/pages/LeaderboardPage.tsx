import React, { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { reportAPI } from '../api';
import type { LeaderboardEntry } from '../types';

type LeaderboardType = 'collection' | 'tournament' | 'guild';

const TYPE_CONFIG: Record<LeaderboardType, {
  label: string;
  icon: string;
  color: string;
  valueLabel: string;
  description: string;
}> = {
  collection: {
    label: '烟花藏品榜',
    icon: '🎆',
    color: 'from-purple-500 to-pink-500',
    valueLabel: '藏品分',
    description: '基于收藏的烟花稀有度和数量排名',
  },
  tournament: {
    label: '大赛积分榜',
    icon: '🏆',
    color: 'from-amber-500 to-orange-500',
    valueLabel: '大赛积分',
    description: '基于每日大赛成绩累积排名',
  },
  guild: {
    label: '公会贡献榜',
    icon: '⚔️',
    color: 'from-blue-500 to-cyan-500',
    valueLabel: '贡献值',
    description: '基于公会集体贡献和活动排名',
  },
};

const LeaderboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const [activeType, setActiveType] = useState<LeaderboardType>('collection');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [myRank, setMyRank] = useState<LeaderboardEntry | null>(null);

  const config = TYPE_CONFIG[activeType];

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportAPI.getLeaderboard(activeType, 50);
      const data = res.data?.entries || res.data || res || [];
      setEntries(data);

      const me = data.find((e: LeaderboardEntry) => e.userId === user?._id);
      if (me) {
        setMyRank(me);
      } else if (user) {
        setMyRank({
          userId: user._id,
          username: user.username,
          value: activeType === 'collection'
            ? user.collectionScore
            : activeType === 'tournament'
            ? user.tournamentPoints
            : 0,
          rank: -1,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [activeType, user?._id, user?.username, user?.collectionScore, user?.tournamentPoints]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const refreshInterval = React.useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    refreshInterval.current = setInterval(loadLeaderboard, 30000);
    return () => {
      if (refreshInterval.current) clearInterval(refreshInterval.current);
    };
  }, [loadLeaderboard]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <span className="animate-sparkle">🥇</span>
          全服排行榜
        </h1>
        <p className="text-slate-400 mt-1">实时更新全服最强烟花师排名</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(Object.keys(TYPE_CONFIG) as LeaderboardType[]).map((type) => {
          const cfg = TYPE_CONFIG[type];
          return (
            <button
              key={type}
              onClick={() => setActiveType(type)}
              className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
                activeType === type
                  ? `bg-gradient-to-r ${cfg.color} shadow-lg text-white`
                  : 'bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className="text-xl">{cfg.icon}</span>
              {cfg.label}
            </button>
          );
        })}
      </div>

      <div className={`card-glow p-6 bg-gradient-to-r ${config.color} opacity-10`}>
        <div className="flex items-center gap-4">
          <div className="text-5xl">{config.icon}</div>
          <div>
            <h2 className="text-2xl font-bold">{config.label}</h2>
            <p className="text-slate-400 text-sm mt-1">{config.description}</p>
          </div>
          <div className="flex-1" />
          <button
            onClick={loadLeaderboard}
            disabled={loading}
            className="px-4 py-2 bg-slate-800/50 rounded-lg hover:bg-slate-700/50 text-sm flex items-center gap-2"
          >
            {loading ? (
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                <path fill="currentColor" className="opacity-75" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
            ) : (
              '🔄'
            )}
            {loading ? '刷新中' : '刷新'}
          </button>
        </div>
      </div>

      {entries.length >= 3 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {[1, 0, 2].map((posIndex) => {
            const pos = posIndex + 1;
            const entry = entries[posIndex];
            if (!entry) return null;
            const medals = ['🥇', '🥈', '🥉'];
            const medals2 = ['from-amber-400 via-yellow-400 to-amber-500', 'from-slate-300 via-slate-200 to-slate-400', 'from-orange-700 via-amber-600 to-orange-800'];
            const sizes = pos === 1 ? 'scale-105 md:order-2' : pos === 2 ? 'md:order-1 md:translate-y-4' : 'md:order-3 md:translate-y-4';

            return (
              <div
                key={entry.userId}
                className={`card p-6 text-center transition-transform ${sizes}`}
                style={{
                  background: pos === 1
                    ? 'linear-gradient(180deg, rgba(251,191,36,0.15) 0%, rgba(30,41,59,0.8) 60%)'
                    : undefined,
                  borderColor: pos === 1 ? 'rgba(251,191,36,0.4)' : undefined,
                }}
              >
                <div className="text-5xl mb-2">{medals[posIndex]}</div>
                <div
                  className={`w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br ${medals2[posIndex]} flex items-center justify-center text-3xl font-bold shadow-xl`}
                >
                  {entry.username.charAt(0).toUpperCase()}
                </div>
                <h3 className="text-xl font-bold mb-1">{entry.username}</h3>
                {entry.change !== undefined && (
                  <div className={`text-xs mb-2 ${
                    entry.change > 0 ? 'text-emerald-400' : entry.change < 0 ? 'text-red-400' : 'text-slate-500'
                  }`}>
                    {entry.change > 0 ? `↑ ${entry.change}` : entry.change < 0 ? `↓ ${Math.abs(entry.change)}` : '— 稳定'}
                  </div>
                )}
                <div className="pt-4 border-t border-slate-700/50">
                  <div className="text-3xl font-bold text-amber-400 mb-1">
                    {entry.value.toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-400">{config.valueLabel}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {myRank && (
        <div
          className={`card p-4 border-2 ${
            myRank.rank > 0 && myRank.rank <= 100
              ? 'border-amber-500/50 bg-amber-500/5'
              : 'border-purple-500/30 bg-purple-500/5'
          }`}
        >
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center font-bold">
              👤
            </div>
            <div className="font-medium">我的排名</div>
            <div className="flex-1" />
            <div className="text-sm text-slate-400 mr-6">{config.valueLabel}</div>
            <div className={`text-2xl font-bold ${myRank.rank > 0 ? 'text-amber-400' : 'text-slate-500'} mr-8`}>
              {myRank.rank > 0 ? `#${myRank.rank}` : '未上榜'}
            </div>
            <div className="text-xl font-bold text-purple-400">
              {myRank.value.toLocaleString()}
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-900/60 text-slate-400 text-sm border-b border-slate-700/50">
                <th className="py-4 px-6 text-left font-medium w-24">排名</th>
                <th className="py-4 px-6 text-left font-medium">玩家</th>
                <th className="py-4 px-6 text-left font-medium w-32">变化</th>
                <th className="py-4 px-6 text-right font-medium w-48">{config.valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-16 text-center text-slate-500">
                    <div className="text-4xl animate-spin inline-block">⏳</div>
                    <p className="mt-4">加载排行榜数据中...</p>
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-16 text-center text-slate-500">
                    <div className="text-5xl opacity-30 mb-4">🏆</div>
                    <p>暂无排行数据</p>
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => {
                  const isMe = entry.userId === user?._id;
                  const medals = ['🥇', '🥈', '🥉'];
                  return (
                    <tr
                      key={entry.userId}
                      className={`border-b border-slate-700/30 last:border-0 transition-all ${
                        isMe ? 'bg-purple-500/10' : 'hover:bg-slate-800/30'
                      } ${entry.rank <= 3 ? '' : ''}`}
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <span className={`text-xl w-8 text-center font-bold ${
                            entry.rank === 1 ? 'text-amber-400' :
                            entry.rank === 2 ? 'text-slate-300' :
                            entry.rank === 3 ? 'text-orange-600' :
                            'text-slate-500'
                          }`}>
                            {entry.rank <= 3 ? medals[entry.rank - 1] : `#${entry.rank}`}
                          </span>
                          {isMe && <span className="text-xs badge badge-purple">我</span>}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold shadow-md ${
                            entry.rank === 1 ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-900' :
                            entry.rank === 2 ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-800' :
                            entry.rank === 3 ? 'bg-gradient-to-br from-orange-600 to-amber-700 text-white' :
                            'bg-gradient-to-br from-purple-600 to-pink-600 text-white'
                          }`}>
                            {entry.username.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium">{entry.username}</div>
                            {entry.rank <= 10 && (
                              <div className="text-xs text-slate-500">
                                {entry.rank === 1 ? '🏆 传奇烟花师' :
                                 entry.rank <= 3 ? '✨ 顶级工匠' :
                                 entry.rank <= 10 ? '🌟 精英工匠' : ''}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        {entry.change !== undefined ? (
                          <span
                            className={`text-sm font-medium flex items-center gap-1 ${
                              entry.change > 0 ? 'text-emerald-400' : entry.change < 0 ? 'text-red-400' : 'text-slate-500'
                            }`}
                          >
                            {entry.change > 0 ? '↑' : entry.change < 0 ? '↓' : '→'}
                            {Math.abs(entry.change)}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className={`text-xl font-bold ${
                          entry.rank === 1 ? 'text-amber-400' :
                          entry.rank === 2 ? 'text-slate-200' :
                          entry.rank === 3 ? 'text-orange-400' :
                          'text-purple-300'
                        }`}>
                          {entry.value.toLocaleString()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {entries.length > 0 && (
          <div className="p-4 border-t border-slate-700/50 flex items-center justify-between text-sm text-slate-500">
            <span>共 {entries.length} 位玩家上榜</span>
            <span>排行榜每30秒自动刷新</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: '🎨',
            title: '提升藏品分',
            tips: [
              '制作高品质烟花获得更多积分',
              '收集不同稀有度的烟花',
              '获得特殊特效的烟花额外加分',
              '通过首席烟花师认证加成',
            ],
          },
          {
            icon: '🏆',
            title: '提升大赛积分',
            tips: [
              '每日参加大赛获得基础分',
              '获胜获得额外奖励积分',
              '使用技能干扰对手赢得比赛',
              '适应天气环境选择合适烟花',
            ],
          },
          {
            icon: '⚔️',
            title: '提升公会贡献',
            tips: [
              '向公会金库捐献金币和材料',
              '代表公会参加团队赛事',
              '升级工坊和仓库建筑',
              '招募新成员壮大公会',
            ],
          },
        ].map((card) => (
          <div key={card.title} className="card p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-3xl">{card.icon}</span>
              <h3 className="font-bold text-lg">{card.title}</h3>
            </div>
            <ul className="space-y-2">
              {card.tips.map((tip, idx) => (
                <li key={idx} className="flex gap-2 text-sm text-slate-400">
                  <span className="text-purple-400">✓</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

export default LeaderboardPage;
