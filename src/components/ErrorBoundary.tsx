import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let errorMessage = this.state.error?.message;
      let firestoreError = null;
      try {
        if (errorMessage?.startsWith('{')) {
          firestoreError = JSON.parse(errorMessage);
          errorMessage = firestoreError.error;
        }
      } catch (e) {
        // Not a JSON error
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-10 font-sans">
          <div className="max-w-md w-full bg-white rounded-[2.5rem] p-12 shadow-2xl border border-rose-100 text-center space-y-8">
            <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center mx-auto">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <div className="space-y-3">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">Ops! Algo deu errado.</h2>
              <p className="text-slate-400 font-medium text-sm leading-relaxed">
                {firestoreError ? 'Ocorreu um erro de permissão ou acesso ao banco de dados.' : 'Ocorreu um erro inesperado na inicialização do GeoFleet. Por favor, tente recarregar a página.'}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Detalhes do Erro:</p>
              <p className="text-xs font-mono text-rose-600 break-all">{errorMessage}</p>
              {firestoreError && (
                <div className="mt-2 pt-2 border-t border-slate-200">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Operação: {firestoreError.operationType}</p>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Caminho: {firestoreError.path}</p>
                </div>
              )}
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
            >
              Recarregar Dashboard
            </button>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default ErrorBoundary;
