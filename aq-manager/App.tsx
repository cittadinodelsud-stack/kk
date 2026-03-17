
import React, { useState, useEffect } from 'react';
import Layout from './components/shared/Layout';
import DashboardAQ from './features/dashboard/DashboardAQ';
import AQWorkspace from './features/aq-workspace/AQWorkspace';
import CigEntryModal from './features/dashboard/CigEntryModal';
import LoginModal from './features/auth/LoginModal'; 
import UserManagementModal from './features/settings/UserManagementModal'; 
import SyncStatusWidget from './components/shared/SyncStatusWidget'; // NEW IMPORT
import { DataService, subscribeToLoading } from './services/mockDataService'; 
import { AccordoQuadro, StatoCantiere, User } from './types';
import { Monitor, Smartphone, Maximize2, XCircle, Cloud, Loader2, Lock, Key, LogIn, ShieldAlert, Laptop } from 'lucide-react';

const MobileBlocker = () => (
  <div className="fixed inset-0 z-[99999] bg-slate-950 flex flex-col items-center justify-center p-8 text-center text-white lg:hidden print:hidden animate-in fade-in duration-500">
      <div className="relative mb-8">
          <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20 rounded-full animate-pulse"></div>
          <Monitor size={80} className="relative z-10 text-indigo-400" />
          <div className="absolute -bottom-2 -right-2 bg-slate-800 rounded-full p-2 border-4 border-slate-950 shadow-xl">
              <div className="relative">
                <Smartphone size={24} className="text-slate-500" />
                <div className="absolute inset-0 flex items-center justify-center">
                    <XCircle size={32} className="text-red-500 opacity-80" />
                </div>
              </div>
          </div>
      </div>
      <h1 className="text-3xl font-black uppercase tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400">Desktop Only</h1>
      <p className="text-slate-400 max-w-md text-lg leading-relaxed mb-10 font-medium">L'applicazione <strong>AQ-Manager</strong> è ottimizzata esclusivamente per postazioni di lavoro professionali.</p>
      <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 flex flex-col gap-6 w-full max-w-sm shadow-2xl">
          <div className="flex items-center gap-5"><div className="p-3 bg-slate-800 rounded-xl border border-slate-700"><Laptop className="text-indigo-400" size={24} /></div><div className="text-left"><p className="font-bold text-sm uppercase text-slate-300 tracking-wide">Dispositivo Richiesto</p><p className="text-xs text-slate-500 font-medium mt-0.5">PC Desktop, Laptop o Tablet Pro</p></div></div>
          <div className="w-full h-px bg-slate-800"></div>
          <div className="flex items-center gap-5"><div className="p-3 bg-slate-800 rounded-xl border border-slate-700"><Maximize2 className="text-emerald-400" size={24} /></div><div className="text-left"><p className="font-bold text-sm uppercase text-slate-300 tracking-wide">Risoluzione Minima</p><p className="text-xs text-slate-500 font-medium mt-0.5">Larghezza finestra &ge; 1024px</p></div></div>
      </div>
      <p className="mt-12 text-slate-600 text-xs font-mono uppercase tracking-widest">Ingrandisci la finestra per accedere</p>
  </div>
);

const GlobalLoader = () => (
    <div className="fixed inset-0 z-[100000] bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in duration-300 print:hidden">
        <div className="relative">
            <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-30 rounded-full animate-pulse"></div>
            <div className="bg-slate-800 p-6 rounded-3xl shadow-2xl border border-slate-700 relative z-10 flex flex-col items-center gap-4">
                <div className="relative">
                    <Cloud size={48} className="text-indigo-400"/>
                    <div className="absolute -bottom-1 -right-1 bg-slate-800 rounded-full p-1">
                        <Loader2 size={20} className="text-emerald-400 animate-spin"/>
                    </div>
                </div>
                <div className="text-center">
                    <h3 className="text-white font-bold text-lg">Caricamento in corso...</h3>
                    <p className="text-slate-400 text-xs mt-1">Sincronizzazione con Google Drive</p>
                </div>
            </div>
        </div>
    </div>
);

const LockedModal = ({ lockedBy, expiresAt, onClose, onForceUnlock, isCurrentUser }: { lockedBy: string, expiresAt: string, onClose: () => void, onForceUnlock: () => void, isCurrentUser: boolean }) => (
    <div className="fixed inset-0 z-[100000] bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-8 animate-in fade-in duration-300 print:hidden">
        <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl relative border-4 border-red-500">
            <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100">
                    <Lock size={40}/>
                </div>
                <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">Accesso Negato</h3>
                
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 mb-6 w-full">
                    <p className="text-slate-500 font-medium text-sm leading-relaxed mb-2">
                        Il file è attualmente in uso da:
                    </p>
                    <div className="flex items-center justify-center gap-2 text-slate-800 font-bold bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
                        <div className="w-6 h-6 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-xs">
                            {lockedBy.charAt(0).toUpperCase()}
                        </div>
                        {lockedBy}
                    </div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-3">Scadenza Lock: {expiresAt}</p>
                </div>

                {isCurrentUser ? (
                    <div className="space-y-3 w-full">
                        <div className="bg-amber-50 text-amber-800 text-xs p-3 rounded-xl border border-amber-100 font-medium flex items-start gap-2 text-left">
                            <ShieldAlert size={16} className="shrink-0 mt-0.5"/>
                            <p>Risulta una tua sessione precedente ancora attiva. Puoi forzare lo sblocco per rientrare.</p>
                        </div>
                        <button onClick={onForceUnlock} className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl hover:bg-indigo-700 uppercase text-xs shadow-lg transition-all flex items-center justify-center gap-2">
                            <Key size={16}/> Sblocca e Accedi
                        </button>
                        <button onClick={onClose} className="w-full py-3 text-slate-400 font-bold hover:text-slate-600 text-xs uppercase">
                            Annulla
                        </button>
                    </div>
                ) : (
                    <button onClick={onClose} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-black uppercase text-xs shadow-lg transition-all">
                        Torna alla Dashboard
                    </button>
                )}
            </div>
        </div>
    </div>
);

const App = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedAQId, setSelectedAQId] = useState<string | null>(null);
  const [showCigModal, setShowCigModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);
  const [isGlobalLoading, setIsGlobalLoading] = useState(false);
  
  // LOCKING STATE
  const [lockInfo, setLockInfo] = useState<{ lockedBy: string, expiresAt: string, aqId: string } | null>(null);

  useEffect(() => {
      const unsubscribe = subscribeToLoading((isLoading) => {
          setIsGlobalLoading(isLoading);
      });
      return () => unsubscribe();
  }, []);

  const handleLoginSuccess = (user: User) => { setCurrentUser(user); };
  
  const handleLogout = async () => { 
      if (selectedAQId && currentUser) {
          DataService.releaseLock(selectedAQId, currentUser.username);
      }
      setCurrentUser(null); 
      setSelectedAQId(null); 
  };
  
  const handleDataChange = () => { setDataVersion(prev => prev + 1); };
  const handleNewAQRequest = () => { setShowCigModal(true); };

  const handleSelectAQ = async (id: string) => {
      setIsGlobalLoading(true);
      try {
          // Tenta di acquisire il lock
          let lockResult = await DataService.acquireLock(id, currentUser!.username);
          
          // --- AUTO-UNLOCK (AUTO-HEALING) ---
          // Se l'acquisizione fallisce MA l'utente bloccante sono IO (controllo case-insensitive e trim)
          // allora forziamo lo sblocco automatico e riproviamo.
          
          const locker = (lockResult.lockedBy || '').toLowerCase().trim();
          const me = (currentUser!.username || '').toLowerCase().trim();

          if (!lockResult.success && locker === me) {
              console.log(`[Auto-Unlock] Rilevato blocco fantasma di ${locker}. Eseguo sblocco automatico...`);
              
              // 1. Sblocco forzato
              await DataService.releaseLock(id, currentUser!.username);
              
              // 2. Riprovo ad acquisire immediatamente
              lockResult = await DataService.acquireLock(id, currentUser!.username);
          }
          // ----------------------------------

          if (lockResult.success) {
              setSelectedAQId(id);
              setLockInfo(null); 
          } else {
              // Se arrivo qui, il file è bloccato da UN ALTRO utente (non io)
              setLockInfo({ 
                  lockedBy: lockResult.lockedBy || 'Utente Sconosciuto', 
                  expiresAt: lockResult.expiresAt || '-',
                  aqId: id 
              });
          }
      } catch (e) {
          console.error("Lock Error", e);
          alert("Errore verifica lock file.");
      } finally {
          setIsGlobalLoading(false);
      }
  };

  const handleForceUnlock = async () => {
      if (!lockInfo || !currentUser) return;
      
      setIsGlobalLoading(true);
      try {
          // 1. Force Release
          await DataService.releaseLock(lockInfo.aqId, currentUser.username);
          // 2. Retry Acquire
          await handleSelectAQ(lockInfo.aqId);
      } catch (e) {
          console.error("Force unlock failed", e);
          alert("Impossibile forzare lo sblocco. Riprova.");
          setIsGlobalLoading(false);
      }
  };

  const handleBackToDashboard = () => {
      if (selectedAQId && currentUser) {
          DataService.releaseLock(selectedAQId, currentUser.username).catch(err => {
              console.warn("Background Lock Release failed:", err);
          });
      }
      setSelectedAQId(null);
      setDataVersion(prev => prev + 1);
  };

  const handleCreateAQWithCig = async (cig: string) => {
      setShowCigModal(false);
      setIsCreating(true);
      const newId = `AQ-${Date.now()}`;
      const emptyAQ: AccordoQuadro = {
        id: newId, tipo: 'Accordo Quadro', cig: cig, cup: '', oggetto: '', luogoEsecuzione: '', indirizzoIntervento: '', anno: new Date().getFullYear(), durataGiorni: 0, durataMesi: 0, stato: StatoCantiere.NON_INIZIATO, giorniSospensioneTotali: 0, giorniProrogaTotali: 0, isConfigLocked: false,
        stazioneAppaltante: { ente: '', rup: '', headerConfig: { allineamento: 'center', grassetto: true, dimensioneLogo: 80, coloreTesto: '#000000' } },
        ufficioDL: { direttoreLavori: '', hasDirettoreOperativo: false, hasIspettoreCantiere: false },
        sicurezza: { hasCse: false, cse: '' }, collaudo: { collaudatore: '', isInCorso: false },
        operatore: { ragioneSociale: '', sedeLegale: '', legaleRappresentante: '', piva: '' },
        datiAmministrativi: { numeroContratto: '', dataContratto: '', ribassoAsta: 0, determinaIndizione: '', determinaAggiudicazione: '', anticipazioneErogata: false, importoAnticipazione: 0, recuperoTotale: 0, importoMinimoSal: 0, prezzarioContrattuale: '' },
        quadroEconomico: { importoBaseGara: 0, importoManodopera: 0, importoSicurezza: 0, importoLavoriSoggettiRibasso: 0, importoContrattuale: 0, importoDuvri: 0, speseDiscarica: 0, calcoloIva: 0, aliquotaIva: 22, incentiviFunzioniTecniche: 0, contributioAnac: 0, imprevisti: 0, sommeDisposizioneTotale: 0, totaleComplessivo: 0, importoVariante: 0, hasVariante: false, speseTecniche: 0 } as any, 
        eventi: [], comunicazioni: [], ods: [], sals: [], varianti: []
      };
      
      await DataService.saveAQ(emptyAQ);
      await DataService.acquireLock(newId, currentUser!.username);
      
      handleDataChange();
      setSelectedAQId(newId);
      setIsCreating(false);
  };

  const renderContent = () => {
      if (!currentUser) return <div className="min-h-screen bg-slate-900 flex items-center justify-center print:hidden"><LoginModal onLoginSuccess={handleLoginSuccess} /></div>;
      
      if (lockInfo) {
          const isMe = lockInfo.lockedBy === currentUser.username;
          return (
            <LockedModal 
                lockedBy={lockInfo.lockedBy} 
                expiresAt={lockInfo.expiresAt} 
                onClose={() => setLockInfo(null)} 
                onForceUnlock={handleForceUnlock}
                isCurrentUser={isMe}
            />
          );
      }

      if (selectedAQId) return <AQWorkspace aqId={selectedAQId} currentUser={currentUser} onBack={handleBackToDashboard} onUpdateUser={setCurrentUser}/>;
      
      return (
        <Layout>
          <DashboardAQ currentUser={currentUser} onSelectAQ={handleSelectAQ} onEditAQ={() => {}} onNewAQ={handleNewAQRequest} onOpenSettings={() => setShowUserManagement(true)} onLogout={handleLogout} dataVersion={dataVersion} />
          {showCigModal && <CigEntryModal onClose={() => setShowCigModal(false)} onConfirm={handleCreateAQWithCig}/>}
          {showUserManagement && <UserManagementModal currentUser={currentUser} onClose={() => setShowUserManagement(false)} onUpdateUser={setCurrentUser} onDataChange={handleDataChange} />}
          {isCreating && <div className="fixed inset-0 z-[150] bg-white/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in duration-300 print:hidden"><div className="w-20 h-20 border-8 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mb-8"></div><h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">Creazione Workspace</h3><p className="text-slate-500 font-medium">Inizializzazione database per il nuovo CIG...</p></div>}
        </Layout>
      );
  };

  return (
    <>
      <MobileBlocker />
      <SyncStatusWidget />
      {isGlobalLoading && <GlobalLoader />}
      {renderContent()}
    </>
  );
};

export default App;
