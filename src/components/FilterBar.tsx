import React from 'react';
import { FilterState } from '../types';
import { X, Filter } from 'lucide-react';
import MultiSelect from './MultiSelect';

interface FilterBarProps {
  filters: FilterState;
  setFilters: (filters: FilterState) => void;
  options: {
    placas: string[];
    inicioRota: string[];
    rotaFinal: string[];
    distanciaKm: string[];
    tempoDeslocamento: string[];
    duracaoParada: string[];
    velocidadeMaxima: string[];
    velocidadeMedia: string[];
    excessosVelocidade: string[];
    enderecoPartida: string[];
    enderecoDestino: string[];
    semanas: string[];
    quinzenas: string[];
    mesesAnos: string[];
    rotaValida: string[];
    rodouDomingo: string[];
  };
}

const FilterBar: React.FC<FilterBarProps> = ({ filters, setFilters, options }) => {
  const handleMultiChange = (name: keyof FilterState, selected: string[]) => {
    setFilters({ ...filters, [name]: selected });
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFilters({ ...filters, [name]: value });
  };

  const clearFilters = () => {
    setFilters({
      placas: [],
      inicioRota: [],
      rotaFinal: [],
      distanciaKm: [],
      tempoDeslocamento: [],
      duracaoParada: [],
      velocidadeMaxima: [],
      velocidadeMedia: [],
      excessosVelocidade: [],
      excedeuVelocidade: [],
      enderecoPartida: [],
      enderecoDestino: [],
      semanas: [],
      quinzenas: [],
      mesesAnos: [],
      rotaValida: [],
      rodouDomingo: [],
      inicio: '',
      fim: ''
    });
  };

  const [showAll, setShowAll] = React.useState(false);

  return (
    <div className="bg-white border border-slate-200 p-8 rounded-3xl shadow-sm space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
            <Filter size={20} />
          </div>
          <h3 className="text-lg font-bold text-slate-800">Filtros Inteligentes</h3>
        </div>
        <button 
          onClick={clearFilters}
          className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold uppercase tracking-widest text-[10px] px-6 py-3 rounded-xl transition-all flex items-center gap-2"
        >
          <X size={14} />
          Limpar Tudo
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MultiSelect 
          label="Veículos / Placas" 
          options={options.placas} 
          selected={filters.placas} 
          onChange={(s) => handleMultiChange('placas', s)} 
        />
        <MultiSelect 
          label="Mês / Ano" 
          options={options.mesesAnos} 
          selected={filters.mesesAnos} 
          onChange={(s) => handleMultiChange('mesesAnos', s)} 
        />
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Início</label>
          <input 
            type="date" 
            name="inicio" 
            value={filters.inicio} 
            onChange={handleDateChange}
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
          />
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fim</label>
          <input 
            type="date" 
            name="fim" 
            value={filters.fim} 
            onChange={handleDateChange}
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
          />
        </div>
      </div>

      {showAll && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-100 animate-in fade-in slide-in-from-top-4 duration-300">
          <MultiSelect 
            label="Início da Rota" 
            options={options.inicioRota} 
            selected={filters.inicioRota} 
            onChange={(s) => handleMultiChange('inicioRota', s)} 
          />
          <MultiSelect 
            label="Rota Final" 
            options={options.rotaFinal} 
            selected={filters.rotaFinal} 
            onChange={(s) => handleMultiChange('rotaFinal', s)} 
          />
          <MultiSelect 
            label="Distância (KM)" 
            options={options.distanciaKm} 
            selected={filters.distanciaKm} 
            onChange={(s) => handleMultiChange('distanciaKm', s)} 
          />
          <MultiSelect 
            label="Tempo Deslocamento" 
            options={options.tempoDeslocamento} 
            selected={filters.tempoDeslocamento} 
            onChange={(s) => handleMultiChange('tempoDeslocamento', s)} 
          />
          <MultiSelect 
            label="Velocidade Máxima" 
            options={options.velocidadeMaxima} 
            selected={filters.velocidadeMaxima} 
            onChange={(s) => handleMultiChange('velocidadeMaxima', s)} 
          />
          <MultiSelect 
            label="Velocidade Média" 
            options={options.velocidadeMedia} 
            selected={filters.velocidadeMedia} 
            onChange={(s) => handleMultiChange('velocidadeMedia', s)} 
          />
          <MultiSelect 
            label="Ex. Veloc. Smart GPS" 
            options={options.excessosVelocidade} 
            selected={filters.excessosVelocidade} 
            onChange={(s) => handleMultiChange('excessosVelocidade', s)} 
          />
          <MultiSelect 
            label="Excesso Velocidade" 
            options={['OK', 'NOK']} 
            selected={filters.excedeuVelocidade} 
            onChange={(s) => handleMultiChange('excedeuVelocidade', s)} 
          />
          <MultiSelect 
            label="Endereço Partida" 
            options={options.enderecoPartida} 
            selected={filters.enderecoPartida} 
            onChange={(s) => handleMultiChange('enderecoPartida', s)} 
          />
          <MultiSelect 
            label="Endereço Destino" 
            options={options.enderecoDestino} 
            selected={filters.enderecoDestino} 
            onChange={(s) => handleMultiChange('enderecoDestino', s)} 
          />
          <MultiSelect 
            label="Semana" 
            options={options.semanas} 
            selected={filters.semanas} 
            onChange={(s) => handleMultiChange('semanas', s)} 
          />
          <MultiSelect 
            label="Quinzena" 
            options={options.quinzenas} 
            selected={filters.quinzenas} 
            onChange={(s) => handleMultiChange('quinzenas', s)} 
          />
          <MultiSelect 
            label="Rota Válida" 
            options={['OK', 'NOK']} 
            selected={filters.rotaValida} 
            onChange={(s) => handleMultiChange('rotaValida', s)} 
          />
          <MultiSelect 
            label="Rodou Domingo" 
            options={['OK', 'NOK']} 
            selected={filters.rodouDomingo} 
            onChange={(s) => handleMultiChange('rodouDomingo', s)} 
          />
        </div>
      )}

      <div className="flex justify-center">
        <button 
          onClick={() => setShowAll(!showAll)}
          className="text-emerald-600 font-bold uppercase tracking-widest text-[10px] hover:text-emerald-700 transition-colors flex items-center gap-2"
        >
          {showAll ? 'Ocultar Filtros Avançados' : 'Mostrar Filtros Avançados'}
        </button>
      </div>
    </div>
  );
};

export default FilterBar;
