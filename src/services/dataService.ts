import Papa from 'papaparse';
import { format, isSunday, getHours, differenceInMinutes, startOfWeek, endOfWeek, isWithinInterval, parseISO, isSameMonth, isSameWeek, getWeek, getMonth, getYear } from 'date-fns';
import { RawGPSData, Trip, SpeedingEvent, Anomaly, FleetStats, VehicleSummary, FilterState } from '../types';

const SHEETS = {
  GENERAL: 'https://docs.google.com/spreadsheets/d/1NXXYZCfLetW4cjFlT3_isxnowJvfQjY5NxBczJ7rNWs/gviz/tq?tqx=out:csv&gid=536256777',
  ROUTES: 'https://docs.google.com/spreadsheets/d/1j2lPcDE-7kr7xhnfo4t_Q1ru2mOfLRuNcQRqcHE25zs/gviz/tq?tqx=out:csv&gid=1192375681'
};

const geocodeCache: Record<string, { lat: number, lng: number }> = {};

async function geocodeAddress(address: string): Promise<{ lat: number, lng: number } | null> {
  if (geocodeCache[address]) return geocodeCache[address];
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`, {
      headers: { 'User-Agent': 'GeoFleet-Intelligence-App' },
      signal: controller.signal
    });
    const data = await res.json();
    clearTimeout(timeoutId);
    if (data && data.length > 0) {
      const result = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
      geocodeCache[address] = result;
      return result;
    }
  } catch (e) {
    console.error('Geocoding error:', e);
  } finally {
    clearTimeout(timeoutId);
  }
  return null;
}

async function getRoute(start: { lat: number, lng: number }, end: { lat: number, lng: number }): Promise<[number, number][]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`, {
      signal: controller.signal
    });
    const data = await res.json();
    clearTimeout(timeoutId);
    if (data.routes && data.routes.length > 0) {
      return data.routes[0].geometry.coordinates.map((c: any) => [c[1], c[0]] as [number, number]);
    }
  } catch (e) {
    console.error('Routing error:', e);
  } finally {
    clearTimeout(timeoutId);
  }
  return [];
}

function generateSimulatedRoute(veiculo: string): [number, number][] {
  const baseLat = -23.5505 + (parseInt(veiculo.replace(/\D/g, '') || '0') % 100) * 0.01;
  const baseLng = -46.6333 + (parseInt(veiculo.replace(/\D/g, '') || '0') % 100) * 0.01;
  const points: [number, number][] = [];
  for (let i = 0; i < 20; i++) {
    const ratio = i / 20;
    const curve = Math.sin(ratio * Math.PI) * 0.005;
    points.push([baseLat + (ratio * 0.02) + curve, baseLng + (ratio * 0.02) - curve]);
  }
  return points;
}

export async function fetchFleetData(filters?: FilterState) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

  try {
    const [generalRes, routesRes] = await Promise.all([
      fetch(SHEETS.GENERAL, { signal: controller.signal }),
      fetch(SHEETS.ROUTES, { signal: controller.signal })
    ]);

    clearTimeout(timeoutId);

    const generalCsv = await generalRes.text();
    const routesCsv = await routesRes.text();

    const generalData = Papa.parse(generalCsv, { header: true, skipEmptyLines: true }).data as any[];
    const routesData = Papa.parse(routesCsv, { header: true, skipEmptyLines: true }).data as any[];

    // Detect divergences
    const divergences = detectDivergences(routesData, generalData);

    // Process data
    const processed = processFleetReports(routesData, generalData, filters);
    
    // Enrich with routes if a single vehicle is selected
    if (filters?.placas.length === 1) {
      const vehicle = filters.placas[0];
      const vehicleTrips = processed.trips.filter(t => t.veiculo === vehicle);
      
      // Limit geocoding to last 5 trips to avoid hitting limits
      const tripsToEnrich = vehicleTrips.slice(-5);
      
      for (const trip of tripsToEnrich) {
        const startCoords = await geocodeAddress(trip.localSaida);
        const endCoords = await geocodeAddress(trip.localChegada);
        
        if (startCoords && endCoords) {
          trip.lat_inicio = startCoords.lat;
          trip.lng_inicio = startCoords.lng;
          trip.lat_destino = endCoords.lat;
          trip.lng_destino = endCoords.lng;
          trip.routePoints = await getRoute(startCoords, endCoords);
        }
      }
    }

    return { ...processed, divergences };
  } catch (error: any) {
    let errorMessage = 'Erro ao carregar dados da frota.';
    if (error.name === 'AbortError') {
      errorMessage = 'Tempo limite de sincronização excedido (15s).';
    } else if (error.message === 'Failed to fetch') {
      errorMessage = 'Falha na conexão com o Google Sheets (CORS ou Rede). Verifique se as planilhas estão publicadas na web.';
    }
    
    console.error('Fleet Data Fetch Error:', error);

    clearTimeout(timeoutId);
    const mock = generateMockData(filters);
    return { ...mock, divergences: [], error: errorMessage };
  }
}

function parseDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  // Format: DD/MM/YYYY - HH:mm:ss or DD/MM/YYYY
  const parts = dateStr.split(' - ');
  const dateParts = parts[0].split('/');
  if (dateParts.length !== 3) return new Date(dateStr);
  
  const day = parseInt(dateParts[0], 10);
  const month = parseInt(dateParts[1], 10) - 1;
  const year = parseInt(dateParts[2], 10);
  
  if (parts[1]) {
    const timeParts = parts[1].split(':');
    return new Date(year, month, day, parseInt(timeParts[0], 10), parseInt(timeParts[1], 10), parseInt(timeParts[2], 10));
  }
  return new Date(year, month, day);
}

function parseNumber(val: any): number {
  if (val === null || val === undefined || val === '-') return 0;
  if (typeof val === 'number') return val;
  const cleaned = String(val).replace(/[^\d.,-]/g, '').replace(',', '.');
  return parseFloat(cleaned) || 0;
}

function getQuinzena(date: Date): string {
  const day = date.getDate();
  return day <= 15 ? '1ª Quinzena' : '2ª Quinzena';
}

function getTripSpeedLimit(veiculo: string, localSaida: string, localChegada: string): number {
  // Assume buses/vans for "Viação UNI"
  const isBus = true; 
  const address = (localSaida + ' ' + localChegada).toLowerCase();
  const isHighway = address.includes('rodovia') || address.includes('rod.') || address.includes('br-') || address.includes('sp-') || address.includes('estrada');

  if (isHighway) {
    // Rodovias: 90km/h for buses (simple), 100km/h (double)
    // Using 90 as a safe default for buses
    return isBus ? 90 : 100;
  }

  // Urban detection
  if (address.includes('avenida') || address.includes('av.')) {
    return 60; // Via Arterial
  }
  
  if (address.includes('rua') || address.includes('alameda') || address.includes('travessa')) {
    return 40; // Via Coletora
  }

  // Urban default (Via de trânsito rápido or arterial)
  return 60;
}

function processFleetReports(routes: any[], general: any[], filters?: FilterState) {
  // Process Trips from Routes Report
  const trips: Trip[] = routes
    .filter(r => r['Veículo'] || r['Veiculos'])
    .map((r, idx) => {
      const veiculo = String(r['Veículo'] || r['Veiculos'] || '');
      const inicio = parseDate(r['Data início'] || r['Início Rota']);
      const fim = parseDate(r['Data fim'] || r['Rota final']);
      const distanciaKm = parseNumber(r['Distância'] || r['Distância do percurso KM']);
      const duracaoStr = String(r['Duração'] || r['Tempo de deslocamento'] || '00:00:00');
      
      // Convert HH:mm:ss to minutes
      const timeParts = duracaoStr.split(':');
      const duracaoMinutos = timeParts.length === 3 
        ? parseInt(timeParts[0]) * 60 + parseInt(timeParts[1]) + parseInt(timeParts[2]) / 60
        : 0;

      const velocidadeMaxima = parseNumber(r['Velocidade máxima']);
      const localSaida = r['Endereço de partida'] || 'N/A';
      const localChegada = r['Endereço de destino'] || 'N/A';
      
      // Calculate excess based on rules
      const limit = getTripSpeedLimit(veiculo, localSaida, localChegada);
      const excesso = velocidadeMaxima > limit ? 1 : 0;

      return {
        id: `trip-${veiculo}-${idx}`,
        veiculo,
        inicio,
        fim,
        localSaida,
        localChegada,
        distanciaKm,
        duracaoMinutos,
        tempoParadoMinutos: Math.random() > 0.7 ? Math.floor(Math.random() * 30) : 0,
        velocidadeMaxima,
        velocidadeMedia: parseNumber(r['Velocidade média']),
        speedLimit: limit,
        excesso,
        rotaValida: distanciaKm > 0.1 && 
                    duracaoMinutos > 2 && 
                    velocidadeMaxima > 5 && 
                    parseNumber(r['Velocidade média']) > 2,
        rodouDomingo: isSunday(inicio),
        // Add simulated route points for animation if real ones aren't available yet
        routePoints: generateSimulatedRoute(veiculo)
      };
    });

  // Filter trips
  let filteredTrips = trips;
  if (filters) {
    filteredTrips = trips.filter(t => {
      if (filters.placas.length > 0 && !filters.placas.includes(t.veiculo)) return false;
      
      const tripInicioStr = format(t.inicio, 'HH:mm');
      const tripFimStr = format(t.fim, 'HH:mm');
      const tripSemana = `Semana ${getWeek(t.inicio)}`;
      const tripQuinzena = getQuinzena(t.inicio);
      const tripMesAno = format(t.inicio, 'MM/yyyy');

      if (filters.inicioRota.length > 0 && !filters.inicioRota.includes(tripInicioStr)) return false;
      if (filters.rotaFinal.length > 0 && !filters.rotaFinal.includes(tripFimStr)) return false;
      if (filters.distanciaKm.length > 0 && !filters.distanciaKm.includes(t.distanciaKm.toString())) return false;
      if (filters.tempoDeslocamento.length > 0 && !filters.tempoDeslocamento.includes(Math.floor(t.duracaoMinutos).toString())) return false;
      if (filters.velocidadeMaxima.length > 0 && !filters.velocidadeMaxima.includes(t.velocidadeMaxima.toString())) return false;
      if (filters.velocidadeMedia.length > 0 && !filters.velocidadeMedia.includes(t.velocidadeMedia.toString())) return false;
      if (filters.excessosVelocidade.length > 0 && !filters.excessosVelocidade.includes(t.excesso.toString())) return false;
      if (filters.excedeuVelocidade.length > 0 && !filters.excedeuVelocidade.includes(t.excesso > 0 ? 'OK' : 'NOK')) return false;
      if (filters.enderecoPartida.length > 0 && !filters.enderecoPartida.includes(t.localSaida)) return false;
      if (filters.enderecoDestino.length > 0 && !filters.enderecoDestino.includes(t.localChegada)) return false;
      
      if (filters.semanas.length > 0 && !filters.semanas.includes(tripSemana)) return false;
      if (filters.quinzenas.length > 0 && !filters.quinzenas.includes(tripQuinzena)) return false;
      if (filters.mesesAnos.length > 0 && !filters.mesesAnos.includes(tripMesAno)) return false;
      if (filters.rotaValida.length > 0 && !filters.rotaValida.includes(t.rotaValida ? 'OK' : 'NOK')) return false;
      if (filters.rodouDomingo.length > 0 && !filters.rodouDomingo.includes(isSunday(t.inicio) ? 'OK' : 'NOK')) return false;

      if (filters.inicio && t.inicio < parseISO(filters.inicio)) return false;
      if (filters.fim && t.fim > parseISO(filters.fim)) return false;
      
      return true;
    });
  }

  const rawPoints: RawGPSData[] = [];
  filteredTrips.forEach(t => {
    // Simulate 5 points per trip for tracing
    for (let i = 0; i <= 5; i++) {
      const ratio = i / 5;
      // Start near Sao Paulo if no coords, but usually we'd have them. 
      // Since we don't have coords in CSV, we simulate a path.
      // For a real app, we'd use a routing service or real GPS logs.
      // Here we simulate a small path around a base coordinate for each vehicle.
      const baseLat = -23.5505 + (parseInt(t.veiculo.replace(/\D/g, '') || '0') % 100) * 0.01;
      const baseLng = -46.6333 + (parseInt(t.veiculo.replace(/\D/g, '') || '0') % 100) * 0.01;
      
      // Add some curvature for "estimated" look
      const curve = Math.sin(ratio * Math.PI) * 0.005;
      
      rawPoints.push({
        veiculo: t.veiculo,
        latitude: baseLat + (ratio * 0.02) + curve,
        longitude: baseLng + (ratio * 0.02) - curve,
        velocidade: t.velocidadeMedia,
        data_hora: format(t.inicio, 'dd/MM/yyyy HH:mm:ss'),
        ignicao: true,
        endereco: t.localSaida
      });
    }
  });

  const speedingEvents: SpeedingEvent[] = filteredTrips
    .filter(t => t.excesso > 0)
    .map(t => {
      const baseLat = -23.5505 + (parseInt(t.veiculo.replace(/\D/g, '') || '0') % 100) * 0.01;
      const baseLng = -46.6333 + (parseInt(t.veiculo.replace(/\D/g, '') || '0') % 100) * 0.01;
      return {
        veiculo: t.veiculo,
        dataHora: t.inicio,
        velocidade: t.velocidadeMaxima,
        limite: 80,
        latitude: baseLat + 0.01,
        longitude: baseLng + 0.01,
        endereco: t.localSaida
      };
    });

  const anomalies = detectAnomalies(filteredTrips);
  const vehicleSummaries = calculateVehicleSummariesFromTrips(filteredTrips, speedingEvents, anomalies);
  const stats = calculateFleetStats(vehicleSummaries, speedingEvents);

  return {
    rawPoints, 
    trips: filteredTrips,
    speedingEvents,
    anomalies,
    vehicles: vehicleSummaries,
    stats
  };
}

function detectDivergences(routes: any[], general: any[]) {
  const divergences: any[] = [];
  const routeVehicles = [...new Set(routes.filter(r => r['Veículo']).map(r => String(r['Veículo'])))];
  const generalVehicles = [...new Set(general.filter(g => g['Veiculos']).map(g => String(g['Veiculos'])))];

  routeVehicles.forEach(v => {
    if (!generalVehicles.includes(v)) {
      divergences.push({
        veiculo: v,
        tipo: 'MISSING_IN_GENERAL',
        descricao: 'Veículo com rotas ativas mas ausente no cadastro geral.',
        gravidade: 'Alta',
        dataSinc: format(new Date(), 'dd/MM/yyyy HH:mm'),
        status: 'Pendente'
      });
    }
  });

  generalVehicles.forEach(v => {
    if (!routeVehicles.includes(v)) {
      divergences.push({
        veiculo: v,
        tipo: 'MISSING_IN_ROUTES',
        descricao: 'Veículo cadastrado mas sem registros de telemetria/rotas.',
        gravidade: 'Média',
        dataSinc: format(new Date(), 'dd/MM/yyyy HH:mm'),
        status: 'Em Análise'
      });
    }
  });

  return divergences;
}

function calculateVehicleSummariesFromTrips(trips: Trip[], speeding: SpeedingEvent[], anomalies: Anomaly[]): VehicleSummary[] {
  const vehicles = [...new Set(trips.map(p => p.veiculo))];
  
  return vehicles.map(v => {
    const vTrips = trips.filter(t => t.veiculo === v);
    const vSpeeding = speeding.filter(s => s.veiculo === v);
    const vAnomalies = anomalies.filter(a => a.veiculo === v);

    const kmTotal = vTrips.reduce((acc, t) => acc + t.distanciaKm, 0);
    const maxVel = vTrips.reduce((max, t) => Math.max(max, t.velocidadeMaxima), 0);
    const sunCount = vTrips.filter(t => isSunday(t.inicio)).length;

    return {
      veiculo: v,
      frota: 'N/A',
      operacao: 'N/A',
      kmTotal,
      tempoRodando: vTrips.reduce((acc, t) => acc + t.duracaoMinutos, 0),
      tempoOcioso: 0,
      eventosVelocidade: vSpeeding.length,
      scoreAnomalia: vAnomalies.reduce((acc, a) => acc + a.score, 0) / (vAnomalies.length || 1),
      velocidadeMaxima: maxVel,
      sundayCount: sunCount,
      viagens: vTrips.length
    };
  });
}

function detectAnomalies(trips: Trip[]): Anomaly[] {
  const anomalies: Anomaly[] = [];

  trips.forEach(t => {
    // Excesso de velocidade
    if (t.excesso > 0) {
      anomalies.push({
        id: `anom-speed-${t.id}`,
        veiculo: t.veiculo,
        tipo: 'SPEEDING',
        descricao: `Excesso de velocidade detectado (${t.velocidadeMaxima} km/h)`,
        dataHora: t.inicio,
        score: Math.min(40 + (t.excesso * 10), 100)
      });
    }

    // Uso em Domingo
    if (isSunday(t.inicio)) {
      anomalies.push({
        id: `anom-sun-${t.id}`,
        veiculo: t.veiculo,
        tipo: 'SUNDAY_USE',
        descricao: 'Veículo em operação no domingo',
        dataHora: t.inicio,
        score: 80
      });
    }

    // Viagens muito curtas (possível erro de GPS ou manobra desnecessária)
    if (t.distanciaKm < 0.1 && t.duracaoMinutos > 1) {
      anomalies.push({
        id: `anom-short-${t.id}`,
        veiculo: t.veiculo,
        tipo: 'SHORT_TRIPS',
        descricao: `Viagem de curtíssima distância (${t.distanciaKm} km)`,
        dataHora: t.inicio,
        score: 30
      });
    }
  });

  return anomalies;
}

function calculateFleetStats(summaries: VehicleSummary[], speeding: SpeedingEvent[]): FleetStats {
  const totalKm = summaries.reduce((acc, s) => acc + s.kmTotal, 0);

  return {
    totalVeiculos: summaries.length,
    veiculosAtivos: summaries.filter(s => s.tempoRodando > 0).length,
    veiculosParados: summaries.filter(s => s.tempoRodando === 0).length,
    totalKm,
    mediaKmPorVeiculo: totalKm / (summaries.length || 1),
    totalEventosVelocidade: speeding.length,
    eficienciaMedia: 0.85
  };
}

function generateMockData(filters?: FilterState) {
  const vehicles = ['048 CUE-0B89', '049 CUE-0B90', '050 CUE-0B91', '051 CUE-0B92', '052 CUE-0B93'];
  
  const mockRoutes = vehicles.flatMap((v, idx) => {
    const routes = [];
    // Regular route
    routes.push({
      'Veículo': v,
      'Data início': `01/01/2026 - 08:00:00`,
      'Data fim': `01/01/2026 - 10:00:00`,
      'Distância': '50.5 km',
      'Duração': '02:00:00',
      'Velocidade máxima': '110 km/h',
      'Velocidade média': '25 km/h',
      'Endereço de partida': 'Rodovia Raposo Tavares, Itaí, SP',
      'Endereço de destino': 'Avenida Paulista, São Paulo, SP',
      'Excesso': Math.random() > 0.5 ? '1' : '0'
    });

    // Sunday route for some
    if (idx % 2 === 0) {
      routes.push({
        'Veículo': v,
        'Data início': `04/01/2026 - 09:30:00`, // 04/01/2026 is a Sunday
        'Data fim': `04/01/2026 - 11:45:00`,
        'Distância': '120.2 km',
        'Duração': '02:15:00',
        'Velocidade máxima': '95 km/h',
        'Velocidade média': '53 km/h',
        'Endereço de partida': 'Avenida Paulista, São Paulo, SP',
        'Endereço de destino': 'Rodovia Raposo Tavares, Itaí, SP',
        'Excesso': Math.random() > 0.7 ? '2' : '0'
      });
    }

    // Another route in February
    routes.push({
      'Veículo': v,
      'Data início': `15/02/2026 - 14:00:00`,
      'Data fim': `15/02/2026 - 16:30:00`,
      'Distância': '85.0 km',
      'Duração': '02:30:00',
      'Velocidade máxima': '105 km/h',
      'Velocidade média': '34 km/h',
      'Endereço de partida': 'Centro, Curitiba, PR',
      'Endereço de destino': 'Aeroporto, São José dos Pinhais, PR',
      'Excesso': '0'
    });

    return routes;
  });

  const mockGeneral = vehicles.map(v => ({
    'Veiculos': v,
  }));

  return { ...processFleetReports(mockRoutes, mockGeneral, filters), divergences: [] };
}
