import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  TrendingUp, 
  Settings, 
  Search, 
  RefreshCw,
  Bell,
  User,
  ArrowRight,
  Info,
  Calculator,
  ShieldCheck,
  Fuel,
  DollarSign,
  Gauge,
  AlertTriangle,
  Calendar,
  Power,
  Zap,
  FileText,
  Download,
  TrendingDown,
  ShieldAlert,
  Clock,
  Users,
  Lock
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import StatsCard from './components/StatsCard';
import DonutKPI from './components/DonutKPI';
import Map from './components/Map';
import AnomaliesList from './components/AnomaliesList';
import AnomaliesTable from './components/AnomaliesTable';
import Charts from './components/Charts';
import GeminiInsights from './components/GeminiInsights';
import FilterBar from './components/FilterBar';
import Rankings from './components/Rankings';
import TripSummary from './components/TripSummary';
import { fetchFleetData } from './services/dataService';
import { format, getWeek } from 'date-fns';
import html2canvas from 'html2canvas';
import AnimatedBus from './components/AnimatedBus';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot,
  query,
  collection,
  where,
  handleFirestoreError,
  OperationType,
  FirebaseUser
} from './firebase';
import { FleetStats, VehicleSummary, Anomaly, RawGPSData, Trip, SpeedingEvent, FilterState, Divergence } from './types';

type Tab = 'dashboard' | 'map' | 'reports' | 'settings' | 'auditoria';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<{ displayName?: string; photoURL?: string; role?: string } | null>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [securityPassword, setSecurityPassword] = useState('');
  const DEFAULT_SECURITY_PASS = '112233';

  const [dbLinks, setDbLinks] = useState({
    general: 'https://docs.google.com/spreadsheets/d/1NXXYZCfLetW4cjFlT3_isxnowJvfQjY5NxBczJ7rNWs/edit?usp=sharing',
    routes: 'https://docs.google.com/spreadsheets/d/1j2lPcDE-7kr7xhnfo4t_Q1ru2mOfLRuNcQRqcHE25zs/edit?usp=sharing'
  });
  
  // Branding State
  const [branding, setBranding] = useState({
    name: 'GeoFleet',
    subtitle: 'Intelligence',
    company: 'Viação UNI',
    primaryColor: '#008a5e',
    bgImage: '',
    icon: 'TrendingUp',
    customIcon: '',
    reportLogo: ''
  });

  const BG_PRESETS = [
    { name: 'Nenhum', url: '' },
    { name: 'Tecnologia', url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&q=80&w=1920' },
    { name: 'Logística', url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&q=80&w=1920' },
    { name: 'Cidade Noite', url: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&q=80&w=1920' },
    { name: 'Estrada', url: 'https://images.unsplash.com/photo-1503387762-592dee58c460?auto=format&fit=crop&q=80&w=1920' }
  ];

  const REPORT_LOGO_PRESETS = [
    { name: 'Nenhum', url: '' },
    { name: 'Frota Verde', url: 'https://img.icons8.com/fluency/96/bus.png' },
    { name: 'Logística Azul', url: 'https://img.icons8.com/fluency/96/truck.png' },
    { name: 'Eco Leaf', url: 'https://img.icons8.com/fluency/96/leaf.png' },
    { name: 'Segurança', url: 'https://img.icons8.com/fluency/96/shield.png' }
  ];

  const loadLogoForPDF = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!url) return resolve('');
      if (url.startsWith('data:')) return resolve(url);
      
      const img = new Image();
      img.setAttribute('crossOrigin', 'anonymous');
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject('Could not get canvas context');
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject('Failed to load image');
      img.src = url;
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'icon' | 'bg' | 'reportLogo') => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onloadend = () => {
      let newBranding = { ...branding };
      if (type === 'icon') {
        newBranding.customIcon = reader.result as string;
      } else if (type === 'bg') {
        newBranding.bgImage = reader.result as string;
      } else if (type === 'reportLogo') {
        newBranding.reportLogo = reader.result as string;
      }
      setBranding(newBranding);
      saveSettings(newBranding);
    };
    reader.readAsDataURL(file);
  };

  const [isMapMaximized, setIsMapMaximized] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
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

  const [allOptions, setAllOptions] = useState<any>(null);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const installApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const [configFlags, setConfigFlags] = useState([
    { id: 'notify', label: 'Notificar Excessos em Tempo Real', desc: 'Envia alertas imediatos para a central em caso de velocidade acima do limite.', active: true },
    { id: 'sunday', label: 'Auditoria Automática de Domingos', desc: 'Marca automaticamente viagens realizadas aos domingos como anomalias.', active: true },
    { id: 'invalid', label: 'Identificar Rotas Inválidas', desc: 'Filtra automaticamente registros com distância < 0.02km ou sem movimento.', active: true },
    { id: 'precision', label: 'Modo de Alta Precisão (GPS)', desc: 'Aumenta a frequência de amostragem dos pontos de localização.', active: false },
  ]);

  // Firebase Logic
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      
      if (currentUser) {
        // Initial profile sync
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (!userDoc.exists()) {
          const initialProfile = {
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName || 'Gestor de Frota',
            photoURL: currentUser.photoURL || '',
            role: currentUser.email === 'univiacao@gmail.com' ? 'admin' : 'user'
          };
          await setDoc(doc(db, 'users', currentUser.uid), initialProfile);
          setUserProfile(initialProfile);
        } else {
          setUserProfile(userDoc.data());
        }
      } else {
        setUserProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sync User Profile and All Users with Firestore
  useEffect(() => {
    if (!isAuthReady || !user) return;

    // Sync current user profile
    const unsubProfile = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile(docSnap.data());
      }
    });

    // Sync all users for admin
    let unsubAllUsers = () => {};
    if (user.email === 'univiacao@gmail.com') {
      unsubAllUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        setAllUsers(snapshot.docs.map(doc => doc.data()));
      });
    }

    return () => {
      unsubProfile();
      unsubAllUsers();
    };
  }, [isAuthReady, user]);

  // Sync Settings with Firestore
  useEffect(() => {
    if (!isAuthReady) return;

    const unsubscribe = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.branding) setBranding(data.branding);
        if (data.configFlags) setConfigFlags(data.configFlags);
        if (data.dbLinks) setDbLinks(data.dbLinks);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/global');
    });

    return () => unsubscribe();
  }, [isAuthReady]);

  const saveSettings = async (newBranding?: any, newFlags?: any, newLinks?: any) => {
    if (!user) {
      try {
        await login();
        // After login, the user might need to click save again or we could try to resume.
        // For simplicity, we'll just trigger login and let them click save again once authenticated.
        return;
      } catch (error) {
        console.error('Login failed during save:', error);
        return;
      }
    }
    
    if (userProfile?.role !== 'admin') {
      alert('Apenas administradores podem salvar configurações globais.');
      return;
    }
    
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        branding: newBranding || branding,
        configFlags: newFlags || configFlags,
        dbLinks: newLinks || dbLinks,
        updatedAt: new Date(),
        updatedBy: user.uid
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/global');
    } finally {
      setIsSaving(false);
    }
  };

  const saveUserProfile = async (updates: Partial<{ displayName: string; photoURL: string }>) => {
    if (!user) return;
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'users', user.uid), updates, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleProfilePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onloadend = () => {
      saveUserProfile({ photoURL: reader.result as string });
    };
    reader.readAsDataURL(file);
  };

  const handleUnlock = () => {
    if (securityPassword === DEFAULT_SECURITY_PASS) {
      setIsUnlocked(true);
      setSecurityPassword('');
    } else {
      alert('Senha incorreta!');
    }
  };

  const login = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const toggleFlag = (id: string) => {
    const newFlags = configFlags.map(f => f.id === id ? { ...f, active: !f.active } : f);
    setConfigFlags(newFlags);
    saveSettings(undefined, newFlags);
  };

  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
  };

  const [data, setData] = useState<{
    stats: FleetStats;
    vehicles: VehicleSummary[];
    anomalies: Anomaly[];
    rawPoints: RawGPSData[];
    trips: Trip[];
    speedingEvents: SpeedingEvent[];
    divergences: Divergence[];
    error?: string;
  } | null>(null);

  const [globalData, setGlobalData] = useState<{
    vehicles: VehicleSummary[];
    trips: Trip[];
  } | null>(null);

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: '1', title: 'Excesso de Velocidade', desc: 'Veículo 113 atingiu 92km/h na Av. Brasil', time: 'Há 5 min', type: 'speed', read: false, userId: 'all', createdAt: new Date() },
    { id: '2', title: 'Uso em Domingo', desc: 'Veículo 662 detectado em movimento (Domingo)', time: 'Há 12 min', type: 'sunday', read: false, userId: 'all', createdAt: new Date() },
    { id: '3', title: 'Sincronização Concluída', desc: 'Base de dados atualizada com sucesso', time: 'Há 1h', type: 'sync', read: true, userId: 'all', createdAt: new Date() },
  ]);

  // Sync Notifications with Firestore
  useEffect(() => {
    if (!isAuthReady || !user) return;

    const q = query(collection(db, 'notifications'), where('userId', 'in', ['all', user.uid]));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedNotifications = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date()
      })) as any[];
      
      if (fetchedNotifications.length > 0) {
        setNotifications(fetchedNotifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });

    return () => unsubscribe();
  }, [isAuthReady, user]);

  const markNotificationAsRead = async (id: string) => {
    try {
      await setDoc(doc(db, 'notifications', id), { read: true }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const markAllNotificationsAsRead = async () => {
    const unread = notifications.filter(n => !n.read);
    for (const n of unread) {
      await markNotificationAsRead(n.id);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const fleetData = await fetchFleetData(filters);
      setData(fleetData);
      
      // Load global data for rankings and options if not already loaded
      if (!globalData) {
        const allData = await fetchFleetData({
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
        setGlobalData({
          vehicles: allData.vehicles,
          trips: allData.trips
        });
        
        // Set all options once
        setAllOptions({
          placas: Array.from(new Set(allData.trips.map(t => t.veiculo))).sort(),
          inicioRota: Array.from(new Set(allData.trips.map(t => format(t.inicio, 'HH:mm')))).sort(),
          rotaFinal: Array.from(new Set(allData.trips.map(t => format(t.fim, 'HH:mm')))).sort(),
          distanciaKm: Array.from(new Set(allData.trips.map(t => t.distanciaKm.toString()))).sort((a: string, b: string) => parseFloat(a) - parseFloat(b)),
          tempoDeslocamento: Array.from(new Set(allData.trips.map(t => Math.floor(t.duracaoMinutos).toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
          duracaoParada: Array.from(new Set(allData.trips.map(t => t.tempoParadoMinutos.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
          velocidadeMaxima: Array.from(new Set(allData.trips.map(t => t.velocidadeMaxima.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
          velocidadeMedia: Array.from(new Set(allData.trips.map(t => t.velocidadeMedia.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
          excessosVelocidade: Array.from(new Set(allData.trips.map(t => t.excesso.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
          enderecoPartida: Array.from(new Set(allData.trips.map(t => t.localSaida))).sort(),
          enderecoDestino: Array.from(new Set(allData.trips.map(t => t.localChegada))).sort(),
                    semanas: Array.from(new Set(allData.trips.map(t => `Semana ${getWeek(t.inicio)}`))).sort((a: string, b: string) => {
                      const numA = parseInt(a.replace(/\D/g, ''));
                      const numB = parseInt(b.replace(/\D/g, ''));
                      return numA - numB;
                    }),
          quinzenas: Array.from(new Set(allData.trips.map(t => t.inicio.getDate() <= 15 ? '1ª Quinzena' : '2ª Quinzena'))).sort(),
          mesesAnos: Array.from(new Set(allData.trips.map(t => format(t.inicio, 'MM/yyyy')))).sort(),
          rotaValida: ['OK', 'NOK'],
          rodouDomingo: ['OK', 'NOK']
        });
      }
      
      setLastUpdate(new Date());
    } catch (error) {
      console.error('Error loading fleet data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Removed auto-refresh every minute as per user request
    // Data will refresh on app open or manual refresh
  }, [filters]);

  const exportToPDF = async (title: string, data: any[]) => {
    try {
      const doc = new jsPDF('l', 'mm', 'a4');
      
      // Add Header
      doc.setFillColor(0, 138, 94); // Emerald 600
      doc.rect(0, 0, 297, 25, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.text('GeoFleet Intelligence', 14, 15);
      doc.setFontSize(10);
      doc.text(title, 14, 21);
      doc.text(`Gerado em: ${format(new Date(), 'dd/MM/yyyy HH:mm:ss')}`, 240, 15);

      // Add Report Logo if exists
      if (branding.reportLogo) {
        try {
          const logoData = await loadLogoForPDF(branding.reportLogo);
          if (logoData) {
            doc.addImage(logoData, 'PNG', 138, 5, 20, 15, undefined, 'FAST');
          }
        } catch (e) {
          console.warn('Could not add logo to PDF', e);
        }
      }
      
      if (!data || data.length === 0) {
        doc.setTextColor(30, 41, 59);
        doc.text("Nenhum dado disponível para exportação.", 14, 40);
        doc.save(`${title.toLowerCase().replace(/\s+/g, '_')}.pdf`);
        return;
      }

      // Prepare data for table
      const tableHeaders = Object.keys(data[0]);
      const tableData = data.map(item => 
        tableHeaders.map(header => {
          const val = item[header];
          if (val instanceof Date) return format(val, 'dd/MM/yyyy HH:mm:ss');
          if (typeof val === 'number') {
            if (header.toLowerCase().includes('km')) return val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' km';
            if (header.toLowerCase().includes('score') || header.toLowerCase().includes('risco')) return val.toFixed(0) + ' pts';
            return val.toLocaleString('pt-BR');
          }
          if (typeof val === 'boolean') return val ? 'SIM' : 'NÃO';
          return String(val || '-');
        })
      );

      autoTable(doc, {
        head: [tableHeaders.map(h => h.toUpperCase())],
        body: tableData,
        startY: 30,
        theme: 'grid',
        styles: { fontSize: 7, cellPadding: 2, font: 'helvetica' },
        headStyles: { fillColor: [0, 138, 94], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { top: 30, bottom: 20 },
        didDrawPage: (data: any) => {
          // Footer
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text(`GeoFleet Intelligence - Viação UNI - Página ${data.pageNumber}`, 14, 205);
        }
      });

      doc.save(`${title.toLowerCase().replace(/\s+/g, '_')}_${format(new Date(), 'yyyyMMdd')}.pdf`);
    } catch (err) {
      console.error('PDF Export Error:', err);
      alert('Erro ao gerar PDF. Verifique se os dados estão corretos.');
    }
  };

  const exportIntegratedReportPDF = async () => {
    setLoading(true);
    try {
      const doc = new jsPDF('l', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      
      // --- CAPA ---
      doc.setFillColor(15, 23, 42); // Slate 900
      doc.rect(0, 0, pageWidth, pageHeight, 'F');
      
      // Logo na Capa
      if (branding.reportLogo) {
        try {
          const logoData = await loadLogoForPDF(branding.reportLogo);
          if (logoData) {
            doc.addImage(logoData, 'PNG', (pageWidth / 2) - 25, 40, 50, 40, undefined, 'FAST');
          }
        } catch (e) {}
      }

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(32);
      doc.setFont('helvetica', 'bold');
      doc.text(branding.name.toUpperCase(), pageWidth / 2, 100, { align: 'center' });
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text(branding.subtitle, pageWidth / 2, 110, { align: 'center' });
      
      doc.setDrawColor(0, 138, 94); // Emerald 600
      doc.setLineWidth(1);
      doc.line((pageWidth / 2) - 40, 120, (pageWidth / 2) + 40, 120);
      
      doc.setFontSize(24);
      doc.text('RELATÓRIO INTEGRADO DE OPERAÇÃO', pageWidth / 2, 140, { align: 'center' });
      
      doc.setFontSize(12);
      doc.text(`CLIENTE: ${branding.company}`, pageWidth / 2, 155, { align: 'center' });
      doc.text(`DATA DE EMISSÃO: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth / 2, 165, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setTextColor(148, 163, 184);
      doc.text('Documento confidencial para fins de auditoria e gestão de frota.', pageWidth / 2, 200, { align: 'center' });

      // --- PÁGINA 1: INFORMAÇÕES GERAIS ---
      doc.addPage();
      
      // Header Padrão
      doc.setFillColor(0, 138, 94);
      doc.rect(0, 0, pageWidth, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('1. INFORMAÇÕES GERAIS DA FROTA', 14, 13);
      
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Resumo Executivo de Desempenho', 14, 30);

      const generalStats = [
        ['Indicador', 'Valor Consolidado'],
        ['Quilometragem Total', `${(data.stats?.totalKm || 0).toLocaleString('pt-BR')} km`],
        ['Veículos em Operação', (data.stats?.veiculosAtivos || 0).toString()],
        ['Total de Viagens Realizadas', (data.trips || []).length.toString()],
        ['Eventos de Velocidade Detectados', (data.stats?.totalEventosVelocidade || 0).toString()],
        ['Eficiência Operacional Média', `${((data.stats?.eficienciaMedia || 0) * 100).toFixed(1)}%`],
        ['Anomalias de Domingo', (data.anomalies || []).filter(a => a.tipo === 'SUNDAY_USE').length.toString()],
        ['Score Médio de Segurança', `${(data.stats?.scoreSegurancaMedia || 0).toFixed(0)} pts`]
      ];

      autoTable(doc, {
        body: generalStats,
        startY: 35,
        theme: 'striped',
        styles: { fontSize: 10, cellPadding: 5 },
        headStyles: { fillColor: [0, 138, 94] },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 80 } }
      });

      // --- PÁGINA 2: RELATÓRIO DE ROTAS ---
      doc.addPage();
      doc.setFillColor(0, 138, 94);
      doc.rect(0, 0, pageWidth, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text('2. DETALHAMENTO DE ROTAS E TELEMETRIA', 14, 13);

      const routesData = data.trips.map(t => [
        format(t.inicio, 'dd/MM/yy HH:mm'),
        t.veiculo,
        t.localSaida.substring(0, 30) + '...',
        t.localChegada.substring(0, 30) + '...',
        `${t.distanciaKm.toFixed(1)} km`,
        `${t.velocidadeMaxima} km/h`,
        t.excesso > 0 ? 'SIM' : 'NÃO',
        t.rotaValida ? 'OK' : 'NOK'
      ]);

      autoTable(doc, {
        head: [['DATA/HORA', 'PLACA', 'ORIGEM', 'DESTINO', 'KM', 'V.MÁX', 'EXC.', 'STATUS']],
        body: routesData,
        startY: 30,
        theme: 'grid',
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [0, 138, 94], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { top: 30 }
      });

      // --- PÁGINA 3: ANOMALIAS E RISCOS ---
      if (data.anomalies.length > 0) {
        doc.addPage();
        doc.setFillColor(225, 29, 72); // Rose 600
        doc.rect(0, 0, pageWidth, 20, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.text('3. AUDITORIA DE ANOMALIAS E SEGURANÇA', 14, 13);

        const anomaliesData = data.anomalies.map(a => [
          format(a.dataHora, 'dd/MM/yy HH:mm'),
          a.veiculo,
          a.tipo,
          a.descricao,
          `${a.score.toFixed(0)}%`
        ]);

        autoTable(doc, {
          head: [['DATA/HORA', 'VEÍCULO', 'TIPO', 'DESCRIÇÃO', 'NÍVEL RISCO']],
          body: anomaliesData,
          startY: 30,
          theme: 'grid',
          styles: { fontSize: 8 },
          headStyles: { fillColor: [225, 29, 72] }
        });
      }

      // Rodapé em todas as páginas (exceto capa)
      const totalPages = (doc as any).internal.getNumberOfPages();
      for (let i = 2; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(`GeoFleet Intelligence - Viação UNI - Relatório Integrado - Página ${i} de ${totalPages}`, 14, pageHeight - 10);
      }

      doc.save(`Relatorio_Integrado_${branding.company.replace(/\s+/g, '_')}_${format(new Date(), 'yyyyMMdd')}.pdf`);
    } catch (err) {
      console.error('Integrated PDF Error:', err);
      alert('Erro ao gerar relatório integrado.');
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = (title: string, data: any[]) => {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Relatório");
    XLSX.writeFile(workbook, `${title.toLowerCase().replace(/\s+/g, '_')}.xlsx`);
  };

  const exportFullDashboardPDF = async () => {
    setLoading(true);
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 25, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('GeoFleet Intelligence - Relatório Executivo', 14, 13);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(`Gerado em: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, pageWidth - 50, 13);
      doc.text('Viação UNI - Gestão de Frota', 14, 19);

      // Add Report Logo if exists
      if (branding.reportLogo) {
        try {
          const logoData = await loadLogoForPDF(branding.reportLogo);
          if (logoData) {
            doc.addImage(logoData, 'PNG', (pageWidth / 2) - 10, 5, 20, 15, undefined, 'FAST');
          }
        } catch (e) {
          console.warn('Could not add logo to PDF', e);
        }
      }

      // Summary Stats
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Resumo Geral da Frota', 14, 35);
      
      const statsData = [
        ['KM Total Rodado', `${data.stats.totalKm.toLocaleString('pt-BR')} km`],
        ['Eventos de Velocidade', data.stats.totalEventosVelocidade.toString()],
        ['Uso em Domingo (Anomalias)', data.anomalies.filter(a => a.tipo === 'SUNDAY_USE').length.toString()],
        ['Eficiência Média', `${(data.stats.eficienciaMedia * 100).toFixed(1)}%`],
        ['Veículos Ativos', data.stats.veiculosAtivos.toString()]
      ];

      autoTable(doc, {
        body: statsData,
        startY: 40,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 2 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } }
      });

      // Top 5 Vehicles by Risk
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Top 5 Veículos com Maior Risco', 14, (doc as any).lastAutoTable.finalY + 15);

      const riskData = [...data.vehicles]
        .sort((a, b) => b.scoreAnomalia - a.scoreAnomalia)
        .slice(0, 5)
        .map(v => [
          v.veiculo,
          `${v.kmTotal.toLocaleString('pt-BR')} km`,
          v.eventosVelocidade.toString(),
          `${v.scoreAnomalia.toFixed(0)} pts`,
          v.sundayCount > 0 ? 'SIM' : 'NÃO'
        ]);

      autoTable(doc, {
        head: [['VEÍCULO', 'KM TOTAL', 'EVENTOS VEL.', 'SCORE RISCO', 'RODOU DOMINGO']],
        body: riskData,
        startY: (doc as any).lastAutoTable.finalY + 20,
        theme: 'grid',
        headStyles: { fillColor: [225, 29, 72] }, // Rose 600
        styles: { fontSize: 9 }
      });

      // Recent Anomalies
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Anomalias Recentes Detectadas', 14, (doc as any).lastAutoTable.finalY + 15);

      const anomaliesData = [...data.anomalies]
        .sort((a, b) => b.dataHora.getTime() - a.dataHora.getTime())
        .slice(0, 10)
        .map(a => [
          format(a.dataHora, 'dd/MM/yyyy HH:mm'),
          a.veiculo,
          a.tipo,
          a.descricao,
          `${a.score.toFixed(0)}%`
        ]);

      autoTable(doc, {
        head: [['DATA/HORA', 'VEÍCULO', 'TIPO', 'DESCRIÇÃO', 'RISCO']],
        body: anomaliesData,
        startY: (doc as any).lastAutoTable.finalY + 20,
        theme: 'grid',
        headStyles: { fillColor: [245, 158, 11] }, // Amber 500
        styles: { fontSize: 8 }
      });

      // Footer on each page logic could be added here if needed, but for a 1-2 page report this is fine.
      
      doc.save(`relatorio_executivo_geofleet_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
    } catch (err) {
      console.error('Error generating structured PDF:', err);
      alert('Erro ao gerar relatório PDF. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const BrandingIcon = ({ size = 24 }: { size?: number }) => {
    if (branding.customIcon) {
      return <img src={branding.customIcon} alt="Icon" style={{ width: size, height: size }} className="object-contain rounded-lg" />;
    }
    const icons: Record<string, any> = {
      LayoutDashboard, MapIcon, TrendingUp, Settings, Search, RefreshCw, Bell, User, ArrowRight, Info, Calculator, ShieldCheck, Fuel, DollarSign, Gauge, AlertTriangle, Calendar, Power, Zap, FileText, Download, TrendingDown, ShieldAlert, Clock
    };
    const IconComp = icons[branding.icon] || TrendingUp;
    return <IconComp size={size} />;
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="flex flex-col items-center gap-8">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-emerald-500/20 rounded-full" />
            <div className="absolute top-0 left-0 w-20 h-20 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">GeoFleet Intelligence</h2>
            <p className="text-slate-400 font-medium animate-pulse">Iniciando sistema...</p>
          </div>
        </div>
      </div>
    );
  }

  // Removed the blocking login screen to allow direct access to Dashboard
  // if (!user) { ... }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="flex flex-col items-center gap-8">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-emerald-500/20 rounded-full" />
            <div className="absolute top-0 left-0 w-20 h-20 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">GeoFleet Intelligence</h2>
            <p className="text-slate-400 font-medium animate-pulse">Sincronizando dados da frota...</p>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm mt-4"
          >
            <RefreshCw size={14} />
            Recarregar Página
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex font-sans text-slate-600" style={branding.bgImage ? { backgroundImage: `url(${branding.bgImage})`, backgroundSize: 'cover', backgroundAttachment: 'fixed' } : {}}>
      {/* Sidebar */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col sticky top-0 h-screen z-50">
        <div className="p-10">
          <div className="flex items-center gap-4 mb-12">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg" style={{ backgroundColor: branding.primaryColor, boxShadow: `0 10px 15px -3px ${branding.primaryColor}33` }}>
              <BrandingIcon size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-800 tracking-tight leading-tight">{branding.name}</h1>
              <p className="text-[10px] font-bold uppercase tracking-widest leading-none" style={{ color: branding.primaryColor }}>{branding.subtitle}</p>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">{branding.company}</p>
            </div>
          </div>

          <nav className="space-y-3">
            {[
              { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
              { id: 'map', icon: MapIcon, label: 'Mapa Rota - Telem.' },
              { id: 'reports', icon: TrendingUp, label: 'Relatórios & BI' },
              { id: 'auditoria', icon: AlertTriangle, label: 'Auditoria de Dados' },
              { id: 'settings', icon: Settings, label: 'Configurações' },
            ].map((item) => (
              <div
                key={item.id}
                onClick={() => setActiveTab(item.id as Tab)}
                className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all duration-300 group ${
                  activeTab === item.id 
                    ? 'bg-emerald-50 text-emerald-600 shadow-sm' 
                    : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                }`}
              >
                <item.icon size={20} className={activeTab === item.id ? 'text-emerald-500' : 'group-hover:text-slate-600'} />
                <span className="text-sm font-bold">{item.label}</span>
                {activeTab === item.id && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-10">
          <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100">
            {user ? (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 overflow-hidden">
                    {userProfile?.photoURL ? (
                      <img src={userProfile.photoURL} alt={userProfile.displayName || ''} className="w-full h-full object-cover" />
                    ) : (
                      <User size={20} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{userProfile?.displayName || 'Gestor de Frota'}</p>
                    <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">
                      {userProfile?.role === 'admin' ? 'Nível Admin' : 'Nível Usuário'}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={logout}
                  className="w-full py-3 bg-white border border-slate-200 rounded-2xl text-[10px] font-bold text-slate-600 uppercase tracking-widest hover:bg-rose-50 hover:text-rose-600 hover:border-rose-100 transition-colors"
                >
                  Sair do Sistema
                </button>
              </>
            ) : (
              <div className="space-y-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Modo Visualização</p>
                <button 
                  onClick={login}
                  className="w-full py-3 bg-slate-900 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
                >
                  <User size={14} />
                  Entrar com Google
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-24 bg-white/80 backdrop-blur-md border-b border-slate-200 px-12 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-8 flex-1">
            <div className="relative w-96 group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" size={18} />
              <input 
                type="text" 
                placeholder="Buscar veículo, placa ou motorista..." 
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3 pl-14 pr-6 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:bg-white transition-all"
              />
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div className="flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full ${loading ? 'bg-amber-500 animate-pulse' : data.error ? 'bg-rose-500' : 'bg-emerald-500'}`} />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none">
                  {loading ? 'Sincronizando...' : `Atualizado: ${format(lastUpdate, 'dd/MM/yyyy HH:mm:ss')}`}
                </span>
                {data.error && !loading && (
                  <span className="text-[9px] font-bold text-rose-500 uppercase tracking-widest mt-1">
                    {data.error}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {isSaving && (
              <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-[10px] font-bold uppercase tracking-widest animate-pulse">
                <RefreshCw size={12} className="animate-spin" />
                Salvando...
              </div>
            )}
            <button 
              onClick={exportFullDashboardPDF}
              className="flex items-center gap-3 bg-white border border-slate-200 text-slate-600 px-6 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm"
            >
              <Download size={16} />
              Exportar PDF
            </button>
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className={`p-3 rounded-2xl transition-all relative ${showNotifications ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-slate-50 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50'}`}
              >
                <Bell size={20} />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
                )}
              </button>
              
              {showNotifications && (
                <div className="absolute right-0 mt-4 w-96 bg-white border border-slate-200 rounded-3xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200">
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h4 className="font-bold text-slate-800">Notificações</h4>
                    <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest bg-emerald-50 px-2 py-1 rounded-lg">
                      {notifications.filter(n => !n.read).length} Novas
                    </span>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-50">
                    {notifications.map(n => (
                      <div key={n.id} className={`p-6 hover:bg-slate-50 transition-colors cursor-pointer ${!n.read ? 'bg-emerald-50/20' : ''}`}>
                        <div className="flex gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            n.type === 'speed' ? 'bg-rose-50 text-rose-500' : 
                            n.type === 'sunday' ? 'bg-amber-50 text-amber-500' : 'bg-blue-50 text-blue-500'
                          }`}>
                            {n.type === 'speed' ? <Zap size={18} /> : n.type === 'sunday' ? <Calendar size={18} /> : <RefreshCw size={18} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-800 mb-1">{n.title}</p>
                            <p className="text-[11px] text-slate-500 leading-relaxed mb-2">{n.desc}</p>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{n.time}</span>
                          </div>
                          {!n.read && <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1" />}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button 
                    onClick={markAllNotificationsAsRead}
                    className="w-full py-4 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:bg-slate-100 hover:text-slate-600 transition-all border-t border-slate-100"
                  >
                    Marcar todas como lidas
                  </button>
                </div>
              )}
            </div>
            <button 
              onClick={loadData}
              className="flex items-center gap-3 bg-slate-900 text-white px-6 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Atualizar
            </button>
            {deferredPrompt && (
              <button 
                onClick={installApp}
                className="flex items-center gap-3 bg-emerald-600 text-white px-6 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/10"
              >
                <Download size={16} />
                Instalar App
              </button>
            )}
          </div>
        </header>

        {/* Content Area */}
        <div className="p-12 space-y-12">
          <div className="space-y-12">
            {activeTab === 'dashboard' && (
              <div 
                key="dashboard"
                className="space-y-12"
              >
                <FilterBar 
                  filters={filters} 
                  setFilters={handleFilterChange} 
                  options={allOptions || {
                    placas: Array.from(new Set((data?.trips || []).map(t => t.veiculo))).sort(),
                    inicioRota: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'HH:mm')))).sort(),
                    rotaFinal: Array.from(new Set((data?.trips || []).map(t => format(t.fim, 'HH:mm')))).sort(),
                    distanciaKm: Array.from(new Set((data?.trips || []).map(t => t.distanciaKm.toString()))).sort((a: string, b: string) => parseFloat(a) - parseFloat(b)),
                    tempoDeslocamento: Array.from(new Set((data?.trips || []).map(t => Math.floor(t.duracaoMinutos).toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    duracaoParada: Array.from(new Set((data?.trips || []).map(t => t.tempoParadoMinutos.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMaxima: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMaxima.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMedia: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMedia.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    excessosVelocidade: Array.from(new Set((data?.trips || []).map(t => t.excesso.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    enderecoPartida: Array.from(new Set((data?.trips || []).map(t => t.localSaida))).sort(),
                    enderecoDestino: Array.from(new Set((data?.trips || []).map(t => t.localChegada))).sort(),
                    semanas: Array.from(new Set((data?.trips || []).map(t => `Semana ${getWeek(t.inicio)}`))).sort((a: string, b: string) => {
                      const numA = parseInt(a.replace(/\D/g, ''));
                      const numB = parseInt(b.replace(/\D/g, ''));
                      return numA - numB;
                    }),
                    quinzenas: Array.from(new Set((data?.trips || []).map(t => t.inicio.getDate() <= 15 ? '1ª Quinzena' : '2ª Quinzena'))).sort(),
                    mesesAnos: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'MM/yyyy')))).sort(),
                    rotaValida: ['OK', 'NOK'],
                    rodouDomingo: ['OK', 'NOK']
                  }}
                />
                {/* KPI Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                  <StatsCard 
                    title="KM Total Rodado" 
                    value={(data.stats?.totalKm || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} 
                    unit="km"
                    icon={<TrendingUp size={24} />}
                    label="Desempenho Geral"
                  />
                  <StatsCard 
                    title="Eventos de Velocidade" 
                    value={(data.stats?.totalEventosVelocidade || 0).toLocaleString('pt-BR')} 
                    icon={<AlertTriangle size={24} />}
                    label="Segurança Viária"
                    labelColor="text-rose-500"
                    animate
                    onClick={() => setActiveTab('reports')}
                  />
                  <StatsCard 
                    title="Uso em Domingo" 
                    value={(data.anomalies?.filter(a => a.tipo === 'SUNDAY_USE').length || 0).toLocaleString('pt-BR')} 
                    icon={<Calendar size={24} />}
                    label="Inconformidade"
                    labelColor="text-amber-500"
                    animate
                    onClick={() => setActiveTab('reports')}
                  />
                  <StatsCard 
                    title="Eficiência Média" 
                    value={((data.stats?.eficienciaMedia || 0) * 100).toFixed(1)} 
                    unit="%"
                    icon={<Zap size={24} />}
                    label="Score da Frota"
                    labelColor="text-emerald-500"
                  />
                  <StatsCard 
                    title="Disponibilidade" 
                    value={data.stats.veiculosAtivos.toString()} 
                    unit="Veículos"
                    icon={<AnimatedBus color={branding.primaryColor} />}
                    label="Veículos Ativos"
                    labelColor="text-blue-500"
                  />
                  
                  {/* New Donut KPIs */}
                  <DonutKPI 
                    title="Excesso Velocidade - OK/NOK"
                    value={(1 - (data.trips.filter(t => t.excesso > 0).length / (data.trips.length || 1))) * 100}
                    color="#f43f5e"
                    icon={<Zap size={20} />}
                    onClick={() => setActiveTab('reports')}
                  />
                  <DonutKPI 
                    title="Rota Válida - OK/NOK"
                    value={(data.trips.filter(t => t.rotaValida).length / (data.trips.length || 1)) * 100}
                    color="#10b981"
                    icon={<ShieldCheck size={20} />}
                    onClick={() => setActiveTab('reports')}
                  />
                  <DonutKPI 
                    title="Rodou Domingo - OK/NOK"
                    value={(1 - (data.trips.filter(t => t.rodouDomingo).length / (data.trips.length || 1))) * 100}
                    color="#f59e0b"
                    icon={<Calendar size={20} />}
                    onClick={() => setActiveTab('reports')}
                  />
                </div>

                <div id="dashboard-content" className="space-y-12">
                  {/* Rankings Section */}
                  <Rankings 
                    vehicles={data.vehicles || []} 
                    trips={data.trips || []}
                    selectedVehicle={filters.placas[0]}
                    onSelectVehicle={(v) => handleFilterChange({ ...filters, placas: v ? [v] : [] })}
                  />

                  {/* AI Insights */}
                  <GeminiInsights stats={data.stats} vehicles={data.vehicles || []} anomalies={data.anomalies || []} />

                  {/* Main Dashboard Grid */}
                  <div className="space-y-12">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                      <div className="lg:col-span-2">
                        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm h-full flex flex-col">
                          <div className="flex items-center justify-between mb-8">
                            <div>
                              <h4 className="text-slate-800 font-bold text-lg">KM Rodado por Dia da Semana</h4>
                              <p className="text-xs text-slate-400 font-medium uppercase tracking-widest mt-1">Desempenho temporal da frota</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded-full bg-indigo-500" />
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Quilometragem</span>
                            </div>
                          </div>
                          <div className="flex-1 min-h-[300px]">
                            {(() => {
                              const kmByDay = (data?.trips || []).reduce((acc, trip) => {
                                const day = trip.inicio.getDay(); // 0-6 (Sun-Sat)
                                acc[day] = (acc[day] || 0) + trip.distanciaKm;
                                return acc;
                              }, {} as Record<number, number>);

                              const chartData = [
                                { dia: 'Segunda', km: kmByDay[1] || 0 },
                                { dia: 'Terça', km: kmByDay[2] || 0 },
                                { dia: 'Quarta', km: kmByDay[3] || 0 },
                                { dia: 'Quinta', km: kmByDay[4] || 0 },
                                { dia: 'Sexta', km: kmByDay[5] || 0 },
                                { dia: 'Sábado', km: kmByDay[6] || 0 },
                                { dia: 'Domingo', km: kmByDay[0] || 0 },
                              ];

                              return (
                                <Charts 
                                  data={chartData} 
                                  type="area" 
                                  dataKey="km" 
                                  categoryKey="dia"
                                  color="url(#colorKm)"
                                />
                              );
                            })()}
                            <svg width={0} height={0}>
                              <defs>
                                <linearGradient id="colorKm" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-12">
                        <div className="bg-white border border-slate-200 p-8 rounded-[2.5rem] shadow-sm h-full flex flex-col">
                          <h4 className="text-slate-800 font-bold text-lg mb-2">Resumo de Eficiência</h4>
                          <p className="text-xs text-slate-400 font-medium uppercase tracking-widest mb-8">Indicadores de conformidade</p>
                          <div className="space-y-8 flex-1 flex flex-col justify-center">
                            {[
                              { op: 'Rotas Válidas', val: (data.trips.filter(t => t.rotaValida).length / (data.trips.length || 1)) * 100, color: 'bg-emerald-500', icon: <ShieldCheck size={14} /> },
                              { op: 'Conformidade Velocidade', val: (1 - data.speedingEvents.length / (data.trips.length || 1)) * 100, color: 'bg-indigo-500', icon: <Zap size={14} /> },
                              { op: 'Uso Autorizado', val: (1 - data.anomalies.filter(a => a.tipo === 'SUNDAY_USE').length / (data.trips.length || 1)) * 100, color: 'bg-purple-500', icon: <Calendar size={14} /> },
                            ].map((item) => (
                              <div key={item.op} className="space-y-3">
                                <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-lg ${item.color.replace('bg-', 'bg-')}/10 ${item.color.replace('bg-', 'text-')}`}>
                                      {item.icon}
                                    </div>
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{item.op}</span>
                                  </div>
                                  <span className="text-sm font-black text-slate-800">{item.val.toFixed(1)}%</span>
                                </div>
                                <div className="h-2 bg-slate-50 rounded-full overflow-hidden">
                                  <div 
                                    className={`h-full rounded-full ${item.color} shadow-sm transition-all duration-1000`} 
                                    style={{ width: `${item.val}%` }} 
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <AnomaliesTable 
                      anomalies={data.anomalies || []} 
                      onExportPDF={exportToPDF}
                      onExportExcel={exportToExcel}
                      onSelect={(v) => handleFilterChange({ ...filters, placas: [v] })}
                    />
                  </div>
                  
                  <div className="w-full">
                    <TripSummary 
                      trips={data.trips || []} 
                      vehicles={data.vehicles || []}
                      onExportPDF={exportToPDF}
                      onExportExcel={exportToExcel}
                      onSelect={(v) => handleFilterChange({ ...filters, placas: [v] })}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'map' && (
              <div 
                key="map"
                className="h-[calc(100vh-16rem)] min-h-[700px] flex flex-col gap-6"
              >
                <FilterBar 
                  filters={filters} 
                  setFilters={handleFilterChange} 
                  options={allOptions || {
                    placas: Array.from(new Set((data?.trips || []).map(t => t.veiculo))).sort(),
                    inicioRota: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'HH:mm')))).sort(),
                    rotaFinal: Array.from(new Set((data?.trips || []).map(t => format(t.fim, 'HH:mm')))).sort(),
                    distanciaKm: Array.from(new Set((data?.trips || []).map(t => t.distanciaKm.toString()))).sort((a: string, b: string) => parseFloat(a) - parseFloat(b)),
                    tempoDeslocamento: Array.from(new Set((data?.trips || []).map(t => Math.floor(t.duracaoMinutos).toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    duracaoParada: Array.from(new Set((data?.trips || []).map(t => t.tempoParadoMinutos.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMaxima: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMaxima.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMedia: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMedia.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    excessosVelocidade: Array.from(new Set((data?.trips || []).map(t => t.excesso.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    enderecoPartida: Array.from(new Set((data?.trips || []).map(t => t.localSaida))).sort(),
                    enderecoDestino: Array.from(new Set((data?.trips || []).map(t => t.localChegada))).sort(),
                    semanas: Array.from(new Set((data?.trips || []).map(t => `Semana ${getWeek(t.inicio)}`))).sort((a: string, b: string) => {
                      const numA = parseInt(a.replace(/\D/g, ''));
                      const numB = parseInt(b.replace(/\D/g, ''));
                      return numA - numB;
                    }),
                    quinzenas: Array.from(new Set((data?.trips || []).map(t => t.inicio.getDate() <= 15 ? '1ª Quinzena' : '2ª Quinzena'))).sort(),
                    mesesAnos: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'MM/yyyy')))).sort(),
                    rotaValida: ['OK', 'NOK'],
                    rodouDomingo: ['OK', 'NOK']
                  }}
                />
                
                <div className={`flex-1 flex gap-6 min-h-0 ${isMapMaximized ? 'fixed inset-0 z-[100] p-6 bg-slate-50/95 backdrop-blur-xl' : ''}`}>
                  <div className="flex-1 relative">
                    <Map 
                      points={data.rawPoints || []} 
                      trips={data.trips || []} 
                      speedingEvents={data.speedingEvents || []} 
                      selectedVehicle={filters.placas.length === 0 ? undefined : filters.placas[0]} 
                      onSelectVehicle={(v) => handleFilterChange({ ...filters, placas: [v] })}
                      isMaximized={isMapMaximized}
                      onToggleMaximize={() => setIsMapMaximized(!isMapMaximized)}
                    />
                  </div>
                  
                  {!isMapMaximized && (
                    <div className="w-96 bg-white/80 backdrop-blur-xl rounded-[2.5rem] border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
                    <div className="p-8 border-b border-slate-100 bg-slate-50/50">
                      <h4 className="text-slate-800 font-black text-xl flex items-center gap-3">
                        <div className="w-2.5 h-8 bg-emerald-500 rounded-full shadow-lg shadow-emerald-500/20"></div>
                        Análise da Rota
                      </h4>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2">Métricas detalhadas do percurso</p>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
                      {(() => {
                      const vehicle = filters.placas[0];
                      const vehicleTrips = data.trips.filter(t => t.veiculo === vehicle);
                      const lastTrip = vehicleTrips[vehicleTrips.length - 1];
                      
                      if (!vehicle) return (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6">
                          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-6">
                            <MapIcon size={40} />
                          </div>
                          <p className="text-slate-800 font-bold text-sm mb-2">Nenhum veículo selecionado</p>
                          <p className="text-slate-400 text-xs leading-relaxed">Selecione um veículo no mapa ou nos filtros para ver a análise detalhada da rota.</p>
                        </div>
                      );
                      
                      if (!lastTrip) return (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6">
                          <AlertTriangle className="text-amber-400 mb-4" size={32} />
                          <p className="text-slate-400 text-xs italic">Nenhuma rota encontrada para este veículo.</p>
                        </div>
                      );
                      
                      return (
                        <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                          <div className="bg-slate-900 p-6 rounded-3xl shadow-xl shadow-slate-900/10">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Identificação</p>
                            <p className="text-2xl font-black text-white">{vehicle}</p>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            {[
                              { label: 'Distância', val: `${lastTrip.distanciaKm.toFixed(2)} km`, icon: <ArrowRight size={16} />, color: 'bg-emerald-50 text-emerald-600' },
                              { label: 'Duração', val: `${Math.floor(lastTrip.duracaoMinutos)} min`, icon: <Clock size={16} />, color: 'bg-blue-50 text-blue-600' },
                              { label: 'Vel. Média', val: `${lastTrip.velocidadeMedia} km/h`, icon: <Gauge size={16} />, color: 'bg-amber-50 text-amber-600' },
                              { label: 'Excessos', val: `${lastTrip.excesso}`, icon: <AlertTriangle size={16} />, color: 'bg-rose-50 text-rose-600' },
                            ].map((stat, i) => (
                              <div key={i} className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm hover:shadow-md transition-all">
                                <div className={`w-8 h-8 rounded-xl ${stat.color} flex items-center justify-center mb-3`}>
                                  {stat.icon}
                                </div>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                                <p className="text-sm font-black text-slate-800">{stat.val}</p>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-6">
                            <div className="relative pl-8 border-l-2 border-dashed border-slate-200 py-2">
                              <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-emerald-500 border-4 border-white shadow-sm" />
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Origem</p>
                              <p className="text-xs font-bold text-slate-700 leading-relaxed">{lastTrip.localSaida}</p>
                              <p className="text-[10px] text-slate-400 mt-1">{format(lastTrip.inicio, 'HH:mm:ss')}</p>
                            </div>
                            
                            <div className="relative pl-8 border-l-2 border-dashed border-slate-200 py-2">
                              <div className="absolute -left-[9px] bottom-0 w-4 h-4 rounded-full bg-rose-500 border-4 border-white shadow-sm" />
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Destino</p>
                              <p className="text-xs font-bold text-slate-700 leading-relaxed">{lastTrip.localChegada}</p>
                              <p className="text-[10px] text-slate-400 mt-1">{format(lastTrip.fim, 'HH:mm:ss')}</p>
                            </div>
                          </div>

                          <div className="bg-emerald-50/50 p-6 rounded-3xl border border-emerald-100">
                            <div className="flex items-center justify-between mb-4">
                              <h5 className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Status da Rota</h5>
                              <ShieldCheck className="text-emerald-500" size={16} />
                            </div>
                            <div className="flex items-center gap-3">
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${lastTrip.rotaValida ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
                                {lastTrip.rotaValida ? 'Válida' : 'Inválida'}
                              </span>
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${lastTrip.rodouDomingo ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'}`}>
                                {lastTrip.rodouDomingo ? 'Domingo' : 'Dia Útil'}
                              </span>
                            </div>
                          </div>
                          
                          <button 
                            onClick={() => exportToPDF(`Analise_Rota_${vehicle}`, [lastTrip])}
                            className="w-full py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                          >
                            <Download size={14} />
                            Exportar Detalhes
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

            {activeTab === 'reports' && (
              <div 
                key="reports"
                className="space-y-12"
              >
                <FilterBar 
                  filters={filters} 
                  setFilters={handleFilterChange} 
                  options={allOptions || {
                    placas: Array.from(new Set((data?.trips || []).map(t => t.veiculo))).sort(),
                    inicioRota: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'HH:mm')))).sort(),
                    rotaFinal: Array.from(new Set((data?.trips || []).map(t => format(t.fim, 'HH:mm')))).sort(),
                    distanciaKm: Array.from(new Set((data?.trips || []).map(t => t.distanciaKm.toString()))).sort((a: string, b: string) => parseFloat(a) - parseFloat(b)),
                    tempoDeslocamento: Array.from(new Set((data?.trips || []).map(t => Math.floor(t.duracaoMinutos).toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    duracaoParada: Array.from(new Set((data?.trips || []).map(t => t.tempoParadoMinutos.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMaxima: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMaxima.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMedia: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMedia.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    excessosVelocidade: Array.from(new Set((data?.trips || []).map(t => t.excesso.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    enderecoPartida: Array.from(new Set((data?.trips || []).map(t => t.localSaida))).sort(),
                    enderecoDestino: Array.from(new Set((data?.trips || []).map(t => t.localChegada))).sort(),
                    semanas: Array.from(new Set((data?.trips || []).map(t => `Semana ${getWeek(t.inicio)}`))).sort((a: string, b: string) => {
                      const numA = parseInt(a.replace(/\D/g, ''));
                      const numB = parseInt(b.replace(/\D/g, ''));
                      return numA - numB;
                    }),
                    quinzenas: Array.from(new Set((data?.trips || []).map(t => t.inicio.getDate() <= 15 ? '1ª Quinzena' : '2ª Quinzena'))).sort(),
                    mesesAnos: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'MM/yyyy')))).sort(),
                    rotaValida: ['OK', 'NOK'],
                    rodouDomingo: ['OK', 'NOK']
                  }}
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {[
                    { id: 'trips', title: 'Relatório Integrado', icon: MapIcon, desc: 'Informações Gerais + Detalhamento de Rotas', color: 'text-blue-500', bg: 'bg-blue-50', data: data.trips, type: 'integrated' },
                    { id: 'security', title: 'Auditoria de Segurança', icon: ShieldCheck, desc: 'Análise de excessos e comportamento', color: 'text-rose-500', bg: 'bg-rose-50', data: data.vehicles.map(v => ({ Veículo: v.veiculo, 'Eventos Velocidade': v.eventosVelocidade, 'Score Risco': v.scoreAnomalia })), type: 'standard' },
                    { id: 'efficiency', title: 'Eficiência Operacional', icon: Calculator, desc: 'KM rodado e produtividade por placa', color: 'text-emerald-500', bg: 'bg-emerald-50', data: data.vehicles.map(v => ({ Veículo: v.veiculo, 'KM Total': v.kmTotal, 'Viagens': v.viagens })), type: 'standard' },
                  ].map((report) => (
                    <div key={report.id} className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:border-emerald-500/20 transition-all text-left group">
                      <div className={`p-4 rounded-2xl ${report.bg} ${report.color} w-fit mb-6 group-hover:scale-110 transition-transform`}>
                        <report.icon size={24} />
                      </div>
                      <h4 className="text-slate-800 font-bold text-lg mb-2">{report.title}</h4>
                      <p className="text-slate-400 text-sm font-medium mb-6">{report.desc}</p>
                      <div className="flex items-center gap-4">
                        <button 
                          onClick={() => report.type === 'integrated' ? exportIntegratedReportPDF() : exportToPDF(report.title, report.data)}
                          className="flex items-center gap-2 text-emerald-500 text-[10px] font-bold uppercase tracking-widest hover:text-emerald-600 transition-colors"
                        >
                          PDF <ArrowRight size={14} />
                        </button>
                        <button 
                          onClick={() => exportToExcel(report.title, report.data)}
                          className="flex items-center gap-2 text-blue-500 text-[10px] font-bold uppercase tracking-widest hover:text-blue-600 transition-colors"
                        >
                          Excel <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-8">
                      <h4 className="text-slate-800 font-bold text-lg">Rotas ao Domingo por Veículo</h4>
                      <div className="flex items-center gap-2">
                        <button onClick={() => exportToPDF('Rotas_Domingo', data.trips.filter(t => t.inicio.getDay() === 0))} className="p-2 hover:bg-slate-50 rounded-xl transition-colors text-slate-400 hover:text-rose-500"><FileText size={18} /></button>
                        <button onClick={() => exportToExcel('Rotas_Domingo', data.trips.filter(t => t.inicio.getDay() === 0))} className="p-2 hover:bg-slate-50 rounded-xl transition-colors text-slate-400 hover:text-emerald-500"><Download size={18} /></button>
                      </div>
                    </div>
                    <div className="h-[300px]">
                      <Charts 
                        type="bar" 
                        data={[...(data.vehicles || [])]
                          .filter(v => v.sundayCount > 0)
                          .sort((a, b) => b.sundayCount - a.sundayCount)
                          .map(v => ({
                            name: v.veiculo,
                            value: v.sundayCount
                          }))}
                        color="#f59e0b"
                        onClick={(entry) => handleFilterChange({ ...filters, placas: [entry.name] })}
                      />
                    </div>
                  </div>

                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-8">
                      <h4 className="text-slate-800 font-bold text-lg">Rota Válida (OK vs NOK)</h4>
                      <div className="flex items-center gap-2">
                        <button onClick={() => exportToPDF('Rotas_Validas', data.trips)} className="p-2 hover:bg-slate-50 rounded-xl transition-colors text-slate-400 hover:text-rose-500"><FileText size={18} /></button>
                      </div>
                    </div>
                    <div className="h-[300px]">
                      <Charts 
                        type="pie" 
                        data={[
                          { name: 'OK', value: data.trips.filter(t => t.rotaValida).length, fill: '#10b981' },
                          { name: 'NOK', value: data.trips.filter(t => !t.rotaValida).length, fill: '#ef4444' }
                        ]}
                        onClick={(entry) => handleFilterChange({ ...filters, rotaValida: [entry.name] })}
                      />
                    </div>
                  </div>

                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-8">
                      <h4 className="text-slate-800 font-bold text-lg">Excesso de Velocidade por Veículo</h4>
                    </div>
                    <div className="h-[300px]">
                      <Charts 
                        type="bar" 
                        data={[...(data.vehicles || [])]
                          .sort((a, b) => b.eventosVelocidade - a.eventosVelocidade)
                          .map(v => ({
                            name: v.veiculo,
                            value: v.eventosVelocidade
                          }))}
                        color="#ef4444"
                        onClick={(entry) => handleFilterChange({ ...filters, placas: [entry.name] })}
                      />
                    </div>
                  </div>

                  <Charts 
                    title="Distribuição de KM por Mês/Ano" 
                    data={Array.from(new Set(data.trips.map(t => format(t.inicio, 'MM/yyyy'))))
                      .sort()
                      .map(mes => ({
                        name: mes,
                        value: data.trips.filter(t => format(t.inicio, 'MM/yyyy') === mes).reduce((acc, t) => acc + t.distanciaKm, 0)
                      }))} 
                    type="area" 
                    dataKey="value" 
                    categoryKey="name"
                    color="rgba(16, 185, 129, 0.6)"
                    onClick={(entry) => handleFilterChange({ ...filters, mesesAnos: [entry.name] })}
                  />
                  <Charts 
                    title="Ranking de Risco (Eventos de Velocidade)" 
                    data={[...(data.vehicles || [])]
                      .sort((a, b) => b.eventosVelocidade - a.eventosVelocidade)
                      .map(v => ({
                        veiculo: v.veiculo,
                        eventosVelocidade: v.eventosVelocidade
                      }))} 
                    type="bar" 
                    dataKey="eventosVelocidade" 
                    categoryKey="veiculo"
                    color="#f43f5e"
                    onClick={(entry) => handleFilterChange({ ...filters, placas: [entry.veiculo] })}
                  />
                  <Charts 
                    title="Produtividade (Média KM por Veículo)" 
                    data={[...(data.vehicles || [])]
                      .sort((a, b) => b.kmTotal - a.kmTotal)
                      .map(v => ({
                        name: v.veiculo,
                        value: v.kmTotal / (data.trips.filter(t => t.veiculo === v.veiculo).length || 1)
                      }))} 
                    type="bar" 
                    dataKey="value" 
                    categoryKey="name"
                    color="#3b82f6"
                    onClick={(entry) => handleFilterChange({ ...filters, placas: [entry.name] })}
                  />
                  <div className="lg:col-span-2">
                    {(() => {
                      const kmByDay = (data?.trips || []).reduce((acc, trip) => {
                        const day = trip.inicio.getDay(); // 0-6 (Sun-Sat)
                        acc[day] = (acc[day] || 0) + trip.distanciaKm;
                        return acc;
                      }, {} as Record<number, number>);

                      const chartData = [
                        { dia: 'Segunda', km: kmByDay[1] || 0 },
                        { dia: 'Terça', km: kmByDay[2] || 0 },
                        { dia: 'Quarta', km: kmByDay[3] || 0 },
                        { dia: 'Quinta', km: kmByDay[4] || 0 },
                        { dia: 'Sexta', km: kmByDay[5] || 0 },
                        { dia: 'Sábado', km: kmByDay[6] || 0 },
                        { dia: 'Domingo', km: kmByDay[0] || 0 },
                      ];

                      return (
                        <Charts 
                          title="KM Total por Dia da Semana" 
                          data={chartData} 
                          type="area" 
                          dataKey="km" 
                          categoryKey="dia"
                          color="url(#colorKmBluePurple)"
                        />
                      );
                    })()}
                    <svg width={0} height={0}>
                      <defs>
                        <linearGradient id="colorKmBluePurple" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity={1}/>
                          <stop offset="100%" stopColor="#8b5cf6" stopOpacity={1}/>
                        </linearGradient>
                      </defs>
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'auditoria' && (
              <div key="auditoria" className="space-y-12">
                <FilterBar 
                  filters={filters} 
                  setFilters={handleFilterChange} 
                  options={allOptions || {
                    placas: Array.from(new Set((data?.trips || []).map(t => t.veiculo))).sort(),
                    inicioRota: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'HH:mm')))).sort(),
                    rotaFinal: Array.from(new Set((data?.trips || []).map(t => format(t.fim, 'HH:mm')))).sort(),
                    distanciaKm: Array.from(new Set((data?.trips || []).map(t => t.distanciaKm.toString()))).sort((a: string, b: string) => parseFloat(a) - parseFloat(b)),
                    tempoDeslocamento: Array.from(new Set((data?.trips || []).map(t => Math.floor(t.duracaoMinutos).toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    duracaoParada: Array.from(new Set((data?.trips || []).map(t => t.tempoParadoMinutos.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMaxima: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMaxima.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    velocidadeMedia: Array.from(new Set((data?.trips || []).map(t => t.velocidadeMedia.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    excessosVelocidade: Array.from(new Set((data?.trips || []).map(t => t.excesso.toString()))).sort((a: string, b: string) => parseInt(a) - parseInt(b)),
                    enderecoPartida: Array.from(new Set((data?.trips || []).map(t => t.localSaida))).sort(),
                    enderecoDestino: Array.from(new Set((data?.trips || []).map(t => t.localChegada))).sort(),
                    semanas: Array.from(new Set((data?.trips || []).map(t => `Semana ${getWeek(t.inicio)}`))).sort((a: string, b: string) => {
                      const numA = parseInt(a.replace(/\D/g, ''));
                      const numB = parseInt(b.replace(/\D/g, ''));
                      return numA - numB;
                    }),
                    quinzenas: Array.from(new Set((data?.trips || []).map(t => t.inicio.getDate() <= 15 ? '1ª Quinzena' : '2ª Quinzena'))).sort(),
                    mesesAnos: Array.from(new Set((data?.trips || []).map(t => format(t.inicio, 'MM/yyyy')))).sort(),
                    rotaValida: ['OK', 'NOK'],
                    rodouDomingo: ['OK', 'NOK']
                  }}
                />
                <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-10">
                    <div className="flex items-center gap-6">
                      <div className="p-5 rounded-3xl bg-amber-50 text-amber-600">
                        <AlertTriangle size={32} />
                      </div>
                      <div>
                        <h2 className="text-3xl font-bold text-slate-800 tracking-tight">Auditoria de Sincronização</h2>
                        <p className="text-slate-400 font-medium">Cruzamento de dados entre Cadastro Geral e Telemetria de Rotas</p>
                      </div>
                    </div>
                    <div className="px-6 py-3 bg-slate-50 rounded-2xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total de Divergências:</span>
                      <span className="ml-3 text-lg font-black text-rose-500">{data.divergences.length}</span>
                    </div>
                  </div>

                  {/* Database Links Section (Protected) */}
                  <div className="mt-12 pt-12 border-t border-slate-100 space-y-8">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-blue-50 text-blue-600">
                          <RefreshCw size={24} />
                        </div>
                        <div>
                          <h3 className="text-xl font-bold text-slate-800">Caminhos das Bases de Dados</h3>
                          <p className="text-sm text-slate-400">Configure os links das planilhas de origem dos dados</p>
                        </div>
                      </div>
                      {!isUnlocked ? (
                        <div className="flex items-center gap-3">
                          <input 
                            type="password" 
                            placeholder="Senha de Segurança"
                            value={securityPassword}
                            onChange={(e) => setSecurityPassword(e.target.value)}
                            className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                          />
                          <button 
                            onClick={handleUnlock}
                            className="px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all"
                          >
                            Desbloquear
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                            Acesso Liberado
                          </span>
                          <button 
                            onClick={() => { setIsUnlocked(false); saveSettings(undefined, undefined, dbLinks); }}
                            className="px-6 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-700 transition-all"
                          >
                            Salvar e Bloquear
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {[
                        { id: 'general', label: 'Relatório de Informações Gerais', value: dbLinks.general },
                        { id: 'routes', label: 'Relatório de Rotas', value: dbLinks.routes },
                      ].map((link) => (
                        <div key={link.id} className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{link.label}</label>
                          <div className="relative">
                            <input 
                              type="text" 
                              value={link.value}
                              disabled={!isUnlocked}
                              onChange={(e) => setDbLinks({ ...dbLinks, [link.id]: e.target.value })}
                              className={`w-full px-4 py-3 rounded-2xl text-sm border transition-all ${
                                isUnlocked 
                                  ? 'bg-white border-blue-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500' 
                                  : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                              }`}
                            />
                            {!isUnlocked && (
                              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300">
                                <ShieldCheck size={16} />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {data.divergences.length === 0 ? (
                    <div className="py-20 text-center space-y-4">
                      <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto">
                        <ShieldCheck size={40} />
                      </div>
                      <h3 className="text-xl font-bold text-slate-800">Tudo em ordem!</h3>
                      <p className="text-slate-400 max-w-md mx-auto">Não foram encontradas divergências entre as bases de dados nas últimas sincronizações.</p>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-3xl border border-slate-100">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-bottom border-slate-100">
                            <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Veículo</th>
                            <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipo de Divergência</th>
                            <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Descrição</th>
                            <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sincronização</th>
                            <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                            <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Gravidade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {data.divergences.map((div, i) => (
                            <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-6 font-bold text-slate-800">{div.veiculo}</td>
                              <td className="px-8 py-6">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                                  div.tipo === 'MISSING_IN_GENERAL' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
                                }`}>
                                  {div.tipo.replace(/_/g, ' ')}
                                </span>
                              </td>
                              <td className="px-8 py-6 text-sm text-slate-500">{div.descricao}</td>
                              <td className="px-8 py-6 text-xs text-slate-400 font-medium">{div.dataSinc}</td>
                              <td className="px-8 py-6">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-600 bg-slate-100 px-2 py-1 rounded-md">
                                  {div.status}
                                </span>
                              </td>
                              <td className="px-8 py-6 text-center">
                                <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                                  div.gravidade === 'Alta' ? 'bg-rose-500' : div.gravidade === 'Média' ? 'bg-amber-500' : 'bg-emerald-500'
                                }`} />
                                <span className="text-xs font-bold text-slate-600">{div.gravidade}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm space-y-6">
                    <h4 className="text-lg font-bold text-slate-800 flex items-center gap-3">
                      <Info size={20} className="text-blue-500" />
                      Status da Sincronização
                    </h4>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <span className="text-sm font-medium text-slate-500">Última atualização:</span>
                        <span className="text-sm font-bold text-slate-800">{format(lastUpdate, 'HH:mm:ss')}</span>
                      </div>
                      <div className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <span className="text-sm font-medium text-slate-500">Tempo de resposta:</span>
                        <span className="text-sm font-bold text-emerald-600">~1.2s</span>
                      </div>
                      <div className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <span className="text-sm font-medium text-slate-500">Status do Link:</span>
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest">Online</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-900 p-8 rounded-[2rem] text-white space-y-6">
                    <h4 className="text-lg font-bold flex items-center gap-3">
                      <Calculator size={20} className="text-emerald-400" />
                      Resumo de Integridade
                    </h4>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-1">
                        <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Informações Gerais</p>
                        <p className="text-2xl font-black">{[...new Set(data.vehicles.map(v => v.veiculo))].length} Veículos</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Rotas</p>
                        <p className="text-2xl font-black">{data.trips.length} Registros</p>
                      </div>
                      <div className="col-span-2 pt-4 border-t border-slate-800">
                        <div className="flex justify-between mb-2">
                          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Taxa de Coerência</span>
                          <span className="text-xs font-bold text-emerald-400">94.2%</span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 w-[94.2%]" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div 
                key="settings"
                className="max-w-4xl mx-auto space-y-12"
              >
                {!isUnlocked ? (
                  <div className="bg-white p-12 rounded-[3rem] border border-slate-200 shadow-sm flex flex-col items-center justify-center space-y-8 py-24">
                    <div className="w-20 h-20 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center">
                      <Lock size={40} />
                    </div>
                    <div className="text-center space-y-2">
                      <h2 className="text-2xl font-bold text-slate-800">Acesso Restrito</h2>
                      <p className="text-slate-400">Insira a senha mestre para acessar as configurações</p>
                    </div>
                    <div className="flex items-center gap-3 w-full max-w-xs">
                      <input 
                        type="password" 
                        placeholder="Senha de Segurança"
                        value={securityPassword}
                        onChange={(e) => setSecurityPassword(e.target.value)}
                        className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button 
                        onClick={handleUnlock}
                        className="px-6 py-3 bg-slate-900 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all"
                      >
                        Entrar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white p-12 rounded-[3rem] border border-slate-200 shadow-sm space-y-12">
                    <div className="flex items-center gap-6">
                      <div className="p-5 rounded-3xl bg-emerald-50 text-emerald-600" style={{ backgroundColor: `${branding.primaryColor}1A`, color: branding.primaryColor }}>
                        <Settings size={32} />
                      </div>
                      <div className="flex-1 flex items-center justify-between">
                        <div>
                          <h2 className="text-3xl font-bold text-slate-800 tracking-tight">Configurações do Sistema</h2>
                          <p className="text-slate-400 font-medium">Personalização da interface e parâmetros operacionais</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <button 
                            onClick={() => setIsUnlocked(false)}
                            className="px-6 py-4 bg-slate-100 text-slate-600 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-200 transition-all"
                          >
                            Bloquear
                          </button>
                          <button 
                            onClick={() => saveSettings()}
                            disabled={isSaving}
                            className="px-8 py-4 bg-emerald-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50"
                          >
                            {isSaving ? 'Salvando...' : 'Salvar Alterações'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Branding Customization */}
                  <div className="space-y-8">
                    <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                      <LayoutDashboard size={20} className="text-emerald-500" />
                      Personalização de Marca
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nome do App</label>
                        <input 
                          type="text" 
                          value={branding.name} 
                          onChange={(e) => setBranding({ ...branding, name: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Subtítulo</label>
                        <input 
                          type="text" 
                          value={branding.subtitle} 
                          onChange={(e) => setBranding({ ...branding, subtitle: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Empresa (Viação UNI)</label>
                        <input 
                          type="text" 
                          value={branding.company} 
                          onChange={(e) => setBranding({ ...branding, company: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Cor Principal</label>
                        <div className="flex gap-3">
                          <input 
                            type="color" 
                            value={branding.primaryColor} 
                            onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                            className="h-11 w-20 bg-slate-50 border border-slate-200 rounded-2xl p-1 cursor-pointer"
                          />
                          <input 
                            type="text" 
                            value={branding.primaryColor} 
                            onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                          />
                        </div>
                      </div>
                      <div className="space-y-4">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">URL Imagem de Fundo</label>
                        <div className="grid grid-cols-3 gap-2 mb-4">
                          {BG_PRESETS.map(preset => (
                            <button
                              key={preset.name}
                              onClick={() => setBranding({ ...branding, bgImage: preset.url })}
                              className={`px-3 py-2 rounded-xl text-[10px] font-bold transition-all border ${
                                branding.bgImage === preset.url 
                                  ? 'bg-emerald-500 text-white border-emerald-500' 
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {preset.name}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-3">
                          <input 
                            type="text" 
                            placeholder="https://exemplo.com/imagem.jpg"
                            value={branding.bgImage} 
                            onChange={(e) => setBranding({ ...branding, bgImage: e.target.value })}
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                          />
                          <label className="bg-slate-900 text-white px-4 py-3 rounded-2xl text-[10px] font-bold uppercase tracking-widest cursor-pointer hover:bg-slate-800 transition-all flex items-center gap-2">
                            <Download size={14} />
                            Upload
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'bg')} />
                          </label>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ícone do App</label>
                        <div className="flex gap-3">
                          <select 
                            value={branding.icon} 
                            onChange={(e) => setBranding({ ...branding, icon: e.target.value, customIcon: '' })}
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                          >
                            <option value="TrendingUp">Gráfico (TrendingUp)</option>
                            <option value="LayoutDashboard">Dashboard</option>
                            <option value="MapIcon">Mapa</option>
                            <option value="ShieldCheck">Escudo</option>
                            <option value="Fuel">Combustível</option>
                            <option value="Zap">Raio</option>
                            <option value="Gauge">Velocímetro</option>
                          </select>
                          <label className="bg-slate-900 text-white px-4 py-3 rounded-2xl text-[10px] font-bold uppercase tracking-widest cursor-pointer hover:bg-slate-800 transition-all flex items-center gap-2">
                            <Download size={14} />
                            Upload
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'icon')} />
                          </label>
                        </div>
                        {branding.customIcon && (
                          <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                            <img src={branding.customIcon} alt="Preview" className="w-10 h-10 object-contain rounded-lg" />
                            <span className="text-xs font-bold text-emerald-700">Ícone personalizado ativo</span>
                            <button 
                              onClick={() => setBranding({ ...branding, customIcon: '' })}
                              className="ml-auto text-rose-500 hover:text-rose-600"
                            >
                              Remover
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Identidade Visual dos Relatórios */}
                      <div className="col-span-1 md:col-span-2 space-y-6 pt-6 border-t border-slate-100">
                        <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                          <FileText size={20} className="text-emerald-500" />
                          Identidade Visual dos Relatórios
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-4">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Logo do Relatório (Topo/Meio)</label>
                            <div className="grid grid-cols-2 gap-2 mb-4">
                              {REPORT_LOGO_PRESETS.map(preset => (
                                <button
                                  key={preset.name}
                                  onClick={() => setBranding({ ...branding, reportLogo: preset.url })}
                                  className={`px-3 py-2 rounded-xl text-[10px] font-bold transition-all border flex items-center gap-2 ${
                                    branding.reportLogo === preset.url 
                                      ? 'bg-emerald-500 text-white border-emerald-500' 
                                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {preset.url && <img src={preset.url} className="w-4 h-4 object-contain invert-0" alt="" />}
                                  {preset.name}
                                </button>
                              ))}
                            </div>
                            <div className="flex gap-3">
                              <input 
                                type="text" 
                                placeholder="URL da Logo (PNG/JPG)"
                                value={branding.reportLogo} 
                                onChange={(e) => setBranding({ ...branding, reportLogo: e.target.value })}
                                className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                              />
                              <label className="bg-slate-900 text-white px-4 py-3 rounded-2xl text-[10px] font-bold uppercase tracking-widest cursor-pointer hover:bg-slate-800 transition-all flex items-center gap-2">
                                <Download size={14} />
                                Upload
                                <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'reportLogo')} />
                              </label>
                            </div>
                          </div>
                          <div className="bg-slate-50 p-6 rounded-3xl border border-dashed border-slate-200 flex flex-col items-center justify-center space-y-4">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Preview no Relatório</p>
                            <div className="w-full h-24 bg-white rounded-xl shadow-sm border border-slate-100 flex flex-col overflow-hidden">
                              <div className="h-6 bg-slate-800 w-full flex items-center justify-center">
                                {branding.reportLogo ? (
                                  <img src={branding.reportLogo} className="h-4 object-contain" alt="Logo" />
                                ) : (
                                  <div className="w-4 h-4 bg-slate-700 rounded-sm" />
                                )}
                              </div>
                              <div className="p-2 space-y-1">
                                <div className="h-1 bg-slate-100 w-3/4 rounded-full" />
                                <div className="h-1 bg-slate-100 w-1/2 rounded-full" />
                                <div className="h-1 bg-slate-100 w-full rounded-full" />
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-400 text-center">A logo será exibida centralizada no cabeçalho de todos os relatórios PDF.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="p-8 bg-slate-50 rounded-3xl border border-slate-100 space-y-4">
                      <div className="flex items-center gap-3 text-emerald-600">
                        <Calculator size={20} />
                        <h4 className="font-bold text-sm uppercase tracking-widest">Lógica de KM</h4>
                      </div>
                      <p className="text-sm text-slate-500 leading-relaxed">
                        O KM Total é consolidado a partir do relatório de <strong>Rotas</strong>, somando a distância de cada percurso individual.
                      </p>
                    </div>

                    <div className="p-8 bg-slate-50 rounded-3xl border border-slate-100 space-y-4">
                      <div className="flex items-center gap-3 text-blue-600">
                        <ShieldCheck size={20} />
                        <h4 className="font-bold text-sm uppercase tracking-widest">Score de Risco</h4>
                      </div>
                      <p className="text-sm text-slate-500 leading-relaxed">
                        O score de anomalia (0-100) pondera excessos de velocidade (80%) e conformidade de escala (20%).
                      </p>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                      <User size={20} className="text-emerald-500" />
                      Seu Perfil de Usuário
                    </h4>
                    {user ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-slate-50 p-8 rounded-3xl border border-slate-100">
                        <div className="flex items-center gap-6">
                          <div className="relative group">
                            <div className="w-24 h-24 rounded-[2rem] bg-white border-2 border-slate-200 flex items-center justify-center text-slate-400 overflow-hidden shadow-sm">
                              {userProfile?.photoURL ? (
                                <img src={userProfile.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                              ) : (
                                <User size={32} />
                              )}
                            </div>
                            <label className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-[2rem] cursor-pointer">
                              <Download size={20} className="text-white" />
                              <input type="file" className="hidden" accept="image/*" onChange={handleProfilePhotoUpload} />
                            </label>
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-slate-800">{userProfile?.displayName || 'Gestor de Frota'}</p>
                            <p className="text-xs text-slate-400">{user?.email}</p>
                            <span className="inline-block px-2 py-1 bg-white text-slate-600 border border-slate-200 rounded-lg text-[10px] font-bold uppercase tracking-widest mt-2">
                              {userProfile?.role === 'admin' ? 'Administrador' : 'Usuário'}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-4">
                              <div className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nome de Exibição</label>
                                <input 
                                  type="text" 
                                  value={userProfile?.displayName || ''} 
                                  onChange={(e) => saveUserProfile({ displayName: e.target.value })}
                                  placeholder="Como você quer ser chamado?"
                                  className="w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                                />
                              </div>
                              <div className="pt-2">
                                <button 
                                  onClick={logout}
                                  className="flex items-center gap-2 text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors"
                                >
                                  <RefreshCw size={14} />
                                  Trocar de Conta / Sair
                                </button>
                              </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-12 rounded-[3rem] border border-slate-100 flex flex-col items-center justify-center text-center space-y-6">
                        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-slate-300 shadow-sm">
                          <User size={32} />
                        </div>
                        <div className="space-y-2">
                          <p className="text-slate-800 font-bold">Você não está autenticado</p>
                          <p className="text-sm text-slate-400 max-w-xs">Faça login com sua conta Google para salvar suas preferências e personalizações.</p>
                        </div>
                        <button 
                          onClick={login}
                          className="px-8 py-4 bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center gap-3 shadow-lg shadow-slate-900/10"
                        >
                          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4" />
                          Entrar com Google
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Gerenciamento de Usuários (Admin Only) */}
                  {userProfile?.role === 'admin' && (
                    <div className="space-y-8">
                      <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                        <Users size={20} className="text-emerald-500" />
                        Gerenciamento de Usuários
                      </h4>
                      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-bottom border-slate-100">
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Usuário</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">E-mail</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nível</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {allUsers.map((u, i) => (
                              <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 overflow-hidden">
                                      {u.photoURL ? <img src={u.photoURL} className="w-full h-full object-cover" /> : <User size={14} />}
                                    </div>
                                    <span className="text-sm font-bold text-slate-800">{u.displayName || 'Sem Nome'}</span>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-slate-500">{u.email}</td>
                                <td className="px-6 py-4">
                                  <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest ${
                                    u.role === 'admin' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'
                                  }`}>
                                    {u.role || 'user'}
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span className="text-xs font-medium text-slate-600">Ativo</span>
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Segurança Section */}
                  <div className="space-y-8">
                    <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                      <ShieldCheck size={20} className="text-emerald-500" />
                      Segurança do Sistema
                    </h4>
                    <div className="bg-slate-50 p-8 rounded-3xl border border-slate-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-6">
                          <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-emerald-500 shadow-sm">
                            <Lock size={24} />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-800">Senha Mestre de Configuração</p>
                            <p className="text-xs text-slate-400 mt-1">Protege campos sensíveis na aba de Auditoria de Dados</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex gap-1">
                            {[1,2,3,4,5,6].map(i => (
                              <div key={i} className="w-2 h-2 rounded-full bg-slate-300" />
                            ))}
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-2">Configurada</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                      <Power size={20} className="text-emerald-500" />
                      Flags de Configuração
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {[
                        { id: 'realTimeNotifications', label: 'Notificar Excessos em Tempo Real', desc: 'Envia alertas imediatos para a central em caso de velocidade acima do limite.' },
                        { id: 'sundayAudit', label: 'Auditoria Automática de Domingos', desc: 'Marca automaticamente viagens realizadas aos domingos como anomalias.' },
                        { id: 'filterInvalidRoutes', label: 'Identificar Rotas Inválidas', desc: 'Filtra automaticamente registros com distância < 0.02km ou sem movimento.' },
                        { id: 'highPrecisionGPS', label: 'Modo de Alta Precisão (GPS)', desc: 'Aumenta a frequência de amostragem dos pontos de localização.' },
                      ].map((flag) => {
                        const isActive = configFlags.find(f => f.id === flag.id)?.active;
                        return (
                          <div 
                            key={flag.id} 
                            onClick={() => toggleFlag(flag.id)}
                            className="flex items-start gap-4 p-6 border border-slate-100 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer group"
                          >
                            <div className={`w-12 h-6 rounded-full relative transition-colors ${isActive ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${isActive ? 'right-1' : 'left-1'}`} />
                            </div>
                            <div>
                              <p className="font-bold text-slate-700 text-sm">{flag.label}</p>
                              <p className="text-xs text-slate-400 mt-1">{flag.desc}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h4 className="text-slate-800 font-bold text-lg flex items-center gap-3">
                      <Info size={20} className="text-emerald-500" />
                      Guia Operacional
                    </h4>
                    <div className="space-y-4">
                      {[
                        { q: 'Como os dados são atualizados?', a: 'O sistema consome os relatórios do SmartGPS via Google Sheets uma vez ao dia ou manualmente ao abrir o sistema.' },
                        { q: 'O que fazer em caso de anomalia alta?', a: 'Veículos com score acima de 70 devem ser auditados imediatamente através do relatório de Auditoria de Segurança.' },
                        { q: 'O que define uma Rota Válida?', a: 'Uma rota é considerada válida se possuir distância > 0.02km, duração > 0min e velocidades (média/máxima) > 0km/h.' },
                        { q: 'Operação aos Domingos', a: 'A operação aos domingos não é obrigatória. Registros neste dia são sinalizados para auditoria de uso não autorizado.' },
                      ].map((item, i) => (
                        <div key={i} className="p-6 border border-slate-100 rounded-2xl hover:bg-slate-50 transition-colors">
                          <p className="font-bold text-slate-700 text-sm mb-2">{item.q}</p>
                          <p className="text-slate-400 text-sm">{item.a}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
    </div>
  );
};

export default App;
