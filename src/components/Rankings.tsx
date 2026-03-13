import React from 'react';
import { VehicleSummary, Trip } from '../types';
import { TrendingUp, TrendingDown, AlertTriangle, ShieldAlert, Calendar, Zap, RotateCcw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LabelList } from 'recharts';

interface RankingsProps {
  vehicles: VehicleSummary[];
  trips: Trip[];
  selectedVehicle?: string;
  onSelectVehicle?: (veiculo: string | undefined) => void;
}

const Rankings: React.FC<RankingsProps> = ({ vehicles, trips, selectedVehicle, onSelectVehicle }) => {
  // Use all vehicles for rankings, filtering out those with zero value
  const allDistance = [...vehicles]
    .filter(v => v.kmTotal > 0)
    .sort((a, b) => b.kmTotal - a.kmTotal)
    .map(v => ({ name: v.veiculo, value: v.kmTotal }));
    
  const allBottomDistance = [...vehicles]
    .filter(v => v.kmTotal > 0)
    .sort((a, b) => a.kmTotal - b.kmTotal)
    .map(v => ({ name: v.veiculo, value: v.kmTotal }));
  
  const allSpeeding = [...vehicles]
    .filter(v => v.eventosVelocidade > 0)
    .sort((a, b) => b.eventosVelocidade - a.eventosVelocidade)
    .map(v => ({ name: v.veiculo, value: v.eventosVelocidade }));
    
  const allMaxSpeed = [...vehicles]
    .filter(v => v.velocidadeMaxima > 0)
    .sort((a, b) => b.velocidadeMaxima - a.velocidadeMaxima)
    .map(v => ({ name: v.veiculo, value: v.velocidadeMaxima }));
    
  const allAnomalies = [...vehicles]
    .filter(v => v.scoreAnomalia > 0)
    .sort((a, b) => b.scoreAnomalia - a.scoreAnomalia)
    .map(v => ({ name: v.veiculo, value: v.scoreAnomalia }));
    
  const allSundayCount = [...vehicles]
    .filter(v => v.sundayCount > 0)
    .sort((a, b) => b.sundayCount - a.sundayCount)
    .map(v => ({ name: v.veiculo, value: v.sundayCount }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold shadow-xl border border-slate-800">
          <p className="mb-1 text-slate-400">{payload[0].payload.name}</p>
          <p>{payload[0].value.toLocaleString('pt-BR')} {payload[0].payload.unit}</p>
        </div>
      );
    }
    return null;
  };

  const renderRankingCard = (title: string, data: any[], icon: React.ReactNode, color: string, unit: string, iconColor: string) => {
    const chartHeight = Math.max(200, data.length * 35);
    const dataWithUnit = data.map(d => ({ ...d, unit }));
    
    return (
      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col h-[400px]">
        <div className="flex items-center justify-between mb-6">
          <div className={`flex items-center gap-3 ${iconColor}`}>
            {icon}
            <h4 className="font-bold text-[10px] uppercase tracking-[0.15em] text-slate-500">{title}</h4>
          </div>
          {selectedVehicle && (
            <button 
              onClick={() => onSelectVehicle?.(undefined)}
              className="p-2 rounded-xl bg-slate-50 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 transition-all group"
              title="Voltar / Ver Todos"
            >
              <RotateCcw size={14} className="group-hover:rotate-[-45deg] transition-transform" />
            </button>
          )}
        </div>
        
        <div className="flex-1 min-h-0 overflow-y-auto pr-2 custom-scrollbar">
          <div style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={dataWithUnit} 
                layout="vertical" 
                margin={{ top: 10, right: 60, left: 10, bottom: 10 }}
                onClick={(data) => {
                  if (data && data.activeLabel && onSelectVehicle) {
                    onSelectVehicle(data.activeLabel);
                  }
                }}
              >
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  axisLine={false} 
                  tickLine={false} 
                  fontSize={10} 
                  width={100}
                  tick={(props) => {
                    const { x, y, payload } = props;
                    const isSelected = selectedVehicle === payload.value;
                    return (
                      <g transform={`translate(${x},${y})`}>
                        <text 
                          x={-10} 
                          y={0} 
                          dy={4} 
                          textAnchor="end" 
                          fill={isSelected ? '#10b981' : '#64748b'} 
                          fontWeight={isSelected ? '900' : '700'}
                          fontSize={9}
                          className="cursor-pointer"
                        >
                          {payload.value.length > 15 ? payload.value.substring(0, 12) + '...' : payload.value}
                        </text>
                      </g>
                    );
                  }}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f8fafc' }} />
                <Bar 
                  dataKey="value" 
                  radius={[0, 4, 4, 0]} 
                  barSize={14}
                  className="cursor-pointer"
                >
                  <LabelList 
                    dataKey="value" 
                    position="right" 
                    formatter={(val: number) => `${val.toLocaleString('pt-BR')} ${unit}`}
                    style={{ fill: '#94a3b8', fontSize: '9px', fontWeight: 'bold' }} 
                    offset={10}
                  />
                  {dataWithUnit.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={selectedVehicle === entry.name ? '#10b981' : color} 
                      fillOpacity={selectedVehicle === entry.name ? 1 : 0.8}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between text-[10px] font-bold text-slate-400">
          <span>Veículos Ativos: {data.length}</span>
          <span className="uppercase tracking-widest">Role para ver mais</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {renderRankingCard('Distância Percorrida', allDistance, <TrendingUp size={18} />, '#10b981', 'km', 'text-emerald-500')}
        {renderRankingCard('Menor Distância', allBottomDistance, <TrendingDown size={18} />, '#ef4444', 'km', 'text-rose-500')}
        {renderRankingCard('Eventos de Excesso', allSpeeding, <AlertTriangle size={18} />, '#f59e0b', 'ev.', 'text-amber-500')}
        {renderRankingCard('Velocidade Máxima', allMaxSpeed, <Zap size={18} />, '#8b5cf6', 'km/h', 'text-violet-500')}
        {renderRankingCard('Risco (Score)', allAnomalies, <ShieldAlert size={18} />, '#f43f5e', 'pts', 'text-rose-500')}
        {renderRankingCard('Viagens Domingo', allSundayCount, <Calendar size={18} />, '#f97316', 'viagens', 'text-orange-500')}
      </div>
    </div>
  );
};

export default Rankings;
