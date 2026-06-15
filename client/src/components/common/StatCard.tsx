import React from 'react';

interface StatCardProps {
  icon: string;
  label: string;
  value: string | number;
  subValue?: string;
  trend?: number;
  color?: 'purple' | 'amber' | 'green' | 'blue' | 'pink';
  onClick?: () => void;
}

const colorClasses = {
  purple: 'from-purple-500/20 to-violet-500/20 border-purple-500/30 text-purple-400',
  amber: 'from-amber-500/20 to-orange-500/20 border-amber-500/30 text-amber-400',
  green: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400',
  blue: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30 text-blue-400',
  pink: 'from-pink-500/20 to-rose-500/20 border-pink-500/30 text-pink-400',
};

const StatCard: React.FC<StatCardProps> = ({
  icon,
  label,
  value,
  subValue,
  trend,
  color = 'purple',
  onClick,
}) => {
  const colors = colorClasses[color];

  return (
    <div
      onClick={onClick}
      className={`card p-5 bg-gradient-to-br ${colors} border ${onClick ? 'cursor-pointer hover:scale-[1.02] transition-transform' : ''}`}
    >
      <div className="flex items-start justify-between mb-3">
        <span className="text-3xl">{icon}</span>
        {trend !== undefined && (
          <span className={`text-sm font-medium flex items-center gap-1 ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="text-sm text-slate-400 mb-1">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
      {subValue && <div className="text-xs text-slate-500 mt-1">{subValue}</div>}
    </div>
  );
};

export default StatCard;
