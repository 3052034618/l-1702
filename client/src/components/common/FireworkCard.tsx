import React from 'react';
import type { Firework } from '../../types';

interface FireworkCardProps {
  firework: Firework;
  onClick?: () => void;
  showActions?: boolean;
  onSelect?: () => void;
  selected?: boolean;
}

const RARITY_COLORS = [
  'from-slate-400 to-slate-500',
  'from-green-400 to-emerald-500',
  'from-blue-400 to-cyan-500',
  'from-purple-400 to-violet-500',
  'from-orange-400 to-amber-500',
  'from-pink-400 to-rose-500',
];

const RARITY_NAMES = ['普通', '精良', '稀有', '史诗', '传说', '神话'];

const FireworkCard: React.FC<FireworkCardProps> = ({ firework, onClick, showActions = false, onSelect, selected }) => {
  const rarity = Math.min(firework.rarity || 0, 5);
  const rarityColor = RARITY_COLORS[rarity];
  const rarityName = RARITY_NAMES[rarity];

  return (
    <div
      onClick={onClick}
      className={`card-glow overflow-hidden cursor-pointer transition-all duration-300 hover:scale-[1.02] ${
        selected ? 'ring-2 ring-amber-400' : ''
      }`}
      style={{
        boxShadow: firework.attributes.specialEffects.length > 0
          ? `0 0 30px ${firework.attributes.primaryColor}40, inset 0 0 60px ${firework.attributes.primaryColor}10`
          : undefined,
      }}
    >
      <div
        className={`h-2 bg-gradient-to-r ${rarityColor}`}
      />

      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <span className="text-2xl">🎆</span>
              {firework.name}
            </h3>
            <div className="text-xs text-slate-400 mt-0.5">
              {firework.ownerName} · {new Date(firework.createdAt).toLocaleDateString('zh-CN')}
            </div>
          </div>
          <span className={`badge bg-gradient-to-r ${rarityColor} shadow-lg`}>
            {rarityName}
          </span>
        </div>

        <div className="relative h-32 rounded-xl overflow-hidden mb-4 bg-gradient-to-br from-slate-900 via-purple-950/50 to-slate-900 flex items-center justify-center">
          <div
            className="w-20 h-20 rounded-full animate-pulse"
            style={{
              background: `radial-gradient(circle, ${firework.attributes.primaryColor} 0%, ${firework.attributes.secondaryColor} 50%, transparent 70%)`,
              boxShadow: `0 0 60px ${firework.attributes.primaryColor}80`,
            }}
          />
          {firework.attributes.specialEffects.length > 0 && (
            <div className="absolute top-2 right-2 flex gap-1">
              {firework.attributes.specialEffects.slice(0, 3).map((effect) => (
                <span key={effect} className="text-xl animate-sparkle">
                  {effect === 'meteor_shower' ? '☄️' :
                   effect === 'rainbow_ring' ? '🌈' :
                   effect === 'phoenix_feather' ? '🦅' :
                   effect === 'dragon_roar' ? '🐉' :
                   effect === 'aurora' ? '🌌' :
                   effect === 'star_fall' ? '🌟' : '✨'}
                </span>
              ))}
            </div>
          )}
          <div className="absolute bottom-2 left-2 text-xs bg-slate-900/70 px-2 py-1 rounded backdrop-blur-sm">
            {firework.shape === 'sphere' ? '球形' :
             firework.shape === 'ring' ? '环形' :
             firework.shape === 'heart' ? '心形' :
             firework.shape === 'star' ? '星形' :
             firework.shape === 'flower' ? '花形' :
             firework.shape === 'chrysanthemum' ? '菊花' :
             firework.shape === 'willow' ? '柳树' : firework.shape}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="stat-box">
            <div className="text-xs text-slate-400 mb-1">升空高度</div>
            <div className="text-lg font-bold text-blue-400">
              {Math.round(firework.attributes.launchHeight)}m
            </div>
          </div>
          <div className="stat-box">
            <div className="text-xs text-slate-400 mb-1">绽放半径</div>
            <div className="text-lg font-bold text-green-400">
              {Math.round(firework.attributes.burstRadius)}m
            </div>
          </div>
          <div className="stat-box">
            <div className="text-xs text-slate-400 mb-1">粒子数量</div>
            <div className="text-lg font-bold text-pink-400">
              {Math.round(firework.attributes.particleCount)}
            </div>
          </div>
          <div className="stat-box">
            <div className="text-xs text-slate-400 mb-1">综合评分</div>
            <div className="text-lg font-bold text-amber-400">
              {Math.round(firework.attributes.totalScore)}
            </div>
          </div>
        </div>

        <div className="space-y-1.5 mb-4">
          {[
            { label: '视觉', value: firework.attributes.visualScore, color: 'bg-purple-500' },
            { label: '色彩', value: firework.attributes.colorScore, color: 'bg-pink-500' },
            { label: '造型', value: firework.attributes.shapeScore, color: 'bg-blue-500' },
            { label: '创意', value: firework.attributes.creativityScore, color: 'bg-green-500' },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-2">
              <span className="text-xs text-slate-400 w-8">{stat.label}</span>
              <div className="flex-1 progress-bar">
                <div
                  className={`h-full ${stat.color} rounded-full transition-all duration-500`}
                  style={{ width: `${Math.min(stat.value, 100)}%` }}
                />
              </div>
              <span className="text-xs font-medium w-8 text-right">{Math.round(stat.value)}</span>
            </div>
          ))}
        </div>

        {showActions && (
          <div className="flex gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.();
              }}
              className="flex-1 btn-success py-2 text-sm"
            >
              提交参赛
            </button>
          </div>
        )}

        {firework.isApproved === false && (
          <div className="mt-3 text-xs text-center text-amber-400 bg-amber-500/10 rounded-lg py-2">
            ⏳ 配方审批中...
          </div>
        )}
        {firework.isApproved && (
          <div className="mt-3 text-xs text-center text-emerald-400 bg-emerald-500/10 rounded-lg py-2">
            ✅ 配方已认证
          </div>
        )}
      </div>
    </div>
  );
};

export default FireworkCard;
