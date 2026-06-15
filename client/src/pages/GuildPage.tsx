import React, { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { guildAPI } from '../api';
import StatCard from '../components/common/StatCard';
import type { Guild, GuildMember } from '../types';

const GuildPage: React.FC = () => {
  const { user, refreshProfile } = useAuthStore();
  const [guild, setGuild] = useState<Guild | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'info' | 'members' | 'upgrade' | 'search'>('info');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showContributeModal, setShowContributeModal] = useState(false);
  const [searchResults, setSearchResults] = useState<Guild[]>([]);

  const [guildName, setGuildName] = useState('');
  const [guildDesc, setGuildDesc] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [contributeCoins, setContributeCoins] = useState(0);
  const [error, setError] = useState('');

  const loadGuild = useCallback(async () => {
    setLoading(true);
    try {
      const res = await guildAPI.getMine();
      const data = res.data || res;
      if (data && data._id) {
        setGuild(data);
      } else {
        setGuild(null);
      }
    } catch (e) {
      setGuild(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGuild();
  }, [loadGuild]);

  const handleCreate = async () => {
    if (!guildName.trim()) {
      setError('请输入公会名称');
      return;
    }
    try {
      await guildAPI.create({ name: guildName, description: guildDesc });
      setShowCreateModal(false);
      setGuildName('');
      setGuildDesc('');
      await loadGuild();
      await refreshProfile();
    } catch (e: any) {
      setError(e.message || '创建失败');
    }
  };

  const handleJoin = async (guildId: string) => {
    try {
      await guildAPI.join(guildId);
      setShowJoinModal(false);
      await loadGuild();
      await refreshProfile();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleLeave = async () => {
    if (!confirm('确定要退出公会吗？')) return;
    try {
      await guildAPI.leave();
      setGuild(null);
      await refreshProfile();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const res = await guildAPI.search(searchQuery);
      setSearchResults(res.data?.guilds || res.data || res || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpgrade = async (type: 'workshop' | 'warehouse') => {
    if (!confirm(`确定升级公会${type === 'workshop' ? '工坊' : '仓库'}？`)) return;
    try {
      await guildAPI.upgradeBuilding(type);
      await loadGuild();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleContribute = async () => {
    if (contributeCoins <= 0) {
      alert('请输入贡献数量');
      return;
    }
    try {
      await guildAPI.contribute({ coins: contributeCoins });
      setShowContributeModal(false);
      setContributeCoins(0);
      await loadGuild();
      await refreshProfile();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleAppoint = async (userId: string, appoint: boolean) => {
    try {
      if (appoint) {
        await guildAPI.appointOfficer(userId);
      } else {
        await guildAPI.dismissOfficer(userId);
      }
      await loadGuild();
    } catch (e: any) {
      alert(e.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-4xl animate-spin">⚔️</div>
      </div>
    );
  }

  if (!guild) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">⚔️</span>
            公会系统
          </h1>
          <p className="text-slate-400 mt-1">加入或创建公会，共建联合烟花工坊</p>
        </div>

        <div className="card p-12 text-center">
          <div className="text-8xl mb-6 animate-float">🏰</div>
          <h2 className="text-2xl font-bold mb-2">你还没有加入任何公会</h2>
          <p className="text-slate-400 mb-8 max-w-lg mx-auto">
            创建或加入公会，享受联合工坊加成、共同升级焰火仓库、参与公会活动获得专属奖励
          </p>
          <div className="flex justify-center gap-4">
            <button onClick={() => setShowCreateModal(true)} className="btn-primary text-lg px-8 py-4">
              🏰 创建公会
            </button>
            <button onClick={() => setShowJoinModal(true)} className="btn-secondary text-lg px-8 py-4">
              🔍 寻找公会
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: '🎨', title: '联合工坊', desc: '全体成员制作加成：高度+10%、半径+10%、成功率+5%' },
            { icon: '📦', title: '焰火仓库', desc: '共享材料存储，容纳更多资源，统一管理' },
            { icon: '🏆', title: '公会活动', desc: '专属公会大赛、集体挑战、排名奖励' },
          ].map((item) => (
            <div key={item.title} className="card p-6">
              <div className="text-4xl mb-3">{item.icon}</div>
              <h3 className="font-bold text-lg mb-2">{item.title}</h3>
              <p className="text-sm text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>

        {showCreateModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="card max-w-md w-full p-6">
              <h2 className="text-xl font-bold mb-5 flex items-center gap-2">🏰 创建公会</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-2">公会名称 *</label>
                  <input
                    type="text"
                    value={guildName}
                    onChange={(e) => setGuildName(e.target.value)}
                    className="input-field"
                    placeholder="输入公会名称"
                    maxLength={20}
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-2">公会介绍</label>
                  <textarea
                    value={guildDesc}
                    onChange={(e) => setGuildDesc(e.target.value)}
                    className="input-field h-24 resize-none"
                    placeholder="介绍一下你的公会..."
                    maxLength={200}
                  />
                </div>
                <div className="p-4 bg-amber-500/10 rounded-lg border border-amber-500/30">
                  <div className="text-sm text-amber-400">创建需要 10,000 金币</div>
                  <div className="text-xs text-slate-400 mt-1">当前金币: {user?.coins?.toLocaleString() || 0}</div>
                </div>
                {error && <div className="text-red-400 text-sm text-center">{error}</div>}
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setError('');
                  }}
                  className="flex-1 btn-secondary"
                >
                  取消
                </button>
                <button onClick={handleCreate} className="flex-1 btn-primary">
                  确认创建
                </button>
              </div>
            </div>
          </div>
        )}

        {showJoinModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="card max-w-2xl w-full max-h-[80vh] flex flex-col">
              <div className="p-6 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2">🔍 寻找公会</h2>
                <button
                  onClick={() => setShowJoinModal(false)}
                  className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400"
                >
                  ✕
                </button>
              </div>
              <div className="p-6">
                <div className="flex gap-3 mb-6">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="搜索公会名称..."
                    className="input-field flex-1"
                  />
                  <button onClick={handleSearch} className="btn-primary">
                    搜索
                  </button>
                </div>

                <div className="space-y-3">
                  {searchResults.length === 0 ? (
                    <div className="text-center py-12 text-slate-500">
                      搜索公会名称找到适合的公会
                    </div>
                  ) : (
                    searchResults.map((g) => (
                      <div
                        key={g._id}
                        className="flex items-center gap-4 p-4 bg-slate-900/40 rounded-xl border border-slate-700/50"
                      >
                        <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl font-bold shadow-lg">
                          {g.name.charAt(0)}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold text-lg">{g.name}</h3>
                            <span className="badge badge-purple text-xs">Lv.{g.level}</span>
                          </div>
                          <p className="text-sm text-slate-400 mb-2 line-clamp-1">{g.description}</p>
                          <div className="flex gap-4 text-xs text-slate-500">
                            <span>👥 {g.members.length} 成员</span>
                            <span>🏭 工坊Lv.{g.workshopLevel}</span>
                            <span>📦 仓库Lv.{g.warehouseLevel}</span>
                          </div>
                        </div>
                        <button onClick={() => handleJoin(g._id)} className="btn-success">
                          加入
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const isLeader = guild.members.find((m) => m.userId === user?._id)?.role === 'leader';
  const isOfficer = isLeader || guild.members.find((m) => m.userId === user?._id)?.role === 'officer';
  const upgradeWorkshopCost = (guild.workshopLevel + 1) * 10000;
  const upgradeWarehouseCost = (guild.warehouseLevel + 1) * 8000;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">⚔️</span>
            {guild.name}
            <span className="text-base badge badge-purple">Lv.{guild.level}</span>
          </h1>
          <p className="text-slate-400 mt-1">{guild.description}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowContributeModal(true)} className="btn-secondary">
            💰 贡献
          </button>
          {!isLeader && (
            <button onClick={handleLeave} className="btn-danger !py-2 !px-4 text-sm">
              退出公会
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon="👥" label="成员" value={`${guild.members.length}/${10 + guild.level * 5}`} color="blue" />
        <StatCard icon="🏭" label="联合工坊" value={`Lv.${guild.workshopLevel}`} subValue={`高度+${Math.round(guild.workshopBonus.heightBonus * 100)}%`} color="purple" />
        <StatCard icon="📦" label="焰火仓库" value={`Lv.${guild.warehouseLevel}`} subValue={`容量 ${guild.warehouseCapacity}`} color="amber" />
        <StatCard icon="💰" label="公会金币" value={guild.coins.toLocaleString()} color="green" />
      </div>

      <div className="flex gap-2 bg-slate-800/50 rounded-lg p-1 w-fit">
        <button
          onClick={() => setActiveTab('info')}
          className={`px-5 py-2 rounded-md font-medium transition-all ${
            activeTab === 'info' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
          }`}
        >
          📋 公会信息
        </button>
        <button
          onClick={() => setActiveTab('members')}
          className={`px-5 py-2 rounded-md font-medium transition-all ${
            activeTab === 'members' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
          }`}
        >
          👥 成员列表
        </button>
        <button
          onClick={() => setActiveTab('upgrade')}
          className={`px-5 py-2 rounded-md font-medium transition-all ${
            activeTab === 'upgrade' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
          }`}
        >
          🔧 建筑升级
        </button>
      </div>

      {activeTab === 'info' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-6">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">🏭 联合工坊加成</h3>
            <div className="space-y-4">
              {[
                { label: '升空高度加成', value: `+${Math.round(guild.workshopBonus.heightBonus * 100)}%`, color: 'text-blue-400' },
                { label: '绽放半径加成', value: `+${Math.round(guild.workshopBonus.radiusBonus * 100)}%`, color: 'text-green-400' },
                { label: '制作成功率加成', value: `+${Math.round(guild.workshopBonus.successRateBonus * 100)}%`, color: 'text-purple-400' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between p-4 bg-slate-900/40 rounded-xl">
                  <span className="text-slate-300">{item.label}</span>
                  <span className={`text-xl font-bold ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">👑 公会管理层</h3>
            <div className="space-y-3">
              {guild.members
                .filter((m) => m.role !== 'member')
                .map((member) => (
                  <div
                    key={member.userId}
                    className="flex items-center gap-4 p-4 bg-slate-900/40 rounded-xl border border-purple-500/20"
                  >
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-xl font-bold shadow-lg">
                      {member.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="font-bold">{member.username}</div>
                      <span
                        className={`badge text-xs ${
                          member.role === 'leader' ? 'badge-gold' : 'badge-blue'
                        }`}
                      >
                        {member.role === 'leader' ? '👑 会长' : '⚔️ 管理员'}
                      </span>
                    </div>
                    <div className="text-right text-xs text-slate-400">
                      <div>贡献金币: {member.contribution.coins.toLocaleString()}</div>
                      <div>参与大赛: {member.contribution.tournaments}</div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'members' && (
        <div className="card p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-slate-400 text-sm border-b border-slate-700/50">
                  <th className="pb-3 font-medium">成员</th>
                  <th className="pb-3 font-medium">职位</th>
                  <th className="pb-3 font-medium">加入时间</th>
                  <th className="pb-3 font-medium">贡献金币</th>
                  <th className="pb-3 font-medium">参赛次数</th>
                  {isOfficer && <th className="pb-3 font-medium">操作</th>}
                </tr>
              </thead>
              <tbody>
                {guild.members.map((member: GuildMember) => (
                  <tr key={member.userId} className="border-b border-slate-700/30 last:border-0">
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center font-bold">
                          {member.username.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium">{member.username}</span>
                        {member.userId === user?._id && <span className="text-xs badge badge-purple">我</span>}
                      </div>
                    </td>
                    <td className="py-4">
                      <span
                        className={`badge text-xs ${
                          member.role === 'leader'
                            ? 'badge-gold'
                            : member.role === 'officer'
                            ? 'badge-blue'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {member.role === 'leader' ? '👑 会长' : member.role === 'officer' ? '⚔️ 管理员' : '👤 成员'}
                      </span>
                    </td>
                    <td className="py-4 text-slate-400">
                      {new Date(member.joinedAt).toLocaleDateString('zh-CN')}
                    </td>
                    <td className="py-4 text-amber-400 font-medium">
                      {member.contribution.coins.toLocaleString()}
                    </td>
                    <td className="py-4">{member.contribution.tournaments}</td>
                    {isOfficer && (
                      <td className="py-4">
                        {isLeader && member.role === 'member' && (
                          <button
                            onClick={() => handleAppoint(member.userId, true)}
                            className="text-xs px-3 py-1.5 bg-blue-500/20 text-blue-400 rounded hover:bg-blue-500/30"
                          >
                            任命
                          </button>
                        )}
                        {isLeader && member.role === 'officer' && (
                          <button
                            onClick={() => handleAppoint(member.userId, false)}
                            className="text-xs px-3 py-1.5 bg-slate-700/50 text-slate-400 rounded hover:bg-slate-700"
                          >
                            免职
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'upgrade' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="text-5xl">🏭</div>
              <div>
                <h3 className="text-xl font-bold">联合工坊</h3>
                <p className="text-slate-400 text-sm">提升全体成员制作加成</p>
              </div>
            </div>
            <div className="space-y-3 mb-6">
              {[
                { label: '当前等级', value: `Lv.${guild.workshopLevel}` },
                { label: '升级后等级', value: `Lv.${guild.workshopLevel + 1}` },
                {
                  label: '高度加成提升',
                  value: `+${Math.round(guild.workshopBonus.heightBonus * 100)}% → +${Math.round((guild.workshopBonus.heightBonus + 0.05) * 100)}%`,
                },
                {
                  label: '半径加成提升',
                  value: `+${Math.round(guild.workshopBonus.radiusBonus * 100)}% → +${Math.round((guild.workshopBonus.radiusBonus + 0.05) * 100)}%`,
                },
                {
                  label: '成功率加成提升',
                  value: `+${Math.round(guild.workshopBonus.successRateBonus * 100)}% → +${Math.round((guild.workshopBonus.successRateBonus + 0.03) * 100)}%`,
                },
              ].map((item) => (
                <div key={item.label} className="flex justify-between p-3 bg-slate-900/40 rounded-lg">
                  <span className="text-slate-400 text-sm">{item.label}</span>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-lg border border-amber-500/30 mb-4">
              <div>
                <div className="text-xs text-slate-400">升级需要</div>
                <div className="text-xl font-bold text-amber-400">
                  💰 {upgradeWorkshopCost.toLocaleString()} 金币
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">公会余额</div>
                <div className="font-bold">{guild.coins.toLocaleString()}</div>
              </div>
            </div>
            <button
              onClick={() => handleUpgrade('workshop')}
              disabled={guild.coins < upgradeWorkshopCost || !isOfficer}
              className="w-full btn-primary"
            >
              {isOfficer ? '🔧 升级工坊' : '需要管理员权限'}
            </button>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="text-5xl">📦</div>
              <div>
                <h3 className="text-xl font-bold">焰火仓库</h3>
                <p className="text-slate-400 text-sm">提升材料存储容量</p>
              </div>
            </div>
            <div className="space-y-3 mb-6">
              {[
                { label: '当前等级', value: `Lv.${guild.warehouseLevel}` },
                { label: '升级后等级', value: `Lv.${guild.warehouseLevel + 1}` },
                {
                  label: '存储容量',
                  value: `${guild.warehouseCapacity.toLocaleString()} → ${(guild.warehouseCapacity + 5000).toLocaleString()}`,
                },
                { label: '材料种类', value: `${Object.keys(guild.materials).length} 种` },
              ].map((item) => (
                <div key={item.label} className="flex justify-between p-3 bg-slate-900/40 rounded-lg">
                  <span className="text-slate-400 text-sm">{item.label}</span>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}

              <div className="pt-3">
                <div className="text-xs text-slate-400 mb-2">仓库材料</div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(guild.materials).length === 0 ? (
                    <span className="text-xs text-slate-500">暂无存储</span>
                  ) : (
                    Object.entries(guild.materials).slice(0, 12).map(([id, count]) => (
                      <span key={id} className="text-xs badge bg-slate-700">
                        {id}: {count}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-lg border border-amber-500/30 mb-4">
              <div>
                <div className="text-xs text-slate-400">升级需要</div>
                <div className="text-xl font-bold text-amber-400">
                  💰 {upgradeWarehouseCost.toLocaleString()} 金币
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">公会余额</div>
                <div className="font-bold">{guild.coins.toLocaleString()}</div>
              </div>
            </div>
            <button
              onClick={() => handleUpgrade('warehouse')}
              disabled={guild.coins < upgradeWarehouseCost || !isOfficer}
              className="w-full btn-primary"
            >
              {isOfficer ? '🔧 升级仓库' : '需要管理员权限'}
            </button>
          </div>
        </div>
      )}

      {showContributeModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6">
            <h2 className="text-xl font-bold mb-5 flex items-center gap-2">💰 贡献资源</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-2">贡献金币数量</label>
                <input
                  type="number"
                  min={0}
                  value={contributeCoins}
                  onChange={(e) => setContributeCoins(Math.max(0, Number(e.target.value)))}
                  className="input-field text-lg font-bold text-amber-400"
                  placeholder="输入金币数量"
                />
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">我的余额</span>
                <span className="font-medium">{user?.coins?.toLocaleString() || 0}</span>
              </div>
              <div className="flex justify-between gap-2">
                {[100, 500, 1000, 5000].map((v) => (
                  <button
                    key={v}
                    onClick={() => setContributeCoins(v)}
                    className="flex-1 py-2 bg-slate-800/60 rounded-lg hover:bg-slate-700/60 text-sm"
                  >
                    +{v.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowContributeModal(false)}
                className="flex-1 btn-secondary"
              >
                取消
              </button>
              <button onClick={handleContribute} className="flex-1 btn-success">
                确认贡献
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuildPage;
