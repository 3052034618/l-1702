import React from 'react';
import type { MaterialConfig } from '../../types';

interface MaterialCardProps {
  material: MaterialConfig;
  quantity?: number;
  quality?: number;
  onClick?: () => void;
  selected?: boolean;
  showQuantity?: boolean;
  compact?: boolean;
}

const QUALITY_COLORS = [
  'from-slate-400 to-slate-500',
  'from-green-400 to-emerald-500',
  'from-blue-400 to-cyan-500',
  'from-purple-400 to-violet-500',
  'from-orange-400 to-amber-500',
];

const QUALITY_NAMES = ['普通', '精良', '稀有', '史诗', '传说'];

const RARITY_STARS = ['☆', '★', '★★', '★★★', '★★★★', '★★★★★'];

const MaterialCard: React.FC<MaterialCardProps> = ({
  material,
  quantity = 0,
  quality = 0,
  onClick,
  selected = false,
  showQuantity = true,
  compact = false,
}) => {
  const qualityColor = QUALITY_COLORS[Math.min(quality, 4)];
  const qualityName = QUALITY_NAMES[Math.min(quality, 4)];

  if (compact) {
    return (
      <div
        onClick={onClick}
        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all ${
          selected
            ? 'bg-purple-500/30 border-2 border-purple-500'
            : 'bg-slate-800/40 border border-slate-700 hover:border-purple-500/50'
        }`}
      >
        <span className="text-xl">{material.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{material.name}</div>
          {showQuantity && <div className="text-xs text-slate-400">x{quantity}</div>}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`relative card p-4 cursor-pointer transition-all duration-300 ${
        selected
          ? 'ring-2 ring-purple-500 scale-105 shadow-xl shadow-purple-500/20'
          : 'hover:scale-102 hover:shadow-xl hover:shadow-purple-500/10'
      } ${quantity === 0 && showQuantity ? 'opacity-50 grayscale' : ''}`}
    >
      {quality > 0 && (
        <div
          className={`absolute -top-2 -right-2 badge bg-gradient-to-r ${qualityColor} text-white text-xs shadow-lg`}
        >
          {qualityName}
        </div>
      )}

      <div className="text-center mb-3">
        <span className="text-5xl inline-block animate-float" style={{ animationDelay: `${Math.random()}s` }}>
          {material.icon}
        </span>
      </div>

      <div className="text-center mb-2">
        <h3 className="font-bold text-lg">{material.name}</h3>
        <div className="text-xs text-amber-400 mt-1">{RARITY_STARS[Math.min(material.rarity, 5)]}</div>
      </div>

      <p className="text-xs text-slate-400 text-center mb-3 h-8 overflow-hidden">{material.description}</p>

      <div className="grid grid-cols-2 gap-1 text-xs mb-3">
        <div className="bg-slate-900/40 rounded px-2 py-1">
          <span className="text-slate-400">高度</span>
          <span className="float-right text-blue-400 font-medium">{material.baseHeight}</span>
        </div>
        <div className="bg-slate-900/40 rounded px-2 py-1">
          <span className="text-slate-400">半径</span>
          <span className="float-right text-green-400 font-medium">{material.baseRadius}</span>
        </div>
        <div className="bg-slate-900/40 rounded px-2 py-1">
          <span className="text-slate-400">能量</span>
          <span className="float-right text-purple-400 font-medium">{material.basePower}</span>
        </div>
        <div className="bg-slate-900/40 rounded px-2 py-1">
          <span className="text-slate-400">粒子</span>
          <span className="float-right text-pink-400 font-medium">{material.baseParticles}</span>
        </div>
      </div>

      {showQuantity && (
        <div className="text-center pt-3 border-t border-slate-700/50">
          <span className="text-2xl font-bold text-amber-400">{quantity}</span>
          <span className="text-sm text-slate-400 ml-1">库存</span>
        </div>
      )}

      {quality > 0 && (
        <div
          className="absolute inset-0 rounded-xl pointer-events-none border-2 border-transparent"
          style={{
            background: `linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 50%, rgba(255,255,255,0.05) 100%) border-box`,
            borderColor: `rgba(var(--tw-gradient-stops), 0.2)`,
          }}
        />
      )}
    </div>
  );
};

export default MaterialCard;
