
import React, { useEffect, useState, useMemo } from 'react';
import { Plus, Search, MapPin, ChevronRight, Layers, Building2, Briefcase, TrendingUp, Trash2, Settings, LogOut, Filter, Coins, Tag, AlertCircle, Users, RotateCcw, X, Sparkles, Bot, RefreshCw } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, User, StatoVariante } from '../../types';
import { DataService, AuthService } from '../../services/mockDataService';
import { formatCurrency } from '../../constants';

interface DashboardAQProps {
  currentUser: User;
  onSelectAQ: (id: string) => void;
  onEditAQ: (id: string) => void;
  onNewAQ: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  dataVersion?: number; // Prop per forzare refresh
}

type ViewMode = 'ACTIVE' | 'TRASH';
type FilterStatoGroup = 'TUTTI' | 'DA_INIZIARE' | 'IN_CORSO' | 'CONCLUSO';

// --- SKELETON COMPONENTS ---
const CardSkeleton = () => (
    <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col justify-between h-[280px] animate-pulse relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-50 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]"></div>
        <div>
            <div className="flex justify-between items-start mb-4">
                <div className="h-6 w-20 bg-slate-200 rounded-lg"></div>
                <div className="h-5 w-5 bg-slate-200 rounded-full"></div>
            </div>
            <div className="h-4 w-full bg-slate-200 rounded mb-2"></div>
            <div className="h-4 w-2/3 bg-slate-200 rounded mb-4"></div>
            <div className="flex gap-2 mb-4">
                <div className="h-5 w-24 bg-slate-200 rounded"></div>
                <div className="h-5 w-16 bg-slate-200 rounded"></div>
            </div>
            <div className="space-y-2">
                <div className="h-3 w-1/2 bg-slate-200 rounded"></div>
                <div className="h-3 w-1/3 bg-slate-200 rounded"></div>
            </div>
        </div>
        <div className="pt-4 border-t border-slate-100 mt-auto">
            <div className="flex justify-between items-end mb-2">
                <div className="h-8 w-24 bg-slate-200 rounded"></div>
                <div className="h-4 w-8 bg-slate-200 rounded"></div>
            </div>
            <div className="h-2 w-full bg-slate-200 rounded-full"></div>
        </div>
    </div>
);

const DashboardAQ: React.FC<DashboardAQProps> = ({ currentUser, onSelectAQ, onNewAQ, onOpenSettings, onLogout, dataVersion }) => {
  const [aqs, setAqs] = useState<AccordoQuadro[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true); // Initial load is true
  const [error, setError] = useState<string | null>(null); 
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('ACTIVE');
  
  // FILTRI
  const [filterStatoGroup, setFilterStatoGroup] = useState<FilterStatoGroup>('TUTTI');
  const [filterLuogo, setFilterLuogo] = useState<string>('TUTTI');
  const [filterSoa, setFilterSoa] = useState<string>('TUTTI');
  
  // DELETE STATE
  const [aqToDelete, setAqToDelete] = useState<AccordoQuadro | null>(null);
  const [deleteType, setDeleteType] = useState<'SOFT' | 'HARD' | 'EMPTY'>('SOFT');

  // RESTORE STATE
  const [restoreModal, setRestoreModal] = useState<{ isOpen: boolean, type: 'SINGLE' | 'ALL', target?: AccordoQuadro } | null>(null);
  
  const isAdmin = currentUser.role === 'ADMIN';

  useEffect(() => { loadData(); }, [currentUser, dataVersion]);

  const loadData = () => {
    setLoading(true);
    setError(null);
    DataService.getAllAQs(currentUser)
        .then(data => { 
            setAqs(data); 
            setLoading(false); 
        })
        .catch(err => {
            console.error("Errore caricamento dashboard:", err);
            setError(err.message || "Impossibile caricare i dati.");
            setLoading(false);
        });
    setAllUsers(AuthService.getUsers());
  };

  // --- ESTRAZIONE DATI UNIVOCI PER DROPDOWN ---
  const uniqueLocations = useMemo(() => {
      const locs = new Set(aqs.map(a => a.luogoEsecuzione).filter(Boolean));
      return Array.from(locs).sort();
  }, [aqs]);

  const uniqueSoas = useMemo(() => {
      const soas = new Set<string>();
      aqs.forEach(a => {
          if (Array.isArray(a.datiAmministrativi?.categoriaSOA)) {
              a.datiAmministrativi.categoriaSOA.forEach(s => soas.add(s));
          } else if (typeof a.datiAmministrativi?.categoriaSOA === 'string') {
              soas.add(a.datiAmministrativi.categoriaSOA); 
          }
      });
      return Array.from(soas).sort();
  }, [aqs]);

  // --- LOGICA FILTRO ---
  const filteredAQs = aqs.filter(aq => {
    // 1. View Mode (Active/Trash)
    if (viewMode === 'ACTIVE' && aq.inTrash) return false;
    if (viewMode === 'TRASH' && !aq.inTrash) return false;

    // 2. Search Term
    const titleToSearch = (aq.titoloBreve || aq.oggetto || '').toLowerCase();
    const fullObjToSearch = (aq.oggetto || '').toLowerCase();
    const cigToSearch = (aq.cig || '').toLowerCase();
    const term = searchTerm.toLowerCase();
    
    const matchSearch = titleToSearch.includes(term) || fullObjToSearch.includes(term) || cigToSearch.includes(term);
    if (!matchSearch) return false;

    if (viewMode === 'TRASH') return true;

    // 3. Filtri Avanzati
    if (filterStatoGroup !== 'TUTTI') {
        if (filterStatoGroup === 'DA_INIZIARE' && aq.stato !== StatoCantiere.NON_INIZIATO) return false;
        if (filterStatoGroup === 'IN_CORSO' && aq.stato !== StatoCantiere.APERTO && aq.stato !== StatoCantiere.SOSPESO) return false;
        if (filterStatoGroup === 'CONCLUSO' && aq.stato !== StatoCantiere.ULTIMATO && aq.stato !== StatoCantiere.CHIUSO) return false;
    }
    if (filterLuogo !== 'TUTTI' && aq.luogoEsecuzione !== filterLuogo) return false;
    if (filterSoa !== 'TUTTI') {
        const cats = Array.isArray(aq.datiAmministrativi?.categoriaSOA) ? aq.datiAmministrativi.categoriaSOA : (aq.datiAmministrativi?.categoriaSOA ? [aq.datiAmministrativi.categoriaSOA] : []);
        if (!cats.includes(filterSoa)) return false;
    }

    return true;
  });

  const getStatusStyle = (status: StatoCantiere) => {
    switch (status) {
      case StatoCantiere.APERTO: return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case StatoCantiere.SOSPESO: return 'bg-amber-100 text-amber-800 border-amber-200';
      case StatoCantiere.ULTIMATO: return 'bg-blue-100 text-blue-800 border-blue-200';
      case StatoCantiere.CHIUSO: return 'bg-slate-800 text-slate-200 border-slate-700';
      default: return 'bg-slate-100 text-slate-500 border-slate-200';
    }
  };

  const calculateProgress = (aq: AccordoQuadro) => {
      const totaleLiquidato = aq.sals?.reduce((acc, s) => acc + s.importoNetto, 0) || 0;
      const importoContrattuale = aq.quadroEconomico?.importoContrattuale || 1;
      return Math.min(100, (totaleLiquidato / importoContrattuale) * 100);
  };

  const requestDelete = (e: React.MouseEvent, aq: AccordoQuadro) => {
    e.stopPropagation();
    setDeleteType(viewMode === 'ACTIVE' ? 'SOFT' : 'HARD');
    setAqToDelete(aq);
  };

  // --- OPTIMISTIC UI: DELETE ---
  const executeDelete = async () => {
    const backupAqs = [...aqs]; // Snapshot per rollback
    const targetId = aqToDelete?.id;
    
    // 1. Update UI Immediately (Optimistic)
    if (deleteType === 'EMPTY') {
        setAqs(prev => prev.filter(a => !a.inTrash));
    } else if (targetId) {
        if (deleteType === 'SOFT') {
            setAqs(prev => prev.map(a => a.id === targetId ? { ...a, inTrash: true } : a));
        } else {
            setAqs(prev => prev.filter(a => a.id !== targetId));
        }
    }

    setAqToDelete(null);
    setDeleteType('SOFT');

    // 2. Call Service in Background (Silent)
    try {
        if (deleteType === 'EMPTY') await DataService.emptyTrash(true);
        else if (targetId) {
            if (deleteType === 'SOFT') await DataService.deleteAQ(targetId, true);
            else await DataService.permanentDeleteAQ(targetId, true);
        }
    } catch (e) {
        console.error("Delete Failed, rolling back", e);
        setAqs(backupAqs); // Rollback UI on error
        alert("Errore durante l'eliminazione. Operazione annullata.");
    }
  };

  const handleRequestRestore = (e: React.MouseEvent, aq: AccordoQuadro) => {
      e.stopPropagation();
      setRestoreModal({ isOpen: true, type: 'SINGLE', target: aq });
  };

  const handleRequestRestoreAll = () => {
      setRestoreModal({ isOpen: true, type: 'ALL' });
  };

  // --- OPTIMISTIC UI: RESTORE ---
  const executeRestore = async () => {
      if (!restoreModal) return;
      const backupAqs = [...aqs];
      const type = restoreModal.type;
      const targetId = restoreModal.target?.id;

      // 1. Update UI Immediately
      if (type === 'ALL') {
          setAqs(prev => prev.map(a => ({ ...a, inTrash: false })));
      } else if (targetId) {
          setAqs(prev => prev.map(a => a.id === targetId ? { ...a, inTrash: false } : a));
      }
      
      setRestoreModal(null);

      // 2. Call Service Background
      try {
          if (type === 'ALL') {
              await DataService.restoreAllTrash(true);
          } else if (targetId) {
              await DataService.restoreAQ(targetId, true);
          }
      } catch (e) {
          console.error("Restore Failed", e);
          setAqs(backupAqs);
          alert("Errore ripristino.");
      }
  };

  if (error) {
      return (
          <div className="h-screen flex flex-col items-center justify-center p-8 text-center bg-slate-50">
              <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
                  <AlertCircle size={40}/>
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-2">Errore Caricamento</h3>
              <p className="text-slate-500 mb-8 max-w-md">{error}</p>
              <button onClick={loadData} className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold uppercase text-xs flex items-center gap-2 hover:bg-black transition-all">
                  <RefreshCw size={16}/> Riprova
              </button>
              <button onClick={onLogout} className="mt-4 text-slate-400 hover:text-slate-600 text-xs font-bold uppercase">
                  Torna al Login
              </button>
          </div>
      );
  }

  return (
    <div className="space-y-8 pb-20 p-6 md:p-10 bg-slate-50 min-h-screen flex flex-col relative">
      
      {/* LOADING BAR (PROGRESSIVA) - Solo per caricamento iniziale */}
      {loading && (
          <div className="fixed top-0 left-0 right-0 h-1 bg-slate-200 z-[1000]">
              <div className="h-full bg-indigo-600 animate-[loading_1.5s_infinite_ease-in-out] w-full origin-left"></div>
          </div>
      )}

      {/* HEADER: TITLE + USER CONTROLS */}
      <div className="flex flex-col xl:flex-row justify-between items-center gap-6">
        <div>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tighter uppercase leading-none">
                DASHBOARD <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">ACCORDOQUADRO</span>
            </h2>
            <p className="text-slate-500 font-medium mt-2 flex items-center gap-2 text-sm">
                <span className="bg-slate-200 px-2 py-0.5 rounded text-xs font-bold uppercase">{currentUser.role}</span>
                Benvenuto, {currentUser.displayName || currentUser.username}
            </p>
        </div>

        <div className="relative w-full xl:w-auto flex flex-wrap gap-3 justify-center">
            <button onClick={onOpenSettings} className="p-4 rounded-xl border bg-white border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition-all shadow-sm">
                <Settings size={20}/>
            </button>
            <button onClick={onLogout} className="p-4 rounded-xl border bg-white border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-300 transition-all shadow-sm">
                <LogOut size={20}/>
            </button>
            {isAdmin && (
                <button onClick={() => setViewMode(viewMode === 'ACTIVE' ? 'TRASH' : 'ACTIVE')} className={`p-4 rounded-xl border transition-all ${viewMode === 'TRASH' ? 'bg-red-50 border-red-200 text-red-600' : 'bg-white border-slate-200 text-slate-400'}`}>
                    {viewMode === 'ACTIVE' ? <Trash2 size={20}/> : <Layers size={20}/>}
                </button>
            )}
            
            {viewMode === 'ACTIVE' && isAdmin ? (
                <button onClick={onNewAQ} className="bg-slate-900 hover:bg-black text-white px-8 py-4 rounded-xl flex items-center gap-3 shadow-xl transition-all font-black uppercase text-xs tracking-widest hover:scale-105">
                    <Plus size={18} /> Nuovo Accordo
                </button>
            ) : (
                viewMode === 'TRASH' && filteredAQs.length > 0 && (
                    <div className="flex gap-2">
                        <button onClick={handleRequestRestoreAll} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-4 rounded-xl font-black uppercase text-xs shadow-lg flex items-center gap-2">
                            <RotateCcw size={16}/> Ripristina Tutto
                        </button>
                        <button onClick={() => { setDeleteType('EMPTY'); setAqToDelete(null); }} className="bg-red-600 hover:bg-red-700 text-white px-6 py-4 rounded-xl font-black uppercase text-xs shadow-lg flex items-center gap-2">
                            <Trash2 size={16}/> Svuota Cestino
                        </button>
                    </div>
                )
            )}
        </div>
      </div>

      {/* FILTRI & RICERCA */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col xl:flex-row gap-4 items-center">
          <div className="flex-1 w-full relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={18}/>
              <input 
                  type="text" 
                  placeholder="Cerca per Oggetto o CIG..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition-all font-medium"
              />
          </div>
          
          <div className="flex gap-2 w-full xl:w-auto overflow-x-auto pb-1 xl:pb-0 no-scrollbar">
              {/* FILTRO STATO */}
              <div className="relative min-w-[140px]">
                  <select 
                      value={filterStatoGroup} 
                      onChange={(e) => setFilterStatoGroup(e.target.value as FilterStatoGroup)}
                      className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold uppercase rounded-xl px-4 py-3 pr-8 focus:outline-none focus:border-blue-300 cursor-pointer"
                  >
                      <option value="TUTTI">Tutti gli Stati</option>
                      <option value="DA_INIZIARE">Da Iniziare</option>
                      <option value="IN_CORSO">In Corso</option>
                      <option value="CONCLUSO">Concluso</option>
                  </select>
                  <Filter size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
              </div>

              {/* FILTRO LUOGO */}
              <div className="relative min-w-[140px]">
                  <select 
                      value={filterLuogo} 
                      onChange={(e) => setFilterLuogo(e.target.value)}
                      className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold uppercase rounded-xl px-4 py-3 pr-8 focus:outline-none focus:border-blue-300 cursor-pointer"
                  >
                      <option value="TUTTI">Tutti i Luoghi</option>
                      {uniqueLocations.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                  <MapPin size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
              </div>

              {/* FILTRO SOA */}
              <div className="relative min-w-[140px]">
                  <select 
                      value={filterSoa} 
                      onChange={(e) => setFilterSoa(e.target.value)}
                      className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold uppercase rounded-xl px-4 py-3 pr-8 focus:outline-none focus:border-blue-300 cursor-pointer"
                  >
                      <option value="TUTTI">Tutte le SOA</option>
                      {uniqueSoas.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <Tag size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
              </div>
          </div>
      </div>

      {/* GRID CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 flex-1 content-start">
        {loading ? (
            // SKELETON LOADING
            Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
            filteredAQs.map(aq => {
                const progress = calculateProgress(aq);
                const hasVariant = aq.varianti?.some(v => v.stato === StatoVariante.APPROVATA);
                const soaList = Array.isArray(aq.datiAmministrativi?.categoriaSOA) ? aq.datiAmministrativi.categoriaSOA : (aq.datiAmministrativi?.categoriaSOA ? [aq.datiAmministrativi.categoriaSOA] : []);
                
                const assignedUsers = allUsers.filter(u => u.allowedIds?.includes(aq.id));

                return (
                  <div key={aq.id} onClick={() => viewMode === 'ACTIVE' && onSelectAQ(aq.id)} className={`group bg-white p-5 rounded-3xl border shadow-sm transition-all relative overflow-hidden flex flex-col justify-between hover:shadow-xl hover:-translate-y-1 cursor-pointer ${viewMode === 'ACTIVE' ? 'border-slate-200' : 'border-red-100 opacity-90'}`}>
                    
                    {/* HEADER CARD */}
                    <div className="mb-4">
                        <div className="flex justify-between items-start mb-3">
                            <span className={`text-[10px] font-black px-2 py-1 rounded-lg border uppercase tracking-wide ${getStatusStyle(aq.stato)}`}>{aq.stato}</span>
                            {isAdmin && viewMode === 'ACTIVE' && <button onClick={(e) => requestDelete(e, aq)} className="text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>}
                            {isAdmin && viewMode === 'TRASH' && (
                                <div className="flex gap-2">
                                    <button onClick={(e) => handleRequestRestore(e, aq)} className="text-emerald-400 hover:text-emerald-600 bg-emerald-50 p-1.5 rounded-lg transition-colors" title="Ripristina"><RotateCcw size={16}/></button>
                                    <button onClick={(e) => requestDelete(e, aq)} className="text-red-400 hover:text-red-600 bg-red-50 p-1.5 rounded-lg transition-colors" title="Elimina Definitivamente"><X size={16}/></button>
                                </div>
                            )}
                        </div>
                        
                        <h3 className="text-base font-bold text-slate-800 leading-snug line-clamp-2 mb-2 group-hover:text-blue-700 transition-colors h-[2.5em]" title={aq.oggetto}>
                            {aq.titoloBreve || aq.oggetto || 'Senza Oggetto'}
                        </h3>

                        <div className="flex flex-wrap gap-2 mb-3">
                            <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">CIG: {aq.cig}</span>
                            {soaList.map(soa => (
                                <span key={soa} className="text-[10px] font-bold text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">{soa}</span>
                            ))}
                        </div>

                        <div className="flex items-center gap-2 text-slate-500">
                            <Building2 size={14} className="shrink-0"/>
                            <span className="text-xs font-medium truncate">{aq.operatore?.ragioneSociale || 'Impresa N.D.'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400 mt-1">
                            <MapPin size={14} className="shrink-0"/>
                            <span className="text-xs font-medium truncate">{aq.luogoEsecuzione || 'Luogo N.D.'}</span>
                        </div>

                        {assignedUsers.length > 0 && (
                            <div className="flex items-center gap-3 mt-4 pt-3 border-t border-slate-50">
                                <div className="flex -space-x-2 overflow-hidden">
                                    {assignedUsers.slice(0, 4).map(u => (
                                        <div 
                                            key={u.username} 
                                            className="inline-block h-6 w-6 rounded-full ring-2 ring-white bg-indigo-100 flex items-center justify-center text-[9px] font-bold text-indigo-700 uppercase cursor-help" 
                                            title={`Accesso: ${u.displayName || u.username}`}
                                        >
                                            {(u.displayName || u.username).substring(0, 2)}
                                        </div>
                                    ))}
                                    {assignedUsers.length > 4 && (
                                        <div className="inline-block h-6 w-6 rounded-full ring-2 ring-white bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-500">
                                            +{assignedUsers.length - 4}
                                        </div>
                                    )}
                                </div>
                                <div className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                                    <Users size={10} className="text-slate-300"/>
                                    {assignedUsers.length} {assignedUsers.length === 1 ? 'Assegnato' : 'Assegnati'}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* FOOTER CARD */}
                    <div className="pt-4 border-t border-slate-100 mt-auto">
                        <div className="flex justify-between items-end mb-2">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Importo Lavori</p>
                                <p className={`text-lg font-black tracking-tight ${hasVariant ? 'text-indigo-600' : 'text-slate-800'}`}>
                                    {formatCurrency(aq.quadroEconomico?.importoContrattuale)}
                                </p>
                                {hasVariant && <p className="text-[9px] font-bold text-indigo-400 flex items-center gap-1"><TrendingUp size={10}/> Variante Approvata</p>}
                            </div>
                            <div className="text-right">
                                <span className="text-xs font-black text-blue-600">{progress.toFixed(0)}%</span>
                            </div>
                        </div>
                        
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden w-full">
                            <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: `${progress}%` }}></div>
                        </div>
                    </div>
                  </div>
                );
            })
        )}
        
        {!loading && filteredAQs.length === 0 && (
            <div className="col-span-full py-20 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-[2rem]">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle size={32}/>
                </div>
                <p className="text-sm font-bold uppercase">{viewMode === 'ACTIVE' ? 'Nessun Accordo Quadro trovato' : 'Il Cestino è vuoto'}</p>
                <p className="text-xs mt-1">{viewMode === 'ACTIVE' ? 'Prova a modificare i filtri di ricerca.' : 'Gli elementi eliminati appariranno qui.'}</p>
            </div>
        )}
      </div>

      {/* AI FOOTER BADGE */}
      <div className="flex items-center justify-center gap-2 mt-auto pt-8 opacity-50 hover:opacity-100 transition-opacity">
          <div className="p-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg text-white">
              <Sparkles size={12} className="fill-white/50"/>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-500">
              Generato con Google Studio AI
          </span>
      </div>

      {/* DELETE CONFIRMATION MODAL */}
      {(aqToDelete || deleteType === 'EMPTY') && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-10 shadow-2xl animate-in zoom-in-95 border-4 border-red-50">
                <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100">
                        <Trash2 size={32}/>
                    </div>
                    <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">
                        {deleteType === 'EMPTY' ? 'Svuota Cestino' : (deleteType === 'HARD' ? 'Eliminazione Definitiva' : 'Sposta nel Cestino')}
                    </h3>
                    <p className="text-slate-500 text-sm font-medium mb-8 leading-relaxed">
                        {deleteType === 'EMPTY' 
                            ? "Stai per eliminare TUTTI gli elementi nel cestino. Questa azione non può essere annullata." 
                            : (deleteType === 'HARD' 
                                ? <span>Stai per eliminare definitivamente <strong>{aqToDelete?.oggetto}</strong>. I dati non saranno recuperabili.</span>
                                : <span>Stai per spostare <strong>{aqToDelete?.oggetto}</strong> nel cestino. Potrai ripristinarlo in seguito.</span>
                            )
                        }
                    </p>
                    <div className="flex gap-4 w-full">
                        <button onClick={() => { setAqToDelete(null); setDeleteType('SOFT'); }} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-xs uppercase tracking-wider text-slate-600 hover:bg-slate-200 transition-colors">Annulla</button>
                        <button onClick={executeDelete} className="flex-[1.5] py-4 bg-red-600 text-white font-black rounded-2xl text-xs uppercase tracking-wider shadow-xl shadow-red-200 hover:bg-red-700 transition-colors">Conferma</button>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* RESTORE CONFIRMATION MODAL */}
      {restoreModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-10 shadow-2xl animate-in zoom-in-95 border-4 border-emerald-50">
                <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-100">
                        <RotateCcw size={32}/>
                    </div>
                    <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">
                        Conferma Ripristino
                    </h3>
                    <p className="text-slate-500 text-sm font-medium mb-8 leading-relaxed">
                        {restoreModal.type === 'ALL'
                            ? "Stai per ripristinare TUTTI gli elementi dal cestino. Torneranno visibili nella dashboard principale."
                            : <span>Vuoi ripristinare <strong>{restoreModal.target?.oggetto}</strong>?<br/>L'elemento tornerà attivo.</span>
                        }
                    </p>
                    <div className="flex gap-4 w-full">
                        <button onClick={() => setRestoreModal(null)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-xs uppercase tracking-wider text-slate-600 hover:bg-slate-200 transition-colors">Annulla</button>
                        <button onClick={executeRestore} className="flex-[1.5] py-4 bg-emerald-600 text-white font-black rounded-2xl text-xs uppercase tracking-wider shadow-xl shadow-emerald-200 hover:bg-emerald-700 transition-colors">Conferma</button>
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default DashboardAQ;
