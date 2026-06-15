import React from 'react';
import { useNavigate } from 'react-router-dom';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  currentPath: string;
}

interface NavItem {
  path: string;
  icon: string;
  label: string;
  badge?: string;
  badgeColor?: string;
}

const navItems: NavItem[] = [
  { path: '/dashboard', icon: '🏰', label: '魔法工作台' },
  { path: '/workshop', icon: '🎆', label: '烟花工坊' },
  { path: '/tournament', icon: '🏆', label: '烟花大赛', badge: '每日', badgeColor: 'bg-amber-500' },
  { path: '/market', icon: '🏪', label: '交易市场' },
  { path: '/guild', icon: '⚔️', label: '公会系统' },
  { path: '/report', icon: '📊', label: '产业报告' },
  { path: '/leaderboard', icon: '🥇', label: '全服排行' },
];

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onToggle, currentPath }) => {
  const navigate = useNavigate();

  return (
    <aside
      className={`${
        isOpen ? 'w-64' : 'w-20'
      } bg-slate-900/80 backdrop-blur-xl border-r border-slate-700/50 transition-all duration-300 flex flex-col`}
    >
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-700/50">
        {isOpen && (
          <div className="flex items-center gap-2">
            <span className="text-3xl animate-sparkle">🎆</span>
            <span className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
              焰火世界
            </span>
          </div>
        )}
        {!isOpen && <span className="text-2xl mx-auto">🎆</span>}
      </div>

      <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => {
          const isActive = currentPath === item.path || currentPath.startsWith(item.path + '/');
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 group ${
                isActive
                  ? 'bg-gradient-to-r from-purple-600/50 to-pink-600/50 text-white shadow-lg shadow-purple-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <span className={`text-xl ${isActive ? 'animate-sparkle' : 'group-hover:scale-110 transition-transform'}`}>
                {item.icon}
              </span>
              {isOpen && (
                <>
                  <span className="flex-1 text-left font-medium">{item.label}</span>
                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full text-white ${item.badgeColor || 'bg-purple-500'}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {isOpen && (
        <div className="p-4 border-t border-slate-700/50">
          <div className="bg-gradient-to-br from-purple-900/40 to-pink-900/40 rounded-lg p-4 border border-purple-500/20">
            <div className="text-sm text-slate-300 mb-1">✨ 烟花节活动</div>
            <div className="text-xs text-slate-400">制作暴击率提升</div>
            <div className="mt-2 h-1.5 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full w-3/4 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
