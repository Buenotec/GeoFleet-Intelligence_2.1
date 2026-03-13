import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Sparkles, BrainCircuit, ChevronRight } from 'lucide-react';
import { FleetStats, VehicleSummary, Anomaly } from '../types';

interface GeminiInsightsProps {
  stats: FleetStats;
  vehicles: VehicleSummary[];
  anomalies: Anomaly[];
}

const GeminiInsights: React.FC<GeminiInsightsProps> = ({ stats, vehicles, anomalies }) => {
  const [insight, setInsight] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const generateInsight = async () => {
    if (!process.env.GEMINI_API_KEY) return;
    
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `
        Aja como um especialista em gestão de frotas. Analise os seguintes dados e forneça 3 recomendações estratégicas curtas e diretas em português.
        
        Dados da Frota:
        - Total de Veículos: ${stats.totalVeiculos}
        - KM Total: ${stats.totalKm.toFixed(0)} km
        - Eventos de Excesso de Velocidade: ${stats.totalEventosVelocidade}
        - Total de Anomalias: ${anomalies.length}
        
        Top 3 Veículos com maior risco:
        ${(vehicles || []).sort((a, b) => b.scoreAnomalia - a.scoreAnomalia).slice(0, 3).map(v => `- ${v.veiculo}: Score ${v.scoreAnomalia.toFixed(0)}`).join('\n')}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      setInsight(response.text || 'Não foi possível gerar insights no momento.');
    } catch (error: any) {
      console.error('Error generating AI insight:', error);
      if (error?.message?.includes('quota') || error?.status === 429) {
        setInsight('Limite de uso da IA atingido para este período. Tente novamente em alguns instantes.');
      } else {
        setInsight('Erro ao conectar com a inteligência artificial.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateInsight();
  }, [stats.totalKm]);

  return (
    <div className="bg-white border border-slate-200 p-8 rounded-[2.5rem] shadow-sm relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none" />
      
      <div className="flex items-center justify-between mb-8 relative z-10">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
            <Sparkles size={24} />
          </div>
          <div>
            <h4 className="text-slate-800 font-bold text-lg">Destaques de Desempenho</h4>
            <p className="text-slate-400 text-xs font-medium">Análise Superior/Inferior via Gemini AI</p>
          </div>
        </div>
        <button 
          onClick={generateInsight}
          disabled={loading}
          className="bg-slate-50 hover:bg-slate-100 text-slate-600 px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 disabled:opacity-50"
        >
          <BrainCircuit size={16} />
          {loading ? 'Analisando...' : 'Recalcular'}
        </button>
      </div>
      
      <div className="relative z-10">
        {loading ? (
          <div className="space-y-4">
            <div className="h-4 bg-slate-50 rounded-full animate-pulse w-full" />
            <div className="h-4 bg-slate-50 rounded-full animate-pulse w-3/4" />
            <div className="h-4 bg-slate-50 rounded-full animate-pulse w-5/6" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {insight.split('\n').filter(line => line.trim()).slice(0, 3).map((line, i) => (
              <div key={i} className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 group hover:bg-white hover:shadow-xl hover:border-emerald-500/20 transition-all duration-500">
                <div className="w-10 h-10 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-emerald-500 mb-4 shadow-sm group-hover:bg-emerald-500 group-hover:text-white transition-all">
                  <span className="font-bold text-sm">{i + 1}</span>
                </div>
                <p className="text-slate-600 text-sm leading-relaxed font-medium">
                  {line.replace(/^\d+\.\s*/, '').replace(/^-\s*/, '')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GeminiInsights;
