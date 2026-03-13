import React, { useState } from 'react';
import { Trip, VehicleSummary } from '../types';
import { format, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Power, MapPin, ChevronDown, ChevronUp, Gauge, FileText, Download, Printer, Maximize2, Minimize2, Car, ChevronRight } from 'lucide-react';

interface TripSummaryProps {
  trips: Trip[];
  vehicles: VehicleSummary[];
  onSelect?: (veiculo: string) => void;
  onExportPDF?: (title: string, data: any[]) => void;
  onExportExcel?: (title: string, data: any[]) => void;
}

const TripSummary: React.FC<TripSummaryProps> = ({ trips = [], vehicles = [], onSelect, onExportPDF, onExportExcel }) => {
  const [isTableExpanded, setIsTableExpanded] = useState(false);
  const [expandedDates, setExpandedDates] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'trips' | 'vehicles'>('trips');

  const toggleDate = (date: string) => {
    setExpandedDates(prev => 
      prev.includes(date) ? prev.filter(d => d !== date) : [...prev, date]
    );
  };

  // Group trips by date
  const groupedTrips = trips.reduce((acc, trip) => {
    const dateKey = format(trip.inicio, 'yyyy-MM-dd');
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(trip);
    return acc;
  }, {} as Record<string, Trip[]>);

  const sortedDates = Object.keys(groupedTrips).sort((a, b) => b.localeCompare(a));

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
    if (activeTab === 'trips') {
      return trips.map(t => ({
        Veículo: t.veiculo,
        Início: format(t.inicio, 'dd/MM/yyyy HH:mm:ss'),
        Fim: format(t.fim, 'dd/MM/yyyy HH:mm:ss'),
        Distância: `${t.distanciaKm.toFixed(2)} km`,
        'V. Média': `${t.velocidadeMedia.toFixed(0)} km/h`,
        'V. Máxima': `${t.velocidadeMaxima.toFixed(0)} km/h`,
        'Duração': `${Math.floor(t.duracaoMinutos)}m`,
        'Tempo Parado': `${t.tempoParadoMinutos}m`,
        'Excesso Vel.': t.excesso > 0 ? 'OK' : 'NOK',
        'Rota Válida': t.rotaValida ? 'OK' : 'NOK',
        'Rodou Domingo': t.rodouDomingo ? 'OK' : 'NOK',
        'Local Saída': t.localSaida,
        'Local Chegada': t.localChegada
      }));
    } else {
      return vehicles.map(v => ({
        'Placa / Veículo': v.veiculo,
        'KM Total': v.kmTotal,
        'Tempo Rodando': `${Math.floor(v.tempoRodando / 60)}h ${Math.floor(v.tempoRodando % 60)}m`,
        'Eventos Velocidade': v.eventosVelocidade,
        'Rodou Domingo': v.sundayCount > 0 ? 'OK' : 'NOK',
        'Score Risco': v.scoreAnomalia
      }));
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[2.5rem] shadow-sm overflow-hidden">
      <div className="p-8 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-slate-50/50">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
              <Power size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800 tracking-tight">Detalhamento dos Registros (Ignição)</h3>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-widest">Histórico completo de percursos e velocidades</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 p-1 bg-white border border-slate-200 rounded-2xl w-fit">
            <button
              onClick={() => setActiveTab('trips')}
              className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'trips' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'text-slate-400 hover:bg-slate-50'}`}
            >
              <MapPin size={14} />
              Visão por Viagens
            </button>
            <button
              onClick={() => setActiveTab('vehicles')}
              className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'vehicles' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'text-slate-400 hover:bg-slate-50'}`}
            >
              <Car size={14} />
              Visão por Veículos
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
            onClick={() => onExportPDF?.('Detalhamento_Registros', prepareExportData())}
            className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-rose-100 transition-all"
          >
            <FileText size={14} />
            PDF
          </button>
          <button 
            onClick={() => onExportExcel?.('Detalhamento_Registros', prepareExportData())}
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
          {activeTab === 'trips' ? (
            sortedDates.map(dateKey => {
              const dateTrips = groupedTrips[dateKey].sort((a, b) => b.inicio.getTime() - a.inicio.getTime());
              const isExpanded = expandedDates.includes(dateKey);
              const dateObj = new Date(dateKey + 'T12:00:00');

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
                      <div className="flex items-center gap-4">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Viagens</span>
                          <span className="text-sm font-bold text-slate-700">{dateTrips.length}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Distância Total</span>
                          <span className="text-sm font-bold text-emerald-600">{dateTrips.reduce((acc, t) => acc + t.distanciaKm, 0).toFixed(2)} km</span>
                        </div>
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
                  </button>

                  {isExpanded && (
                    <div className="bg-slate-50/30 overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead>
                          <tr className="bg-slate-100/50">
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Veículo</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Início</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Fim</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Distância</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">V. Média</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">V. Máxima</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Duração</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Excesso Vel.</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Rota Válida</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Rodou Domingo</th>
                            <th className="px-8 py-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">Locais (Saída / Chegada)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dateTrips.map((trip) => (
                            <tr 
                              key={trip.id} 
                              onClick={() => onSelect?.(trip.veiculo)}
                              className="hover:bg-white transition-colors group cursor-pointer"
                            >
                              <td className="px-8 py-4 font-bold text-slate-800 text-xs">{trip.veiculo}</td>
                              <td className="px-8 py-4 text-xs text-slate-600">{format(trip.inicio, 'HH:mm:ss')}</td>
                              <td className="px-8 py-4 text-xs text-slate-600">{format(trip.fim, 'HH:mm:ss')}</td>
                              <td className="px-8 py-4 text-xs font-black text-emerald-600">{trip.distanciaKm.toFixed(2)} km</td>
                              <td className="px-8 py-4">
                                <div className="flex items-center gap-2">
                                  <Gauge size={12} className="text-slate-300" />
                                  <span className="text-xs font-bold text-slate-600">{trip.velocidadeMedia.toFixed(0)} km/h</span>
                                </div>
                              </td>
                              <td className="px-8 py-4">
                                <div className="flex items-center gap-2">
                                  <span className="animate-float text-sm">
                                    {trip.velocidadeMaxima > (trip.speedLimit || 80) ? '🚀' : trip.velocidadeMaxima > ((trip.speedLimit || 80) * 0.8) ? '⚡' : trip.velocidadeMaxima > ((trip.speedLimit || 80) * 0.5) ? '🚗' : '🐢'}
                                  </span>
                                  <span className={`text-xs font-black ${trip.velocidadeMaxima > (trip.speedLimit || 80) ? 'text-rose-500' : 'text-slate-600'}`}>
                                    {trip.velocidadeMaxima.toFixed(0)} km/h
                                  </span>
                                </div>
                              </td>
                              <td className="px-8 py-4 text-xs text-slate-600 font-medium">{Math.floor(trip.duracaoMinutos)}m</td>
                              <td className="px-8 py-4">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${trip.excesso > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                  {trip.excesso > 0 ? 'OK' : 'NOK'}
                                </span>
                              </td>
                              <td className="px-8 py-4">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${trip.rotaValida ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                  {trip.rotaValida ? 'OK' : 'NOK'}
                                </span>
                              </td>
                              <td className="px-8 py-4">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${trip.rodouDomingo ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                  {trip.rodouDomingo ? 'OK' : 'NOK'}
                                </span>
                              </td>
                              <td className="px-8 py-4">
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2 text-[10px] text-slate-400 truncate max-w-[300px]">
                                    <MapPin size={10} className="text-emerald-500" />
                                    {trip.localSaida}
                                  </div>
                                  <div className="flex items-center gap-2 text-[10px] text-slate-400 truncate max-w-[300px]">
                                    <MapPin size={10} className="text-rose-500" />
                                    {trip.localChegada}
                                  </div>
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
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-slate-50/50">
                    <th className="p-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Placa / Veículo</th>
                    <th className="p-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">KM Total</th>
                    <th className="p-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tempo Rodando</th>
                    <th className="p-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Eventos Velocidade</th>
                    <th className="p-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Rodou Domingo</th>
                    <th className="p-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Score Risco</th>
                    <th className="p-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vehicles.map((v) => (
                    <tr 
                      key={v.veiculo}
                      onClick={() => onSelect?.(v.veiculo)}
                      className="group cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <td className="p-8">
                        <span className="text-slate-800 font-bold whitespace-nowrap">{v.veiculo}</span>
                      </td>
                      <td className="p-8 text-slate-800 text-sm font-bold">{v.kmTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km</td>
                      <td className="p-8 text-slate-500 text-sm font-medium">{Math.floor(v.tempoRodando / 60)}h {Math.floor(v.tempoRodando % 60)}m</td>
                      <td className="p-8 text-slate-800 text-sm font-bold">{v.eventosVelocidade}</td>
                      <td className="p-8">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${v.sundayCount > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                          {v.sundayCount > 0 ? 'OK' : 'NOK'}
                        </span>
                      </td>
                      <td className="p-8">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${v.scoreAnomalia < 40 ? 'bg-emerald-50 text-emerald-600' : v.scoreAnomalia < 70 ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                          {v.scoreAnomalia.toFixed(0)} pts
                        </span>
                      </td>
                      <td className="p-8 text-right">
                        <ChevronRight size={18} className="text-slate-300 group-hover:text-emerald-500 transition-colors" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TripSummary;
