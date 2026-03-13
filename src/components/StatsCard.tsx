import React from 'react';
import { motion } from 'framer-motion';

interface StatsCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon: React.ReactNode;
  label?: string;
  labelColor?: string;
  animate?: boolean;
  onClick?: () => void;
}

const StatsCard: React.FC<StatsCardProps> = ({ title, value, unit, icon, label, labelColor = 'text-blue-500', animate = false, onClick }) => {
  return (
    <motion.div
      initial={animate ? { scale: 0.9, opacity: 0 } : { opacity: 1 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
      onClick={onClick}
      className={`bg-white border border-slate-200 p-8 rounded-[2.5rem] shadow-sm relative overflow-hidden group transition-all hover:shadow-xl hover:shadow-slate-200/50 ${onClick ? 'cursor-pointer' : ''}`}
    >
      {animate && (
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.1, 0.2, 0.1]
          }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute -right-8 -top-8 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl"
        />
      )}
      
      <div className="flex items-center justify-between mb-8">
        <div className="p-4 rounded-2xl bg-slate-50 text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-500 transition-all duration-300">
          {icon}
        </div>
        {label && (
          <span className={`text-[10px] font-black uppercase tracking-[0.2em] px-4 py-1.5 rounded-full bg-slate-50 ${labelColor}`}>
            {label}
          </span>
        )}
      </div>
      
      <div className="space-y-1">
        <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.15em] mb-2">{title}</p>
        <div className="flex items-baseline gap-2">
          <motion.h3 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-4xl font-black text-slate-900 tracking-tighter"
          >
            {value}
          </motion.h3>
          {unit && <span className="text-slate-400 font-bold text-sm tracking-tight">{unit}</span>}
        </div>
      </div>

      <div className="absolute bottom-0 left-0 w-full h-1 bg-slate-50 overflow-hidden">
        <motion.div 
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="w-1/2 h-full bg-gradient-to-r from-transparent via-emerald-500/20 to-transparent"
        />
      </div>
    </motion.div>
  );
};

export default StatsCard;
