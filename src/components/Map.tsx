import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.heat';
import { Trash2, Layers, Crosshair, Map as MapIcon, ShieldCheck, Download, ArrowRight, Calculator, Shield, Activity, LocateFixed, Eye, EyeOff, Maximize2, Minimize2 } from 'lucide-react';
import { RawGPSData, Trip, SpeedingEvent } from '../types';

// Fix for Leaflet marker icons in some environments
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface MapProps {
  points: RawGPSData[];
  trips: Trip[];
  speedingEvents: SpeedingEvent[];
  selectedVehicle?: string;
  onSelectVehicle?: (vehicle: string) => void;
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
}

const MAP_STYLES = [
  { id: 'light', name: 'Claro', url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png' },
  { id: 'dark', name: 'Escuro', url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png' },
  { id: 'satellite', name: 'Satélite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
  { id: 'voyager', name: 'Voyager', url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png' },
];

const Map: React.FC<MapProps> = ({ 
  points, 
  trips, 
  speedingEvents, 
  selectedVehicle, 
  onSelectVehicle,
  isMaximized = false,
  onToggleMaximize
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markerClusterGroup = useRef<any>(null);
  const heatmapLayer = useRef<any>(null);
  const routeLayer = useRef<L.Polyline | null>(null);
  const replayMarker = useRef<L.Marker | null>(null);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const [isReplaying, setIsReplaying] = useState(false);
  const [showOnlyRoute, setShowOnlyRoute] = useState(false);
  const [mapStyle, setMapStyle] = useState('dark');
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showUI, setShowUI] = useState(true);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const replayInterval = useRef<any>(null);
  const ghostMarkers = useRef<L.Marker[]>([]);

  useEffect(() => {
    if (mapRef.current && !leafletMap.current) {
      leafletMap.current = L.map(mapRef.current, { zoomControl: false }).setView([-23.5505, -46.6333], 12);
      
      const style = MAP_STYLES.find(s => s.id === mapStyle) || MAP_STYLES[1]; // Default to dark
      tileLayerRef.current = L.tileLayer(style.url, {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
      }).addTo(leafletMap.current);
      
      L.control.zoom({ position: 'bottomright' }).addTo(leafletMap.current);
      
      markerClusterGroup.current = (L as any).markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 50
      }).addTo(leafletMap.current);
    }

    return () => {
      if (leafletMap.current) {
        leafletMap.current.remove();
        leafletMap.current = null;
      }
      if (replayInterval.current) clearInterval(replayInterval.current);
      ghostMarkers.current.forEach(m => m.remove());
    };
  }, []);

  useEffect(() => {
    if (leafletMap.current && tileLayerRef.current) {
      const style = MAP_STYLES.find(s => s.id === mapStyle) || MAP_STYLES[0];
      tileLayerRef.current.setUrl(style.url);
    }
  }, [mapStyle]);

  // Ambient Animation (Ghost Fleet)
  useEffect(() => {
    if (!leafletMap.current || selectedVehicle) {
      ghostMarkers.current.forEach(m => m.remove());
      ghostMarkers.current = [];
      return;
    }

    const generateRandomPath = (center: [number, number], count: number): [number, number][] => {
      const path: [number, number][] = [];
      let current = [...center] as [number, number];
      for (let i = 0; i < count; i++) {
        path.push([...current] as [number, number]);
        current[0] += (Math.random() - 0.5) * 0.01;
        current[1] += (Math.random() - 0.5) * 0.01;
      }
      return path;
    };

    const createGhostMarker = () => {
      const startPos: [number, number] = [
        -23.5505 + (Math.random() - 0.5) * 0.15,
        -46.6333 + (Math.random() - 0.5) * 0.15
      ];
      const path = generateRandomPath(startPos, 30);
      
      const icon = L.divIcon({
        className: 'ghost-vehicle-icon',
        html: `
          <div class="uber-car-container">
            <div class="car-body">
              <svg viewBox="0 0 24 24" fill="#3b82f6" xmlns="http://www.w3.org/2000/svg">
                <path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.15-3.42C6.28 7.21 6.61 7 7 7h10c.39 0 .72.21.85.58L19 11H5z"/>
              </svg>
            </div>
            <div class="car-shadow"></div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker(path[0], { icon, opacity: 0 }).addTo(leafletMap.current!);
      
      // Fade in
      setTimeout(() => {
        const el = marker.getElement();
        if (el) el.style.opacity = '0.8';
      }, 100);

      let step = 0;
      const interval = setInterval(() => {
        if (!leafletMap.current || selectedVehicle) {
          clearInterval(interval);
          marker.remove();
          return;
        }
        
        const nextStep = (step + 1) % path.length;
        const currentPos = path[step];
        const nextPos = path[nextStep];
        
        const angle = Math.atan2(nextPos[0] - currentPos[0], nextPos[1] - currentPos[1]) * (180 / Math.PI);
        const el = marker.getElement();
        if (el) {
          const container = el.querySelector('.uber-car-container') as HTMLElement;
          if (container) container.style.transform = `rotate(${angle + 90}deg)`;
        }

        marker.setLatLng(nextPos);
        step = nextStep;
      }, 2000 + Math.random() * 2000);

      return marker;
    };

    const markers: L.Marker[] = [];
    for (let i = 0; i < 20; i++) {
      const m = createGhostMarker();
      if (m) markers.push(m);
    }
    ghostMarkers.current = markers;

    return () => {
      markers.forEach(m => m.remove());
    };
  }, [selectedVehicle]);

  const stopReplay = () => {
    if (replayInterval.current) {
      clearInterval(replayInterval.current);
      replayInterval.current = null;
    }
    if (replayMarker.current) {
      replayMarker.current.remove();
      replayMarker.current = null;
    }
    setIsReplaying(false);
  };

  const startReplay = (path: [number, number][]) => {
    if (!leafletMap.current || path.length < 2) return;
    stopReplay();
    setIsReplaying(true);

    let currentIndex = 0;
    const vehicleIcon = L.divIcon({
      className: 'replay-vehicle-icon',
      html: `<div style="background-color: #3b82f6; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 15px rgba(59,130,246,0.6); display: flex; items-center; justify-center; color: white;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    replayMarker.current = L.marker(path[0], { icon: vehicleIcon }).addTo(leafletMap.current);

    replayInterval.current = setInterval(() => {
      if (!leafletMap.current) {
        clearInterval(replayInterval.current);
        return;
      }
      if (currentIndex >= path.length - 1) {
        currentIndex = 0; // Loop animation
      }
      currentIndex++;
      replayMarker.current?.setLatLng(path[currentIndex]);
      
      // Only pan if it's the active replay and not too far
      if (currentIndex % 5 === 0) {
        leafletMap.current.panTo(path[currentIndex], { animate: true });
      }
    }, 150 / replaySpeed);
  };

  // Auto-start replay when vehicle is selected (if not showOnlyRoute)
  useEffect(() => {
    if (selectedVehicle && !showOnlyRoute) {
      const vehicleTrips = trips.filter(t => t.veiculo === selectedVehicle);
      const lastTrip = vehicleTrips[vehicleTrips.length - 1];
      if (lastTrip?.routePoints && lastTrip.routePoints.length > 0) {
        startReplay(lastTrip.routePoints!);
      }
    } else {
      stopReplay();
    }
  }, [selectedVehicle, showOnlyRoute]);

  useEffect(() => {
    if (!leafletMap.current || !markerClusterGroup.current) return;

    markerClusterGroup.current.clearLayers();
    if (routeLayer.current) routeLayer.current.remove();
    if (heatmapLayer.current) heatmapLayer.current.remove();
    stopReplay();

    // 1. Draw Routes
    const vehicleTrips = selectedVehicle ? trips.filter(t => t.veiculo === selectedVehicle) : [];
    const allRoutePoints: [number, number][] = [];

    vehicleTrips.forEach(trip => {
      if (trip.routePoints && trip.routePoints.length > 0) {
        L.polyline(trip.routePoints, {
          color: '#10b981',
          weight: 5,
          opacity: 0.8,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(leafletMap.current!);
        
        allRoutePoints.push(...trip.routePoints);

        // Start/End Markers
        const startIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color: #10b981; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(16,185,129,0.5);"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6]
        });

        const endIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color: #ef4444; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 15px rgba(239,68,68,0.5);"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });

        if (trip.lat_inicio && trip.lng_inicio) {
          L.marker([trip.lat_inicio, trip.lng_inicio], { icon: startIcon })
            .bindPopup(`<b>Início:</b> ${trip.localSaida}`)
            .addTo(markerClusterGroup.current);
        }

        if (trip.lat_destino && trip.lng_destino) {
          L.marker([trip.lat_destino, trip.lng_destino], { icon: endIcon })
            .bindPopup(`<b>Fim:</b> ${trip.localChegada}`)
            .addTo(markerClusterGroup.current);
        }
      }
    });

    // 2. Speeding Events (Clustered)
    const vSpeeding = selectedVehicle ? speedingEvents.filter(s => s.veiculo === selectedVehicle) : speedingEvents;
    vSpeeding.forEach(s => {
      const speedingIcon = L.divIcon({
        className: 'speeding-icon',
        html: `<div style="background-color: #f59e0b; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 8px rgba(245,158,11,0.6);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });

      L.marker([s.latitude, s.longitude], { icon: speedingIcon })
        .bindPopup(`<b>Excesso:</b> ${s.velocidade} km/h<br><b>Veículo:</b> ${s.veiculo}`)
        .addTo(markerClusterGroup.current);
    });

    // 3. Heatmap (Stops)
    const stopPoints = vehicleTrips
      .filter(t => t.tempoParadoMinutos > 0 && t.lat_inicio && t.lng_inicio)
      .map(t => [t.lat_inicio!, t.lng_inicio!, t.tempoParadoMinutos / 60] as [number, number, number]);

    if (stopPoints.length > 0) {
      heatmapLayer.current = (L as any).heatLayer(stopPoints, {
        radius: 25,
        blur: 15,
        maxZoom: 17,
        gradient: { 0.4: 'blue', 0.65: 'lime', 1: 'red' }
      }).addTo(leafletMap.current!);
    }

    // 4. Pulsing Current Position
    const lastPoint = points.filter(p => selectedVehicle ? p.veiculo === selectedVehicle : true).pop();
    if (lastPoint) {
      const pulseIcon = L.divIcon({
        className: 'pulse-icon',
        html: `<div class="pulsing-marker"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });

      L.marker([lastPoint.latitude, lastPoint.longitude], { icon: pulseIcon })
        .bindPopup(`<b>Posição Atual:</b> ${lastPoint.veiculo}<br>${lastPoint.data_hora}`)
        .addTo(leafletMap.current!);

      if (selectedVehicle) {
        leafletMap.current.setView([lastPoint.latitude, lastPoint.longitude], 14);
      }
    }

    if (allRoutePoints.length > 0) {
      const bounds = L.latLngBounds(allRoutePoints);
      leafletMap.current.fitBounds(bounds, { padding: [50, 50] });
    }

  }, [points, trips, speedingEvents, selectedVehicle]);

  const fitAllVehicles = () => {
    if (!leafletMap.current || points.length === 0) return;
    
    // Get latest point for each vehicle to fit precisely where they are now
    const latestPositions = Array.from(
      points.reduce((acc, p) => {
        acc.set(p.veiculo, p);
        return acc;
      }, new Map<string, RawGPSData>()).values()
    ) as RawGPSData[];

    if (latestPositions.length === 0) return;

    const bounds = L.latLngBounds(latestPositions.map(p => [p.latitude, p.longitude]));
    leafletMap.current.fitBounds(bounds, { padding: [100, 100], animate: true });
  };

  const clearMap = () => {
    if (onSelectVehicle) onSelectVehicle('');
    if (leafletMap.current) {
      leafletMap.current.setView([-23.5505, -46.6333], 12);
    }
  };

  return (
    <div className="relative w-full h-full rounded-[2.5rem] overflow-hidden border border-slate-200 shadow-sm bg-white p-1">
      <style>{`
        .pulsing-marker {
          width: 12px;
          height: 12px;
          background-color: #3b82f6;
          border-radius: 50%;
          border: 2px solid white;
          box-shadow: 0 0 0 rgba(59, 130, 246, 0.4);
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7); }
          70% { box-shadow: 0 0 0 15px rgba(59, 130, 246, 0); }
          100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
        }
        .ghost-vehicle-icon {
          background: transparent !important;
          border: none !important;
        }
        .uber-car-container {
          transition: transform 0.8s cubic-bezier(0.4, 0, 0.2, 1);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        }
        .car-body {
          width: 32px;
          height: 32px;
          z-index: 2;
          filter: drop-shadow(0 4px 6px rgba(0,0,0,0.4));
        }
        .car-shadow {
          position: absolute;
          width: 28px;
          height: 12px;
          background: rgba(0,0,0,0.2);
          border-radius: 50%;
          filter: blur(4px);
          bottom: -2px;
          z-index: 1;
        }
        .leaflet-marker-icon {
          transition: opacity 0.5s ease-in-out;
        }
      `}</style>
      <div ref={mapRef} className="w-full h-full rounded-[2.2rem] z-0" />
      
      {/* Map Controls */}
      <div className="absolute top-6 left-6 z-10 flex flex-col gap-3">
        {/* Action Buttons */}
        <div className="flex flex-col gap-2 bg-white/80 backdrop-blur-md p-2 rounded-2xl border border-slate-200 shadow-lg">
          <button
            onClick={clearMap}
            title="Limpar Mapas"
            className="p-3 rounded-xl text-slate-600 hover:bg-rose-50 hover:text-rose-500 transition-all flex items-center justify-center"
          >
            <Trash2 size={20} />
          </button>
          
          <div className="w-full h-px bg-slate-100" />
          
          <button
            onClick={() => setShowStyleMenu(!showStyleMenu)}
            title="Trocar Estilo de Mapas"
            className={`p-3 rounded-xl transition-all flex items-center justify-center ${showStyleMenu ? 'bg-emerald-500 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <Layers size={20} />
          </button>

          <button
            onClick={fitAllVehicles}
            title="Monitoramento e Localização"
            className="p-3 rounded-xl text-slate-600 hover:bg-blue-50 hover:text-blue-500 transition-all flex items-center justify-center"
          >
            <LocateFixed size={20} />
          </button>

          <div className="w-full h-px bg-slate-100" />

          <button 
            onClick={onToggleMaximize}
            className="p-3 bg-white hover:bg-slate-50 text-slate-600 rounded-2xl shadow-xl transition-all hover:scale-110 active:scale-95 group relative"
            title={isMaximized ? "Minimizar" : "Maximizar"}
          >
            {isMaximized ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
            <span className="absolute left-full ml-4 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-[1001]">
              {isMaximized ? "Sair da Tela Cheia" : "Tela Cheia"}
            </span>
          </button>

          <button
            onClick={() => setShowUI(!showUI)}
            title={showUI ? "Ocultar Monitoramento" : "Mostrar Monitoramento"}
            className={`p-3 rounded-xl transition-all flex items-center justify-center ${!showUI ? 'bg-amber-500 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            {showUI ? <Eye size={20} /> : <EyeOff size={20} />}
          </button>
        </div>

        {/* Style Menu */}
        {showStyleMenu && (
          <div className="flex flex-col gap-1 bg-white/90 backdrop-blur-md p-2 rounded-2xl border border-slate-200 shadow-xl animate-in fade-in slide-in-from-left-2 duration-200">
            {MAP_STYLES.map(style => (
              <button
                key={style.id}
                onClick={() => {
                  setMapStyle(style.id);
                  setShowStyleMenu(false);
                }}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-left transition-all ${
                  mapStyle === style.id 
                    ? 'bg-slate-900 text-white shadow-md' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {style.name}
              </button>
            ))}
          </div>
        )}

        {/* View Mode Toggle (Only when vehicle selected) */}
        {selectedVehicle && (
          <div className="flex bg-white/80 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 shadow-lg">
            <button
              onClick={() => setShowOnlyRoute(!showOnlyRoute)}
              className={`w-full px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                showOnlyRoute 
                  ? 'bg-emerald-500 text-white shadow-md' 
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${showOnlyRoute ? 'bg-white animate-pulse' : 'bg-emerald-500'}`} />
              {showOnlyRoute ? 'Apenas Rota Traçada' : 'Visualizar com Replay'}
            </button>
          </div>
        )}
      </div>

      {/* Floating Map Header */}
      {showUI && (
        <div className="absolute top-6 right-6 z-10 bg-white/80 backdrop-blur-lg p-4 rounded-2xl border border-white/40 shadow-xl flex items-center gap-4 animate-in fade-in zoom-in duration-300">
          <div className="flex flex-col">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Monitoramento</span>
            <span className="text-xs font-bold text-slate-800">
              {!selectedVehicle ? 'Frota Global' : `Veículo: ${selectedVehicle}`}
            </span>
          </div>
          <div className="w-px h-8 bg-slate-200 mx-1" />
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Ativo</span>
          </div>
        </div>
      )}

      {showUI && (
        <div className="absolute top-24 right-8 z-10 bg-white/90 backdrop-blur-md p-5 rounded-3xl border border-slate-200 shadow-xl space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Legenda</h5>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow-sm" />
            <span className="text-xs font-bold text-slate-600">Início</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-rose-500 border-2 border-white shadow-sm" />
            <span className="text-xs font-bold text-slate-600">Fim / Atual</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-amber-500 border-2 border-white shadow-sm" />
            <span className="text-xs font-bold text-slate-600">Excesso</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-1.5 bg-emerald-500/40 rounded-full" />
            <span className="text-xs font-bold text-slate-600">Trajeto OSRM</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-blue-500/30 blur-[2px]" />
            <span className="text-xs font-bold text-slate-600">Heatmap Paradas</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default Map;
