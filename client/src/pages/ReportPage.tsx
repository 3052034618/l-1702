import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import { reportAPI } from '../api';
import StatCard from '../components/common/StatCard';
import type { IndustryReport } from '../types';

const ReportPage: React.FC = () => {
  const { user } = useAuthStore();
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [report, setReport] = useState<IndustryReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [radarData, setRadarData] = useState<any>(null);
  const heatmapRef = useRef<HTMLDivElement>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportAPI.getIndustryReport(period);
      const data = res.data?.report || res.data || res;
      setReport(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [period]);

  const loadRadar = useCallback(async () => {
    try {
      const res = await reportAPI.getRadarChart();
      const data = res.data || res;
      setRadarData(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    loadReport();
    loadRadar();
  }, [loadReport, loadRadar]);

  const handleDownloadPDF = () => {
    const token = localStorage.getItem('auth_token');
    const url = reportAPI.downloadPDF(period);
    window.open(`${url}${url.includes('?') ? '&' : '?'}token=${token}`, '_blank');
  };

  const maxUsage = report?.materialUsage?.reduce((m, u) => Math.max(m, u.usageCount), 1) || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">📊</span>
            产业报告中心
          </h1>
          <p className="text-slate-400 mt-1">全服烟花产业数据分析与趋势报告</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1 bg-slate-800/50 rounded-lg p-1">
            <button
              onClick={() => setPeriod('weekly')}
              className={`px-4 py-2 rounded-md font-medium ${
                period === 'weekly' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
              }`}
            >
              周报
            </button>
            <button
              onClick={() => setPeriod('monthly')}
              className={`px-4 py-2 rounded-md font-medium ${
                period === 'monthly' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
              }`}
            >
              月报
            </button>
          </div>
          <button onClick={handleDownloadPDF} className="btn-primary">
            📄 导出PDF
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-4xl animate-spin">📊</div>
        </div>
      ) : (
        <>
          {report?.overview && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                icon="🎆"
                label="制作烟花"
                value={report.overview.totalCrafted?.toLocaleString() || 0}
                color="purple"
                trend={12}
              />
              <StatCard
                icon="🏆"
                label="大赛场次"
                value={report.overview.totalTournaments?.toLocaleString() || 0}
                color="amber"
                trend={8}
              />
              <StatCard
                icon="🛒"
                label="交易笔数"
                value={report.overview.totalTrades?.toLocaleString() || 0}
                color="green"
                trend={23}
              />
              <StatCard
                icon="💰"
                label="交易总额"
                value={report.overview.tradeVolume?.toLocaleString() || 0}
                color="pink"
                trend={15}
              />
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="text-lg font-bold mb-5 flex items-center gap-2">
                <span>🔥</span> 材料使用率热力图
              </h3>
              <div ref={heatmapRef} className="space-y-3">
                {report?.materialUsage?.length ? (
                  report.materialUsage.map((mat) => {
                    const percent = (mat.usageCount / maxUsage) * 100;
                    let barColor = 'from-green-500 to-emerald-400';
                    if (percent > 80) barColor = 'from-red-500 to-orange-400';
                    else if (percent > 50) barColor = 'from-yellow-500 to-amber-400';
                    else if (percent > 30) barColor = 'from-blue-500 to-cyan-400';

                    return (
                      <div key={mat.materialId}>
                        <div className="flex justify-between mb-1 text-sm">
                          <span className="flex items-center gap-2">
                            <span>
                              {mat.materialId === 'magic_powder' ? '🔥' :
                               mat.materialId === 'stardust' ? '✨' :
                               mat.materialId === 'mana_crystal' ? '💎' :
                               mat.materialId === 'flame_core' ? '⚡' :
                               mat.materialId === 'thunder_stone' ? '🌩️' :
                               mat.materialId === 'dream_dust' ? '🌈' : '🧪'}
                            </span>
                            <span className="font-medium">{mat.name}</span>
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="text-slate-400">{mat.usageCount.toLocaleString()} 次</span>
                            <span className={`text-xs font-bold ${
                              percent > 80 ? 'text-red-400' : percent > 50 ? 'text-yellow-400' : 'text-slate-400'
                            }`}>
                              {mat.percentage?.toFixed(1) || 0}%
                            </span>
                          </div>
                        </div>
                        <div className="h-4 bg-slate-900/60 rounded-full overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${barColor} rounded-full transition-all duration-1000 ease-out`}
                            style={{ width: `${Math.max(percent, 3)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-12 text-slate-500">暂无数据</div>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-5 flex items-center gap-2">
                <span>📈</span> 大赛评分趋势
              </h3>
              <div className="h-64 relative">
                {report?.tournamentScores?.length ? (
                  <div className="absolute inset-0 flex items-end gap-2 px-4 pb-8">
                    {report.tournamentScores.map((day, idx) => {
                      const maxScore = report.tournamentScores!.reduce((m, d) => Math.max(m, d.maxScore), 1);
                      const avgHeight = (day.avgScore / maxScore) * 100;
                      const maxHeight = (day.maxScore / maxScore) * 100;
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                          <div
                            className="absolute bottom-8 w-full flex flex-col gap-0.5"
                            style={{ height: 'calc(100% - 2rem)' }}
                          >
                            <div
                              className="w-full bg-gradient-to-t from-amber-500/40 to-amber-400/80 rounded-t transition-all duration-1000"
                              style={{
                                position: 'absolute',
                                bottom: 0,
                                height: `${maxHeight}%`,
                                opacity: 0.6,
                              }}
                            />
                            <div
                              className="w-full bg-gradient-to-t from-purple-600 to-pink-500 rounded-t transition-all duration-1000"
                              style={{
                                position: 'absolute',
                                bottom: 0,
                                height: `${avgHeight}%`,
                              }}
                            />
                          </div>
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs whitespace-nowrap shadow-xl">
                            <div>平均: <span className="text-purple-400 font-bold">{Math.round(day.avgScore)}</span></div>
                            <div>最高: <span className="text-amber-400 font-bold">{Math.round(day.maxScore)}</span></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-slate-500">暂无数据</div>
                )}
                <div className="absolute bottom-0 left-0 right-0 flex justify-around text-xs text-slate-500 pb-2">
                  {report?.tournamentScores?.map((day, idx) => (
                    <span key={idx}>{day.day?.slice(5) || `${idx + 1}日`}</span>
                  ))}
                </div>
              </div>
              <div className="flex justify-center gap-6 mt-4 pt-4 border-t border-slate-700/50 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-gradient-to-t from-purple-600 to-pink-500" />
                  <span className="text-slate-400">平均分</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-gradient-to-t from-amber-500/40 to-amber-400/80" />
                  <span className="text-slate-400">最高分</span>
                </div>
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-5 flex items-center gap-2">
                <span>📉</span> 交易价格走势
              </h3>
              <div className="space-y-4 max-h-96 overflow-y-auto scrollbar-thin pr-2">
                {report?.priceTrends?.length ? (
                  report.priceTrends.map((trend) => {
                    const prices = trend.history?.map((h) => h.price) || [];
                    const minPrice = Math.min(...prices, 1);
                    const maxPrice = Math.max(...prices, 1);
                    const currentPrice = prices[prices.length - 1] || 0;
                    const prevPrice = prices[prices.length - 2] || currentPrice;
                    const change = ((currentPrice - prevPrice) / prevPrice) * 100;

                    return (
                      <div key={trend.itemId} className="p-4 bg-slate-900/40 rounded-xl border border-slate-700/50">
                        <div className="flex items-center justify-between mb-3">
                          <div className="font-bold">{trend.name}</div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-bold text-amber-400">
                              💰 {currentPrice.toLocaleString()}
                            </span>
                            <span className={`text-xs font-medium ${change >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {change >= 0 ? '↑' : '↓'} {Math.abs(change).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="h-12 flex items-end gap-0.5">
                          {trend.history?.map((h, i) => {
                            const h1 = ((h.price - minPrice) / Math.max(maxPrice - minPrice, 1)) * 100;
                            const color = i === trend.history!.length - 1
                              ? 'bg-purple-500'
                              : 'bg-purple-500/40';
                            return (
                              <div
                                key={i}
                                className={`flex-1 rounded-t ${color} transition-all`}
                                style={{ height: `${Math.max(h1, 5)}%` }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-12 text-slate-500">暂无数据</div>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-5 flex items-center gap-2">
                <span>🎯</span> 个人属性雷达图
              </h3>
              {radarData ? (
                <div className="h-80 relative">
                  <svg viewBox="0 0 400 400" className="w-full h-full">
                    {[...Array(5)].map((_, i) => (
                      <polygon
                        key={i}
                        points={Array.from({ length: 6 }, (_, j) => {
                          const angle = (Math.PI * 2 * j) / 6 - Math.PI / 2;
                          const r = 40 + i * 32;
                          const x = 200 + Math.cos(angle) * r;
                          const y = 200 + Math.sin(angle) * r;
                          return `${x},${y}`;
                        }).join(' ')}
                        fill="none"
                        stroke="rgba(148,163,184,0.2)"
                        strokeWidth="1"
                      />
                    ))}
                    {Array.from({ length: 6 }, (_, j) => {
                      const angle = (Math.PI * 2 * j) / 6 - Math.PI / 2;
                      const x = 200 + Math.cos(angle) * 160;
                      const y = 200 + Math.sin(angle) * 160;
                      const lx = 200 + Math.cos(angle) * 190;
                      const ly = 200 + Math.sin(angle) * 190;
                      const labels = ['视觉', '色彩', '造型', '创意', '高度', '半径'];
                      return (
                        <g key={j}>
                          <line x1="200" y1="200" x2={x} y2={y} stroke="rgba(148,163,184,0.2)" />
                          <text x={lx} y={ly} fill="#94a3b8" fontSize="12" textAnchor="middle" dominantBaseline="middle">
                            {labels[j]}
                          </text>
                        </g>
                      );
                    })}
                    <polygon
                      points={Array.from({ length: 6 }, (_, j) => {
                        const keys = ['visual', 'color', 'shape', 'creativity', 'height', 'radius'];
                        const val = radarData[keys[j]] || 0;
                        const angle = (Math.PI * 2 * j) / 6 - Math.PI / 2;
                        const r = (val / 100) * 160;
                        const x = 200 + Math.cos(angle) * r;
                        const y = 200 + Math.sin(angle) * r;
                        return `${x},${y}`;
                      }).join(' ')}
                      fill="rgba(168,85,247,0.3)"
                      stroke="#a855f7"
                      strokeWidth="2"
                    />
                    {Array.from({ length: 6 }, (_, j) => {
                      const keys = ['visual', 'color', 'shape', 'creativity', 'height', 'radius'];
                      const val = radarData[keys[j]] || 0;
                      const angle = (Math.PI * 2 * j) / 6 - Math.PI / 2;
                      const r = (val / 100) * 160;
                      const x = 200 + Math.cos(angle) * r;
                      const y = 200 + Math.sin(angle) * r;
                      return (
                        <circle key={j} cx={x} cy={y} r="4" fill="#ec4899" stroke="#fff" strokeWidth="1" />
                      );
                    })}
                  </svg>
                </div>
              ) : (
                <div className="flex items-center justify-center h-64 text-slate-500">暂无数据</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>👨‍🎨</span> 顶级工匠排名
              </h3>
              <div className="space-y-2">
                {report?.topArtisans?.length ? (
                  report.topArtisans.slice(0, 8).map((artisan, idx) => {
                    const medals = ['🥇', '🥈', '🥉'];
                    return (
                      <div
                        key={artisan.userId}
                        className={`flex items-center gap-4 p-3 rounded-xl transition-all ${
                          idx < 3 ? 'bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/20' : 'bg-slate-900/40'
                        }`}
                      >
                        <span className="text-2xl w-8 text-center">
                          {idx < 3 ? medals[idx] : `#${idx + 1}`}
                        </span>
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center font-bold">
                          {artisan.username.charAt(0)}
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">{artisan.username}</div>
                          <div className="text-xs text-slate-500">制作 {artisan.crafted} 件</div>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-bold text-amber-400">{artisan.score.toLocaleString()}</div>
                          <div className="text-xs text-slate-500">藏品分</div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-8 text-slate-500">暂无数据</div>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>🎮</span> 精彩对局
              </h3>
              <div className="space-y-2">
                {report?.topTournaments?.length ? (
                  report.topTournaments.slice(0, 5).map((match, idx) => {
                    const maxScore = Math.max(...match.scores, 1);
                    return (
                      <div key={match.matchId} className="p-4 bg-slate-900/40 rounded-xl">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs badge badge-blue">对局 #{idx + 1}</span>
                          <span className="text-xs text-slate-500">
                            最高分: <span className="text-amber-400 font-bold">{Math.max(...match.scores)}</span>
                          </span>
                        </div>
                        <div className="space-y-2">
                          {match.players.map((player, pIdx) => (
                            <div key={pIdx} className="flex items-center gap-3">
                              <div className="w-6 text-sm text-slate-500 text-center">{pIdx + 1}</div>
                              <div className="flex-1 text-sm truncate">{player}</div>
                              <div className="w-32 h-2 bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    match.scores[pIdx] === maxScore
                                      ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                                      : 'bg-gradient-to-r from-purple-500 to-pink-500'
                                  }`}
                                  style={{ width: `${(match.scores[pIdx] / maxScore) * 100}%` }}
                                />
                              </div>
                              <span className={`text-sm w-12 text-right font-bold ${
                                match.scores[pIdx] === maxScore ? 'text-amber-400' : 'text-slate-300'
                              }`}>
                                {match.scores[pIdx]}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-8 text-slate-500">暂无数据</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ReportPage;
