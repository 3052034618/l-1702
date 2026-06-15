import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useWorkshopStore } from '../../store/workshopStore';
import { socketManager } from '../../socket';
import type { Announcement } from '../../types';

interface HeaderProps {
  onToggleSidebar: () => void;
}

const ARTISAN_RANKS = [
  { name: '学徒工匠', color: 'from-slate-400 to-slate-500' },
  { name: '初级工匠', color: 'from-green-400 to-emerald-500' },
  { name: '中级工匠', color: 'from-blue-400 to-cyan-500' },
  { name: '高级工匠', color: 'from-purple-400 to-violet-500' },
  { name: '大师级工匠', color: 'from-orange-400 to-amber-500' },
  { name: '首席烟花师', color: 'from-pink-400 to-rose-500' },
];

const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { festival, announcements } = useWorkshopStore();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAnnouncements, setShowAnnouncements] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const off = socketManager.on('announcement', (ann: Announcement) => {
      setUnreadCount((c) => c + 1);
    });
    return () => off();
  }, []);

  const rankInfo = ARTISAN_RANKS[user?.artisanRank || 0] || ARTISAN_RANKS[0];
  const expToNext = user ? Math.pow(user.level, 2) * 100 : 100;
  const expProgress = user ? (user.exp / expToNext) * 100 : 0;

  return (
    <header className="h-16 bg-slate-900/60 backdrop-blur-xl border-b border-slate-700/50 flex items-center px-6 gap-4">
      <button
        onClick={onToggleSidebar}
        className="p-2 rounded-lg hover:bg-slate-800/60 transition-colors text-slate-400 hover:text-white"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <div className="flex-1" />

      {festival.isActive && (
        <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-pink-500/20 to-purple-500/20 border border-pink-500/30 rounded-full animate-glow">
          <span className="text-xl animate-sparkle">🎉</span>
          <span className="text-sm font-medium text-pink-300">烟花节进行中</span>
          <span className="text-xs text-pink-400">暴击+{Math.round(festival.critRateBonus * 100)}%</span>
        </div>
      )}

      <button
        onClick={() => {
          setShowAnnouncements(!showAnnouncements);
          setUnreadCount(0);
          setShowUserMenu(false);
        }}
        className="relative p-2 rounded-lg hover:bg-slate-800/60 transition-colors text-slate-400 hover:text-white"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {showAnnouncements && (
        <div className="absolute right-24 top-16 w-80 card z-50 overflow-hidden">
          <div className="p-4 border-b border-slate-700/50 flex items-center justify-between">
            <h3 className="font-bold">📢 全服公告</h3>
            <span className="text-xs text-slate-400">最近10条</span>
          </div>
          <div className="max-h-80 overflow-y-auto scrollbar-thin">
            {announcements.length === 0 ? (
              <div className="p-8 text-center text-slate-500">暂无公告</div>
            ) : (
              announcements.map((ann, idx) => (
                <div key={idx} className="p-4 border-b border-slate-700/30 hover:bg-slate-700/30">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="badge badge-purple text-xs">{ann.type}</span>
                    <span className="text-xs text-slate-500">
                      {new Date(ann.timestamp).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="text-sm font-medium mb-1">{ann.title}</div>
                  <div className="text-xs text-slate-400">{ann.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <div className="relative">
        <button
          onClick={() => {
            setShowUserMenu(!showUserMenu);
            setShowAnnouncements(false);
          }}
          className="flex items-center gap-3 p-1.5 pr-3 rounded-full hover:bg-slate-800/60 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-lg font-bold shadow-lg">
            {user?.username?.charAt(0).toUpperCase() || '?'}
          </div>
          <div className="text-left hidden lg:block">
            <div className="text-sm font-semibold">{user?.username}</div>
            <div className={`text-xs bg-gradient-to-r ${rankInfo.color} bg-clip-text text-transparent font-medium`}>
              Lv.{user?.level || 1} {rankInfo.name}
            </div>
          </div>
          <svg className="w-4 h-4 text-slate-400 hidden lg:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showUserMenu && (
          <div className="absolute right-0 top-full mt-2 w-72 card z-50 overflow-hidden">
            <div className="p-4 bg-gradient-to-br from-purple-900/40 to-pink-900/40 border-b border-slate-700/50">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl font-bold shadow-lg">
                  {user?.username?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="text-lg font-bold">{user?.username}</div>
                  <div className={`text-sm bg-gradient-to-r ${rankInfo.color} bg-clip-text text-transparent font-medium`}>
                    {rankInfo.name}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">经验值</span>
                  <span className="font-medium">
                    {user?.exp || 0} / {expToNext}
                  </span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${Math.min(expProgress, 100)}%` }} />
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3 border-b border-slate-700/50">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="stat-box">
                  <div className="text-2xl font-bold text-amber-400">🏆</div>
                  <div className="text-sm text-slate-400">大赛积分</div>
                  <div className="font-bold text-amber-300">{user?.tournamentPoints || 0}</div>
                </div>
                <div className="stat-box">
                  <div className="text-2xl font-bold text-purple-400">🎆</div>
                  <div className="text-sm text-slate-400">藏品分</div>
                  <div className="font-bold text-purple-300">{user?.collectionScore || 0}</div>
                </div>
                <div className="stat-box">
                  <div className="text-2xl font-bold text-yellow-400">💰</div>
                  <div className="text-sm text-slate-400">金币</div>
                  <div className="font-bold text-yellow-300">{user?.coins?.toLocaleString() || 0}</div>
                </div>
              </div>
            </div>

            <div className="p-2">
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/workshop');
                }}
                className="w-full text-left px-4 py-2 rounded-lg hover:bg-slate-700/50 text-sm flex items-center gap-2"
              >
                🎆 我的工坊
              </button>
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/leaderboard');
                }}
                className="w-full text-left px-4 py-2 rounded-lg hover:bg-slate-700/50 text-sm flex items-center gap-2"
              >
                🥇 查看排行
              </button>
              <div className="border-t border-slate-700/50 my-2" />
              <button
                onClick={() => {
                  logout();
                  socketManager.disconnect();
                  navigate('/login');
                }}
                className="w-full text-left px-4 py-2 rounded-lg hover:bg-red-900/30 text-sm text-red-400 flex items-center gap-2"
              >
                🚪 退出登录
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
