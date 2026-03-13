import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  Cell,
  PieChart,
  Pie,
  LabelList,
  Legend
} from 'recharts';

interface ChartProps {
  data: any[];
  title?: string;
  type: 'bar' | 'line' | 'area' | 'pie';
  dataKey?: string;
  categoryKey?: string;
  color?: string;
  showLegend?: boolean;
  onClick?: (data: any) => void;
}

const Charts: React.FC<ChartProps> = ({ 
  data, 
  title, 
  type, 
  dataKey = 'value', 
  categoryKey = 'name', 
  color = '#10b981',
  showLegend = true,
  onClick
}) => {
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/90 border border-slate-200 p-4 rounded-2xl shadow-2xl backdrop-blur-md ring-1 ring-black/5">
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-2 border-b border-slate-100 pb-2">{label || payload[0].name}</p>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: payload[0].color || color }} />
            <p className="text-slate-800 font-black text-xl">
              {typeof payload[0].value === 'number' 
                ? payload[0].value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) 
                : payload[0].value}
              <span className="text-[10px] text-slate-400 ml-1 font-bold uppercase tracking-tighter">unid.</span>
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

  const renderChart = () => {
    const isLargeData = data.length > 10;
    const chartWidth = isLargeData ? data.length * 60 : '100%';

    switch (type) {
      case 'bar':
        return (
          <div className={isLargeData ? 'overflow-x-auto custom-scrollbar' : ''}>
            <div style={{ width: chartWidth, height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={data} 
                  margin={{ top: 20, right: 10, left: -20, bottom: 40 }}
                  onClick={(e) => e && (e as any).activePayload && onClick && onClick((e as any).activePayload[0].payload)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis 
                    dataKey={categoryKey} 
                    stroke="#94a3b8" 
                    fontSize={9} 
                    tickLine={false} 
                    axisLine={false}
                    interval={0}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f8fafc' }} />
                  {showLegend && <Legend verticalAlign="top" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', paddingBottom: '20px' }} />}
                  <Bar 
                    dataKey={dataKey} 
                    fill={color} 
                    radius={[6, 6, 0, 0]} 
                    barSize={25}
                    animationDuration={1500}
                    animationBegin={200}
                  >
                    <LabelList 
                      dataKey={dataKey} 
                      position="top" 
                      formatter={(val: number) => typeof val === 'number' ? val.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : val}
                      style={{ fill: '#94a3b8', fontSize: '9px', fontWeight: 'bold' }} 
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      case 'line':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart 
              data={data} 
              margin={{ top: 20, right: 10, left: -20, bottom: 0 }}
              onClick={(e) => e && (e as any).activePayload && onClick && onClick((e as any).activePayload[0].payload)}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey={categoryKey} stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} dy={10} />
              <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              {showLegend && <Legend wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', paddingTop: '20px' }} />}
              <Line 
                type="monotone" 
                dataKey={dataKey} 
                stroke={color} 
                strokeWidth={4} 
                dot={{ r: 4, fill: color, strokeWidth: 2, stroke: '#fff' }} 
                activeDot={{ r: 6, strokeWidth: 0 }}
                animationDuration={1500}
              >
                <LabelList 
                  dataKey={dataKey} 
                  position="top" 
                  offset={10} 
                  formatter={(val: number) => typeof val === 'number' ? val.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : val}
                  style={{ fill: '#94a3b8', fontSize: '10px', fontWeight: 'bold' }} 
                />
              </Line>
            </LineChart>
          </ResponsiveContainer>
        );
      case 'area':
        const gradientId = `colorArea-${title?.replace(/\s+/g, '') || Math.random().toString(36).substring(7)}`;
        return (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart 
              data={data} 
              margin={{ top: 20, right: 10, left: -20, bottom: 0 }}
              onClick={(e) => e && (e as any).activePayload && onClick && onClick((e as any).activePayload[0].payload)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color.startsWith('url') ? '#3b82f6' : color} stopOpacity={0.4}/>
                  <stop offset="95%" stopColor={color.startsWith('url') ? '#8b5cf6' : color} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey={categoryKey} stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} dy={10} />
              <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              {showLegend && <Legend wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', paddingTop: '20px' }} />}
              <Area 
                type="monotone" 
                dataKey={dataKey} 
                stroke={color.startsWith('url') ? '#3b82f6' : color} 
                fillOpacity={1} 
                fill={color.startsWith('url') ? color : `url(#${gradientId})`} 
                strokeWidth={3}
                animationDuration={1500}
              >
                <LabelList 
                  dataKey={dataKey} 
                  position="top" 
                  offset={10}
                  formatter={(val: number) => typeof val === 'number' ? val.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : val}
                  style={{ fill: '#94a3b8', fontSize: '10px', fontWeight: 'bold' }} 
                />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        );
      case 'pie':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={5}
                dataKey={dataKey}
                nameKey={categoryKey}
                stroke="none"
                label={({ name, percent }) => `${name} (${(percent * 100).toFixed(1)}%)`}
                animationDuration={1500}
                onClick={(e) => onClick && onClick(e.payload)}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              {showLegend && <Legend wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', paddingTop: '20px' }} />}
            </PieChart>
          </ResponsiveContainer>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-white border border-slate-200 p-8 rounded-3xl shadow-sm h-full flex flex-col min-h-[350px]">
      {title && <h4 className="text-slate-800 font-bold text-lg mb-8">{title}</h4>}
      <div className="flex-1 min-h-0">
        {renderChart()}
      </div>
    </div>
  );
};

export default Charts;
