import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { motion } from 'framer-motion';

interface DonutKPIProps {
  title: string;
  value: number; // Percentage 0-100
  color: string;
  icon: React.ReactNode;
  onClick?: () => void;
}

const DonutKPI: React.FC<DonutKPIProps> = ({ title, value, color, icon, onClick }) => {
  const data = [
    { name: 'OK', value: value, fill: color },
    { name: 'NOK', value: 100 - value, fill: '#f1f5f9' }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      onClick={onClick}
      className={`bg-white border border-slate-200 p-6 rounded-[2.5rem] shadow-sm relative overflow-hidden group transition-all hover:shadow-xl hover:shadow-slate-200/50 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="p-3 rounded-xl bg-slate-50 text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-500 transition-all duration-300">
          {icon}
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Status</span>
          <span className={`text-xs font-bold ${value > 90 ? 'text-emerald-500' : value > 70 ? 'text-amber-500' : 'text-rose-500'}`}>
            {value > 90 ? 'Excelente' : value > 70 ? 'Atenção' : 'Crítico'}
          </span>
        </div>
      </div>

      <div className="relative h-32 w-full mb-4">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={35}
              outerRadius={50}
              paddingAngle={0}
              dataKey="value"
              startAngle={90}
              endAngle={450}
              animationDuration={1500}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-black text-slate-800 leading-none">{value.toFixed(0)}%</span>
          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">Conform.</span>
        </div>
      </div>

      <div className="text-center">
        <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">{title}</p>
      </div>

      <div className="absolute bottom-0 left-0 w-full h-1 bg-slate-50 overflow-hidden">
        <motion.div 
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="w-1/2 h-full opacity-20"
          style={{ 
            background: `linear-gradient(to right, transparent, ${color}, transparent)` 
          }}
        />
      </div>
    </motion.div>
  );
};

export default DonutKPI;
