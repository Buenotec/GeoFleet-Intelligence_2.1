import React from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Clock, Calendar, Zap, TrendingUp, AlertCircle } from 'lucide-react';
import { Anomaly } from '../types';

interface AnomaliesListProps {
  anomalies: Anomaly[];
}

const AnomaliesList: React.FC<AnomaliesListProps> = ({ anomalies }) => {
  const getIcon = (tipo: Anomaly['tipo']) => {
    switch (tipo) {
      case 'SUNDAY_USE': return <Calendar className="text-rose-500" size={18} />;
      case 'NIGHT_USE': return <Clock className="text-amber-500" size={18} />;
      case 'SPEED_ANOMALY': return <Zap className="text-violet-500" size={18} />;
      case 'LONG_IDLE': return <AlertTriangle className="text-orange-500" size={18} />;
      default: return <TrendingUp className="text-blue-500" size={18} />;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
      <div className="p-8 border-b border-slate-100 flex items-center justify-between">
        <h4 className="text-slate-800 font-bold text-lg">Anomalias e Inconsistências</h4>
        <div className="flex items-center gap-2 bg-rose-50 text-rose-600 px-4 py-2 rounded-2xl border border-rose-100">
          <AlertCircle size={16} />
          <span className="text-xs font-bold uppercase tracking-widest">{anomalies.length} Alertas</span>
        </div>
      </div>
      <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
        {anomalies.length === 0 ? (
          <div className="p-16 text-center text-slate-400 text-sm font-medium">
            Nenhuma anomalia detectada no período.
          </div>
        ) : (
          anomalies.map((anomaly) => (
            <div key={anomaly.id} className="p-6 hover:bg-slate-50 transition-colors">
              <div className="flex items-start gap-5">
                <div className="p-3 rounded-2xl bg-slate-50">{getIcon(anomaly.tipo)}</div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-800 font-bold text-sm">{anomaly.veiculo}</span>
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">{format(anomaly.dataHora, 'dd/MM HH:mm')}</span>
                  </div>
                  <p className="text-slate-500 text-xs leading-relaxed font-medium">{anomaly.descricao}</p>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full ${anomaly.score > 70 ? 'bg-rose-500' : 'bg-amber-500'}`} 
                        style={{ width: `${anomaly.score}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 font-bold">RISCO: {anomaly.score}</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AnomaliesList;
