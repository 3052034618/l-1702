import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useTournamentStore } from '../store/tournamentStore';
import { useWorkshopStore } from '../store/workshopStore';
import { socketManager } from '../socket';
import FireworkCard from '../components/common/FireworkCard';
import StatCard from '../components/common/StatCard';
import type { Firework, Match, MatchPlayer } from '../types';

const WEATHER_CONFIG: Record<string, { name: string; icon: string; desc: string }> = {
  sunny: { name: '晴朗', icon: '☀️', desc: '标准条件' },
  cloudy: { name: '多云', icon: '⛅', desc: '高度-5% 半径+10%' },
  rainy: { name: '小雨', icon: '🌧️', desc: '高度-15% 视觉-10%' },
  windy: { name: '微风', icon: '🌬️', desc: '半径+15% 造型-5%' },
  foggy: { name: '雾天', icon: '🌫️', desc: '视觉-20% 特效+10%' },
  stormy: { name: '雷暴', icon: '⛈️', desc: '高度+15% 风险提高' },
};

const PHASE_NAMES: Record<string, { text: string; color: string }> = {
  waiting: { text: '等待中', color: 'text-slate-400' },
  launching: { text: '升空阶段', color: 'text-blue-400 animate-pulse' },
  bursting: { text: '绽放阶段', color: 'text-pink-400 animate-pulse' },
  scoring: { text: '评审中', color: 'text-amber-400 animate-pulse' },
  finished: { text: '已结束', color: 'text-emerald-400' },
};

const TournamentPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { myFireworks, loadMyFireworks } = useWorkshopStore();
  const {
    dailyTournament,
    currentMatch,
    isMatching,
    matchEvents,
    availableSkills,
    skillCooldowns,
    loadDaily,
    enroll,
    submitFirework,
    useSkill,
    setCurrentMatch,
    addEvent,
    clearMatch,
  } = useTournamentStore();

  const [showFireworkSelect, setShowFireworkSelect] = useState(false);
  const [error, setError] = useState('');
  const [cooldownTimers, setCooldownTimers] = useState<Record<string, number>>({});

  useEffect(() => {
    loadDaily();
    loadMyFireworks();

    const off1 = socketManager.on('matchUpdate', (match: Match) => {
      setCurrentMatch(match);
    });

    const off2 = socketManager.on('matchEvent', (event: any) => {
      addEvent(event);
    });

    return () => {
      off1();
      off2();
    };
  }, []);

  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];
    Object.keys(skillCooldowns).forEach((skillId) => {
      if (skillCooldowns[skillId] > 0) {
        const timer = setInterval(() => {
          setCooldownTimers((prev) => ({
            ...prev,
            [skillId]: Math.max(0, (prev[skillId] || skillCooldowns[skillId]) - 1),
          }));
        }, 1000);
        timers.push(timer);
      }
    });
    return () => timers.forEach(clearInterval);
  }, [skillCooldowns]);

  const handleEnroll = useCallback(async () => {
    setError('');
    try {
      await enroll();
    } catch (e: any) {
      setError(e.message);
    }
  }, [enroll]);

  const handleSelectFirework = async (fw: Firework) => {
    try {
      await submitFirework(fw._id);
      setShowFireworkSelect(false);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleUseSkill = async (skillId: string, targetId?: string) => {
    try {
      await useSkill(skillId, targetId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const me: MatchPlayer | undefined = currentMatch?.players.find(
    (p) => p.userId === user?._id,
  );
  const hasSubmitted = !!me?.fireworkId;
  const weather = currentMatch ? WEATHER_CONFIG[currentMatch.weather] : null;
  const phase = currentMatch ? PHASE_NAMES[currentMatch.phase] : PHASE_NAMES.waiting;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">🏆</span>
            烟花大赛
          </h1>
          <p className="text-slate-400 mt-1">提交作品，实时对战，争夺顶级烟花师荣耀</p>
        </div>
        {currentMatch && (
          <button onClick={clearMatch} className="btn-secondary">
            退出比赛
          </button>
        )}
      </div>

      {!currentMatch && !isMatching ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-glow p-8">
              <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="text-8xl animate-float">🏆</div>
                <div className="flex-1 text-center md:text-left">
                  <h2 className="text-2xl font-bold mb-2">每日烟花大赛</h2>
                  <p className="text-slate-400 mb-4">
                    与全服烟花师同场竞技，展现你的创作才华！
                  </p>
                  <div className="grid grid-cols-3 gap-3 mb-4 max-w-lg mx-auto md:mx-0">
                    <StatCard icon="🎮" label="今日场次" value={dailyTournament?.matches?.length || 0} color="purple" />
                    <StatCard icon="👥" label="参赛人数" value={(dailyTournament?.matches?.length || 0) * 4} color="blue" />
                    <StatCard icon="🎁" label="奖励池" value="100,000" color="amber" />
                  </div>
                  <button
                    onClick={handleEnroll}
                    disabled={!dailyTournament || dailyTournament.status !== 'pending'}
                    className="btn-primary text-lg px-8 py-4"
                  >
                    🚀 立即报名参赛
                  </button>
                  {error && <div className="mt-3 text-red-400 text-sm">{error}</div>}
                </div>
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>📜</span> 赛事规则
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                {[
                  { icon: '🎯', title: '自由创作', desc: '使用任意材料组合打造烟花' },
                  { icon: '⚡', title: '实时对战', desc: '4人同场竞技，实时展示效果' },
                  { icon: '🎭', title: '技能干扰', desc: '使用技能为对手制造障碍' },
                  { icon: '🌦️', title: '天气影响', desc: '现场天气会改变烟花效果' },
                  { icon: '👨‍⚖️', title: '评审打分', desc: '3名评审按偏好独立评分' },
                  { icon: '📣', title: '观众喝彩', desc: '观众支持度影响最终成绩' },
                ].map((r) => (
                  <div key={r.title} className="flex gap-3 p-3 bg-slate-900/40 rounded-lg">
                    <span className="text-2xl">{r.icon}</span>
                    <div>
                      <div className="font-medium">{r.title}</div>
                      <div className="text-slate-400 text-xs">{r.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>⚔️</span> 可用技能
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {availableSkills.map((skill) => (
                  <div
                    key={skill.id}
                    className={`p-4 rounded-xl border transition-all ${
                      skill.category === 'attack'
                        ? 'bg-red-900/20 border-red-500/30'
                        : skill.category === 'buff'
                        ? 'bg-emerald-900/20 border-emerald-500/30'
                        : 'bg-blue-900/20 border-blue-500/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{skill.icon}</span>
                      <span
                        className={`text-xs badge ${
                          skill.category === 'attack'
                            ? 'bg-red-500/30 text-red-300'
                            : skill.category === 'buff'
                            ? 'bg-emerald-500/30 text-emerald-300'
                            : 'bg-blue-500/30 text-blue-300'
                        }`}
                      >
                        {skill.category === 'attack' ? '攻击' : skill.category === 'buff' ? '增益' : '防御'}
                      </span>
                    </div>
                    <div className="font-bold">{skill.name}</div>
                    <div className="text-xs text-slate-400 mt-1">{skill.description}</div>
                    <div className="text-xs text-slate-500 mt-2">冷却: {skill.cooldown}s</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="card p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>🌤️</span> 今日天气
              </h3>
              <div className="space-y-2">
                {Object.entries(WEATHER_CONFIG).map(([id, w]) => (
                  <div
                    key={id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-slate-900/40 border border-slate-700/50"
                  >
                    <span className="text-3xl">{w.icon}</span>
                    <div className="flex-1">
                      <div className="font-medium">{w.name}</div>
                      <div className="text-xs text-slate-500">{w.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>🎁</span> 赛事奖励
              </h3>
              <div className="space-y-3">
                {[
                  { rank: '🥇', label: '冠军', coins: 5000, points: 500, extra: '稀有图纸' },
                  { rank: '🥈', label: '亚军', coins: 3000, points: 300, extra: '史诗材料' },
                  { rank: '🥉', label: '季军', coins: 1500, points: 150, extra: '精良材料' },
                  { rank: '🎖️', label: '参与', coins: 200, points: 50, extra: '经验加成' },
                ].map((r) => (
                  <div key={r.label} className="flex items-center gap-3 p-3 bg-slate-900/40 rounded-lg">
                    <span className="text-2xl">{r.rank}</span>
                    <div className="flex-1">
                      <div className="font-medium">{r.label}</div>
                      <div className="text-xs text-slate-400">
                        💰{r.coins} · 🏆{r.points}分 · {r.extra}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {isMatching && (
            <div className="card-glow p-12 text-center">
              <div className="text-6xl mb-4 animate-spin">🔮</div>
              <h2 className="text-2xl font-bold mb-2">正在匹配对手...</h2>
              <p className="text-slate-400">正在为您寻找实力相当的烟花师</p>
              <div className="mt-6 flex justify-center gap-2">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="w-4 h-4 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 animate-pulse"
                    style={{ animationDelay: `${i * 0.2}s` }}
                  />
                ))}
              </div>
            </div>
          )}

          {currentMatch && (
            <>
              <div className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-6">
                    <div>
                      <div className="text-xs text-slate-400">比赛阶段</div>
                      <div className={`text-xl font-bold ${phase.color}`}>{phase.text}</div>
                    </div>
                    {weather && (
                      <div className="flex items-center gap-3 px-4 py-2 bg-slate-900/50 rounded-lg">
                        <span className="text-3xl">{weather.icon}</span>
                        <div>
                          <div className="font-bold">{weather.name}</div>
                          <div className="text-xs text-slate-400">{weather.desc}</div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {!hasSubmitted && currentMatch.phase === 'waiting' && (
                      <button
                        onClick={() => setShowFireworkSelect(true)}
                        className="btn-success"
                      >
                        🎆 提交烟花
                      </button>
                    )}
                    {hasSubmitted && (
                      <span className="badge badge-green">✓ 已提交作品</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {currentMatch.players.map((player, idx) => {
                    const isMe = player.userId === user?._id;
                    return (
                      <div
                        key={player.userId}
                        className={`p-5 rounded-xl border-2 transition-all ${
                          isMe
                            ? 'bg-gradient-to-br from-purple-900/40 to-pink-900/40 border-purple-500/50 shadow-xl shadow-purple-500/20'
                            : 'bg-slate-900/40 border-slate-700/50'
                        } ${
                          currentMatch.winnerId === player.userId
                            ? 'ring-2 ring-amber-400 animate-pulse'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs badge badge-blue">#{idx + 1}</span>
                          {isMe && <span className="text-xs badge badge-purple">你</span>}
                          {currentMatch.winnerId === player.userId && (
                            <span className="text-2xl">🏆</span>
                          )}
                        </div>
                        <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl font-bold shadow-lg">
                          {player.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="text-center font-bold mb-3">{player.username}</div>

                        {player.firework ? (
                          <div className="space-y-2 text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">观众</span>
                              <span className="font-medium text-pink-400">📣 {player.audienceCheer}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">评审</span>
                              <span className="font-medium text-amber-400">👨‍⚖️ {player.juryScore}</span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                              <span className="text-slate-400">总分</span>
                              <span className="text-lg font-bold text-emerald-400">
                                {Math.round(player.totalScore)}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center text-slate-500 text-sm py-4">
                            等待提交...
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {currentMatch.phase !== 'finished' && hasSubmitted && (
                <div className="card p-6">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <span>⚡</span> 技能面板
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {availableSkills.map((skill) => {
                      const cd = cooldownTimers[skill.id] || 0;
                      return (
                        <button
                          key={skill.id}
                          onClick={() => handleUseSkill(skill.id)}
                          disabled={cd > 0 || currentMatch.phase === 'scoring'}
                          className={`p-5 rounded-xl border-2 transition-all relative overflow-hidden ${
                            cd > 0
                              ? 'bg-slate-800/50 border-slate-700 opacity-60 cursor-not-allowed'
                              : skill.category === 'attack'
                              ? 'bg-red-900/20 border-red-500/40 hover:border-red-500 hover:shadow-lg hover:shadow-red-500/20'
                              : skill.category === 'buff'
                              ? 'bg-emerald-900/20 border-emerald-500/40 hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/20'
                              : 'bg-blue-900/20 border-blue-500/40 hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/20'
                          }`}
                        >
                          {cd > 0 && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
                              <div className="text-2xl font-bold">{cd}s</div>
                            </div>
                          )}
                          <div className="text-3xl mb-2">{skill.icon}</div>
                          <div className="font-bold">{skill.name}</div>
                          <div className="text-xs text-slate-400 mt-1">{skill.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card p-6">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <span>👨‍⚖️</span> 评审团
                  </h3>
                  <div className="space-y-3">
                    {currentMatch.jury.map((juror, idx) => (
                      <div
                        key={juror.id}
                        className="flex items-center gap-4 p-4 bg-slate-900/40 rounded-xl border border-slate-700/50"
                      >
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-xl font-bold">
                          {juror.avatar}
                        </div>
                        <div className="flex-1">
                          <div className="font-bold">{juror.name}</div>
                          <div className="text-xs text-slate-400">{juror.style}</div>
                          <div className="flex gap-1 mt-1">
                            {juror.preferences.map((pref) => (
                              <span key={pref} className="text-xs badge bg-slate-700 text-slate-300">
                                {pref}
                              </span>
                            ))}
                          </div>
                        </div>
                        <span className="text-xs text-slate-500">评审 #{idx + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card p-6">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <span>📜</span> 比赛日志
                  </h3>
                  <div className="h-64 overflow-y-auto scrollbar-thin space-y-2">
                    {matchEvents.length === 0 ? (
                      <div className="text-center text-slate-500 py-12">
                        等待比赛开始...
                      </div>
                    ) : (
                      [...matchEvents].reverse().map((evt, idx) => (
                        <div
                          key={idx}
                          className="flex gap-3 p-3 bg-slate-900/40 rounded-lg border-l-4 border-purple-500/50"
                        >
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            {new Date(evt.timestamp).toLocaleTimeString('zh-CN')}
                          </span>
                          <div className="text-sm">
                            <span
                              className={`badge mr-2 ${
                                evt.type === 'skill'
                                  ? 'bg-red-500/30 text-red-300'
                                  : evt.type === 'burst'
                                  ? 'bg-pink-500/30 text-pink-300'
                                  : evt.type === 'score'
                                  ? 'bg-amber-500/30 text-amber-300'
                                  : 'bg-blue-500/30 text-blue-300'
                              }`}
                            >
                              {evt.type}
                            </span>
                            <span>{evt.data?.message || JSON.stringify(evt.data).slice(0, 50)}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {showFireworkSelect && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card max-w-5xl w-full max-h-[80vh] flex flex-col">
            <div className="p-6 border-b border-slate-700/50 flex items-center justify-between">
              <h2 className="text-xl font-bold">🎆 选择参赛烟花</h2>
              <button
                onClick={() => setShowFireworkSelect(false)}
                className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin p-6">
              {myFireworks.length === 0 ? (
                <div className="text-center py-16">
                  <span className="text-6xl opacity-20">🎆</span>
                  <p className="text-slate-400 mt-4">还没有可用的烟花，快去工坊制作吧！</p>
                  <button
                    onClick={() => {
                      setShowFireworkSelect(false);
                      navigate('/workshop');
                    }}
                    className="btn-primary mt-4"
                  >
                    前往制作
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myFireworks.map((fw) => (
                    <FireworkCard
                      key={fw._id}
                      firework={fw}
                      showActions
                      onSelect={() => handleSelectFirework(fw)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TournamentPage;
