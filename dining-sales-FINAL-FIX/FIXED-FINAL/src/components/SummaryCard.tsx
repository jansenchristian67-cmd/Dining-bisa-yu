import React from 'react';
import { TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';

interface SummaryCardProps {
  title: string;
  value: string;
  subtitle?: string;
  type: 'neutral' | 'positive' | 'negative' | 'warning';
  icon?: React.ReactNode;
}

const SummaryCard: React.FC<SummaryCardProps> = ({ title, value, subtitle, type, icon }) => {
  const getStyles = () => {
    switch (type) {
      case 'positive': return {
          wrapper: 'bg-white border-emerald-100 shadow-sm hover:shadow-emerald-100 hover:border-emerald-200',
          iconBg: 'bg-emerald-50 text-emerald-600',
          valColor: 'text-slate-900'
      };
      case 'negative': return {
          wrapper: 'bg-white border-rose-100 shadow-sm hover:shadow-rose-100 hover:border-rose-200',
          iconBg: 'bg-rose-50 text-rose-600',
          valColor: 'text-slate-900'
      };
      case 'warning': return {
          wrapper: 'bg-white border-amber-100 shadow-sm hover:shadow-amber-100 hover:border-amber-200',
          iconBg: 'bg-amber-50 text-amber-600',
          valColor: 'text-slate-900'
      };
      default: return {
          wrapper: 'bg-white border-slate-100 shadow-sm hover:shadow-indigo-100 hover:border-indigo-100',
          iconBg: 'bg-slate-100 text-slate-600',
          valColor: 'text-slate-900'
      };
    }
  };

  const getIcon = () => {
    if (icon) return icon;
    switch (type) {
      case 'positive': return <CheckCircle className="w-6 h-6" />;
      case 'negative': return <AlertCircle className="w-6 h-6" />;
      case 'warning': return <TrendingUp className="w-6 h-6" />;
      default: return <TrendingUp className="w-6 h-6" />;
    }
  };

  const styles = getStyles();

  return (
    <div className={`p-6 rounded-2xl border transition-all duration-300 hover:-translate-y-1 ${styles.wrapper}`}>
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">{title}</h3>
        <div className={`p-2.5 rounded-xl ${styles.iconBg}`}>
          {getIcon()}
        </div>
      </div>
      <div>
        <div className={`text-2xl font-bold ${styles.valColor} tracking-tight`}>{value}</div>
        {subtitle && <p className="text-xs mt-1.5 font-medium text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
};

export default SummaryCard;
