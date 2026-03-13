export interface RawGPSData {
  veiculo: string;
  data_hora: string;
  latitude: number;
  longitude: number;
  velocidade: number;
  ignicao: boolean;
  endereco: string;
  motorista?: string;
  frota?: string;
  operacao?: string;
}

export interface Trip {
  id: string;
  veiculo: string;
  motorista?: string;
  frota?: string;
  inicio: Date;
  fim: Date;
  localSaida: string;
  localChegada: string;
  distanciaKm: number;
  duracaoMinutos: number;
  tempoParadoMinutos: number;
  velocidadeMedia: number;
  velocidadeMaxima: number;
  speedLimit?: number;
  excesso: number;
  rotaValida: boolean;
  rodouDomingo: boolean;
  lat_inicio?: number;
  lng_inicio?: number;
  lat_destino?: number;
  lng_destino?: number;
  routePoints?: [number, number][];
}

export interface SpeedingEvent {
  veiculo: string;
  dataHora: Date;
  velocidade: number;
  limite: number;
  latitude: number;
  longitude: number;
  endereco: string;
}

export interface Anomaly {
  id: string;
  veiculo: string;
  frota?: string;
  tipo: 'LONG_IDLE' | 'NIGHT_USE' | 'SUNDAY_USE' | 'SPEED_ANOMALY' | 'SHORT_TRIPS' | 'MISSING_DATA' | 'SPEEDING';
  descricao: string;
  dataHora: Date;
  score: number;
  valor?: string;
}

export interface FleetStats {
  totalVeiculos: number;
  veiculosAtivos: number;
  veiculosParados: number;
  totalKm: number;
  mediaKmPorVeiculo: number;
  totalEventosVelocidade: number;
  eficienciaMedia: number;
}

export interface VehicleSummary {
  veiculo: string;
  frota: string;
  operacao: string;
  kmTotal: number;
  tempoRodando: number;
  tempoOcioso: number;
  eventosVelocidade: number;
  scoreAnomalia: number;
  velocidadeMaxima: number;
  sundayCount: number;
  viagens: number;
}

export interface Divergence {
  veiculo: string;
  tipo: 'MISSING_IN_GENERAL' | 'MISSING_IN_ROUTES' | 'DATA_MISMATCH';
  descricao: string;
  gravidade: 'Alta' | 'Média' | 'Baixa';
  dataSinc?: string;
  status?: string;
}

export interface FilterState {
  placas: string[];
  inicioRota: string[];
  rotaFinal: string[];
  distanciaKm: string[];
  tempoDeslocamento: string[];
  duracaoParada: string[];
  velocidadeMaxima: string[];
  velocidadeMedia: string[];
  excessosVelocidade: string[];
  excedeuVelocidade: string[];
  enderecoPartida: string[];
  enderecoDestino: string[];
  semanas: string[];
  quinzenas: string[];
  mesesAnos: string[];
  rotaValida: string[];
  rodouDomingo: string[];
  inicio: string;
  fim: string;
}
