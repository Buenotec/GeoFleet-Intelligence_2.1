import React, { useState } from 'react';
import { Anomaly } from '../types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, Calendar, Moon, Zap, ShieldAlert, ChevronDown, ChevronUp, Download, Printer, Maximize2, Minimize2 } from 'lucide-react';

interface AnomaliesTableProps {
  anomalies: Anomaly[];
  onSelect?: (veiculo: string) => void;
  onExportPDF?: (title: string, data: any[]) => void;
  onExportExcel?: (title: string, data: any[]) => void;
}

const AnomaliesTable: React.FC<AnomaliesTableProps> = ({ 
  anomalies,
  onSelect,
  onExportPDF,
  onExportExcel
}) => {
  const [isTableExpanded, setIsTableExpanded] = useState(false);
  const [expandedDates, setExpandedDates] = useState<string[]>([]);

  const toggleDate = (date: string) => {
    setExpandedDates(prev => 
      prev.includes(date) ? prev.filter(d => d !== date) : [...prev, date]
    );
  };

  const expandAll = () => {
    setIsTableExpanded(true);
    setExpandedDates(sortedDates);
  };
  const collapseAll = () => {
    setIsTableExpanded(false);
    setExpandedDates([]);
  };

  const handlePrint = () => {
    window.print();
  };

  const prepareExportData = () => {
    return anomalies.map(a => ({
      'Data/Hora': format(a.dataHora, 'dd/MM/yyyy HH:mm:ss'),
      'Veículo': a.veiculo,
      'Tipo': a.tipo,
      'Descrição': a.descricao,
      'Risco': `${a.score.toFixed(0)}%`
    }));
  };

  const getIcon = (tipo: string) => {
    switch (tipo) {
      case 'SPEEDING': return <Zap size={18} className="text-rose-500" />;
      case 'SUNDAY_USE': return <Calendar size={18} className="text-amber-500" />;
      case 'NIGHT_USE': return <Moon size={18} className="text-blue-500" />;
      case 'SHORT_TRIPS': return <AlertTriangle size={18} className="text-slate-400" />;
      default: return <ShieldAlert size={18} className="text-rose-500" />;
    }
  };

  // Group anomalies by date
  const groupedAnomalies = anomalies.reduce((acc, anomaly) => {
    const dateKey = format(anomaly.dataHora, 'yyyy-MM-dd');
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(anomaly);
    return acc;
  }, {} as Record<string, Anomaly[]>);

  const sortedDates = Object.keys(groupedAnomalies).sort((a, b) => b.localeCompare(a));

  return (
    <div className="bg-white border border-slate-200 rounded-[2.5rem] shadow-sm overflow-hidden print:shadow-none print:border-none">
      <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50 print:hidden">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800 tracking-tight">Anomalias e Inconsistências</h3>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-widest">Registros críticos identificados pelo sistema</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 mr-2">
            <button 
              onClick={expandAll}
              className={`p-2 hover:bg-slate-50 transition-colors rounded-lg flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest ${isTableExpanded ? 'text-emerald-500' : 'text-slate-400'}`}
              title="Expandir Tudo"
            >
              <Maximize2 size={14} />
              Expandir
            </button>
            <div className="w-px h-4 bg-slate-200 mx-1" />
            <button 
              onClick={collapseAll}
              className={`p-2 hover:bg-slate-50 transition-colors rounded-lg flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest ${!isTableExpanded ? 'text-rose-500' : 'text-slate-400'}`}
              title="Recolher Tudo"
            >
              <Minimize2 size={14} />
              Resumir
            </button>
          </div>

          <button 
            onClick={() => onExportPDF?.('Anomalias_e_Inconsistencias', prepareExportData())}
            className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-rose-100 transition-all"
          >
            <ShieldAlert size={14} />
            PDF
          </button>
          <button 
            onClick={() => onExportExcel?.('Anomalias_e_Inconsistencias', prepareExportData())}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-100 transition-all"
          >
            <Download size={14} />
            Excel
          </button>
          <button 
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-100 transition-all"
          >
            <Printer size={14} />
            Imprimir
          </button>
        </div>
      </div>

      {isTableExpanded && (
        <div className="divide-y divide-slate-100">
          {sortedDates.length === 0 ? (
            <div className="py-20 text-center text-slate-400 italic">Nenhuma anomalia detectada</div>
          ) : (
            sortedDates.map(dateKey => {
              const dateAnomalies = groupedAnomalies[dateKey].sort((a, b) => b.dataHora.getTime() - a.dataHora.getTime());
              const isExpanded = expandedDates.includes(dateKey);
              const dateObj = new Date(dateKey + 'T12:00:00');
              const maxScore = Math.max(...dateAnomalies.map(a => a.score));

              return (
                <div key={dateKey} className="group">
                  <button 
                    onClick={() => toggleDate(dateKey)}
                    className="w-full px-8 py-6 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-6">
                      <div className="flex flex-col items-start">
                        <span className="text-lg font-black text-slate-800">{format(dateObj, 'dd/MM/yyyy')}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{format(dateObj, 'EEEE', { locale: ptBR })}</span>
                      </div>
                      <div className="h-8 w-px bg-slate-200" />
                      <div className="flex items-center gap-8">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Anomalias</span>
                          <span className="text-sm font-bold text-slate-700">{dateAnomalies.length}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Risco Máximo</span>
                          <span className={`text-sm font-bold ${maxScore > 70 ? 'text-rose-500' : 'text-amber-500'}`}>{maxScore.toFixed(0)}%</span>
                        </div>
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                  </button>

                  {isExpanded && (
                    <div className="bg-slate-50/30 overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100/50">
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest w-16">Ícone</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Veículo</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Hora</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Descrição</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Risco</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dateAnomalies.map((anomaly) => (
                            <tr 
                              key={anomaly.id} 
                              onClick={() => onSelect?.(anomaly.veiculo)}
                              className="hover:bg-white transition-colors group cursor-pointer"
                            >
                              <td className="px-8 py-4">
                                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center group-hover:bg-white transition-colors">
                                  {getIcon(anomaly.tipo)}
                                </div>
                              </td>
                              <td className="px-8 py-4 font-bold text-slate-800 text-xs">{anomaly.veiculo}</td>
                              <td className="px-8 py-4 text-xs text-slate-600">{format(anomaly.dataHora, 'HH:mm:ss')}</td>
                              <td className="px-8 py-4 text-xs text-slate-500 font-medium">{anomaly.descricao}</td>
                              <td className="px-8 py-4 min-w-[150px]">
                                <div className="flex items-center gap-3">
                                  <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full rounded-full transition-all duration-1000 ${
                                        anomaly.score > 70 ? 'bg-rose-500' : anomaly.score > 40 ? 'bg-amber-500' : 'bg-emerald-500'
                                      }`}
                                      style={{ width: `${anomaly.score}%` }}
                                    />
                                  </div>
                                  <span className={`text-[9px] font-black w-8 ${
                                    anomaly.score > 70 ? 'text-rose-500' : anomaly.score > 40 ? 'text-amber-500' : 'text-emerald-500'
                                  }`}>
                                    {anomaly.score.toFixed(0)}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default AnomaliesTable;
