
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Calculator, List, TrendingUp, Settings, Database, GitBranch, ShieldCheck, Menu, X as CloseIcon, Sparkles, Activity, AlertTriangle, Unlock, Lock, PlayCircle, Clock, CheckCircle2, Scale, Building, AlertOctagon, Edit3, Ban, Tag, Users, Briefcase, FileText, Landmark, AlertCircle, Wand2, UserCircle, Printer, Cloud, RefreshCw, Check } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, User, StatoDocumento, StatoVariante, TipoVerbale } from '../../types';
import { DataService } from '../../services/mockDataService';
import { formatCurrency, formatDate } from '../../constants';

// Importazione Moduli Feature-Based
import QEIniziale from './1-configurazione/QEIniziale';
import TabIdentificativi from '../../components/forms/accordo-quadro/TabIdentificativi'; 
import TabSoggetti from '../../components/forms/accordo-quadro/TabSoggetti';
import TabOperatore from '../../components/forms/accordo-quadro/TabOperatore';

import VerbaliManager from './2-avvio-tempi/VerbaliManager';
import TempiContrattuali from './2-avvio-tempi/TempiContrattuali';

import OrdiniServizioManager from './3-gestione-esecuzione/OrdiniServizioManager';
import ContabilitaManager from './3-gestione-esecuzione/contabilita/ContabilitaManager';
import VariantiManager from './3-gestione-esecuzione/VariantiManager';

import UltimazioneManager from './4-chiusura-lavori/UltimazioneManager';
import CREManager from './4-chiusura-lavori/CREManager';

import SmartImportModal from '../../components/shared/SmartImportModal';
import HeaderConfigModal from '../../components/shared/HeaderConfigModal';
import DocumentEditor from '../../components/shared/DocumentEditor';
import UserManagementModal from '../settings/UserManagementModal'; 

interface AQWorkspaceProps {
  aqId: string;
  currentUser: User;
  onBack: () => void;
  onUpdateUser: (user: User) => void;
}

type ViewSection = 'anagrafica' | 'ods' | 'contabilita' | 'varianti' | 'dati_temporali' | 'verbali' | 'ultimazione' | 'cre';
type AnagraficaSubSection = 'generali' | 'amministrativi' | 'soggetti' | 'operatore' | 'economico';

const AQWorkspace: React.FC<AQWorkspaceProps> = ({ aqId, currentUser, onBack, onUpdateUser }) => {
  const [aq, setAq] = useState<AccordoQuadro | null>(null);
  
  // AUTOSAVE LOGIC
  const lastSavedAq = useRef<string | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  const [activeSection, setActiveSection] = useState<ViewSection>('anagrafica');
  const [anagraficaSubSection, setAnagraficaSubSection] = useState<AnagraficaSubSection>('generali');
  
  const [showSmartImport, setShowSmartImport] = useState(false);
  const [showHeaderConfig, setShowHeaderConfig] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false); 
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLockConfirmModal, setShowLockConfirmModal] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [printContent, setPrintContent] = useState('');

  // 1. LOAD DATA ON MOUNT
  useEffect(() => { 
      const load = async () => {
          const data = await DataService.getAQById(aqId); 
          if (data) {
              setAq(data);
              lastSavedAq.current = JSON.stringify(data);
          }
      };
      load();
  }, [aqId]);

  // 2. HEARTBEAT LOCK (Ogni 2 minuti)
  useEffect(() => {
      const interval = setInterval(async () => {
          if (aq) {
              try {
                  await DataService.acquireLock(aq.id, currentUser.username);
                  console.debug("Heartbeat Lock refreshed");
              } catch (e) {
                  console.error("Failed to refresh lock", e);
              }
          }
      }, 120000); // 2 mins
      return () => clearInterval(interval);
  }, [aq?.id, currentUser.username]);

  // 3. AUTOSAVE LOGIC (Debounce)
  useEffect(() => {
      if (!aq) return;

      const currentString = JSON.stringify(aq);
      if (lastSavedAq.current && currentString !== lastSavedAq.current) {
          if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
          
          saveTimeoutRef.current = setTimeout(async () => {
              try {
                  // Silent save triggers global sync widget
                  await DataService.saveAQ(aq, true); 
                  lastSavedAq.current = currentString;
              } catch (e) {
                  console.error("Autosave Failed", e);
              }
          }, 2000); // 2 Seconds Debounce
      }
  }, [aq]);

  useEffect(() => {
      if (toastMsg) {
          const timer = setTimeout(() => setToastMsg(null), 2500); 
          return () => clearTimeout(timer);
      }
  }, [toastMsg]);

  // UPDATE HANDLER (Local State Only - Autosave handles the rest)
  const handleUpdate = (updatedAQ: AccordoQuadro) => {
      setAq(updatedAQ);
  };

  // Immediate Save (Bypassing debounce for critical actions, but STILL SILENT)
  const handleImmediateSave = async (updatedAQ: AccordoQuadro) => {
      setAq(updatedAQ);
      try {
          await DataService.saveAQ(updatedAQ, true); // SILENT = TRUE (Background)
          lastSavedAq.current = JSON.stringify(updatedAQ);
      } catch (e) {
          console.error("Immediate save failed", e);
      }
  };

  const handleSmartImport = async (importedData: Partial<AccordoQuadro>) => {
      if (!aq) return;
      if (importedData.cig) delete (importedData as any).cig;
      if (importedData.id) delete (importedData as any).id;
      if (importedData.stazioneAppaltante) {
          delete (importedData.stazioneAppaltante as any).ente;
          delete (importedData.stazioneAppaltante as any).logoUrl;
          delete (importedData.stazioneAppaltante as any).headerConfig;
      }

      const mergedAQ = { ...aq, ...importedData };
      if (importedData.stazioneAppaltante) mergedAQ.stazioneAppaltante = { ...aq.stazioneAppaltante, ...importedData.stazioneAppaltante };
      if (importedData.ufficioDL) mergedAQ.ufficioDL = { ...aq.ufficioDL, ...importedData.ufficioDL };
      if (importedData.datiAmministrativi) mergedAQ.datiAmministrativi = { ...aq.datiAmministrativi, ...importedData.datiAmministrativi };
      if (importedData.quadroEconomico) mergedAQ.quadroEconomico = { ...aq.quadroEconomico, ...importedData.quadroEconomico };
      if (importedData.operatore) mergedAQ.operatore = { ...aq.operatore, ...importedData.operatore };

      await handleImmediateSave(mergedAQ);
      setToastMsg("Dati importati con successo!");
  };

  const updateNested = (section: string, field: string, value: any) => {
      if(!aq) return;
      handleUpdate({ ...aq, [section]: { ...(aq as any)[section], [field]: value } });
  };
  const updateField = (field: string, value: any) => {
      if(!aq) return;
      handleUpdate({ ...aq, [field]: value });
  };
  const updateHeaderConfig = (field: string, value: any) => {
     if(!aq) return;
     handleUpdate({ ...aq, stazioneAppaltante: { ...aq.stazioneAppaltante, headerConfig: { ...aq.stazioneAppaltante.headerConfig, [field]: value } } });
  };

  const handleSafeBack = () => {
      if (aq && !aq.isConfigLocked && aq.stato !== StatoCantiere.NON_INIZIATO) {
          setToastMsg("⚠️ COMPLETA GLI STEP PRECEDENTI");
          return;
      }
      onBack();
  };

  const handlePrintGeneralData = () => {
      setPrintContent("...HTML..."); 
      setShowPrintPreview(true);
  };

  const getGroupedValidationErrors = () => {
      const errs: Record<AnagraficaSubSection, string[]> = { generali: [], amministrativi: [], soggetti: [], operatore: [], economico: [] };
      if (!aq) return errs;
      if (!aq.oggetto) errs.generali.push("Oggetto");
      if (!aq.luogoEsecuzione) errs.generali.push("Luogo");
      if ((aq.durataMesi || 0) === 0) errs.generali.push("Durata");
      if (!aq.datiAmministrativi?.categoriaSOA?.length) errs.generali.push("SOA");
      if (!aq.datiAmministrativi?.determinaAggiudicazione) errs.amministrativi.push("Det. Agg.");
      if (!aq.datiAmministrativi?.ribassoAsta) errs.amministrativi.push("Ribasso");
      if (!aq.stazioneAppaltante?.rup) errs.soggetti.push("RUP");
      if (!aq.operatore?.ragioneSociale) errs.operatore.push("Impresa");
      if ((aq.quadroEconomico?.importoContrattuale || 0) <= 0) errs.economico.push("Importo");
      return errs;
  };

  const validationGroups = getGroupedValidationErrors();
  const totalErrors = Object.values(validationGroups).reduce((acc, curr) => acc + curr.length, 0);
  const isValid = totalErrors === 0;

  const handleLockConfig = async () => {
      if (!aq) return;
      await handleImmediateSave({ ...aq, isConfigLocked: true });
      setShowLockConfirmModal(false);
      setToastMsg("CONFIGURAZIONE BLOCCATA");
  };

  const handleUnlockConfig = async () => {
      if (!aq) return;
      await handleImmediateSave({ ...aq, isConfigLocked: false });
      setShowUnlockModal(false);
      setToastMsg("CONFIGURAZIONE SBLOCCATA");
  };

  if (!aq) return <div className="p-20 text-center font-bold text-slate-400 uppercase tracking-widest">Caricamento Workspace...</div>;

  const isSetupComplete = aq.isConfigLocked === true;
  const isWorkStarted = aq.stato !== StatoCantiere.NON_INIZIATO;
  const isWorkEnded = aq.stato === StatoCantiere.ULTIMATO || aq.stato === StatoCantiere.CHIUSO;
  const isResetMode = !aq.isConfigLocked && aq.stato !== StatoCantiere.NON_INIZIATO;

  // --- STATS BADGES ---
  const verbaliCount = aq.eventi?.filter(e => e.statoDocumento === StatoDocumento.EMESSO).length || 0;
  const odsCount = aq.ods?.filter(o => o.numero > 0).length || 0;
  const salCount = aq.sals?.length || 0;
  const variantiCount = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA).length || 0;
  const ultimazioneCount = aq.eventi?.filter(e => e.tipo === TipoVerbale.ULTIMATO && e.statoDocumento === StatoDocumento.EMESSO).length || 0;
  const creCount = aq.cre?.stato === StatoDocumento.EMESSO ? 1 : 0;

  const handleNavClick = (id: ViewSection) => {
      if (isResetMode && id !== 'anagrafica') { setToastMsg("⚠️ COMPLETA LA MODIFICA DATI OBBLIGATORI"); return; }
      if (!isSetupComplete && id !== 'anagrafica') { setToastMsg("⚠️ SEZIONE BLOCCATA: COMPLETA I DATI GENERALI"); return; }
      setActiveSection(id);
      setMobileMenuOpen(false);
  };

  // NavItem & SubNavButton components (Keep as is)
  const NavItem = ({ id, label, icon: Icon, isSetup = false, disabled = false, isAi = false, badgeCount }: any) => (
    <button onClick={() => { if (!disabled) handleNavClick(id); }} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all font-bold text-xs uppercase tracking-wide relative group ${disabled ? 'text-slate-600 cursor-pointer hover:bg-white/5 opacity-60' : activeSection === id ? (isSetup ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-800 text-white shadow-md border border-slate-700') : (isSetup ? 'text-slate-300 hover:bg-white/5 hover:text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white')}`}><div className="relative"><Icon size={18} className={disabled ? 'text-slate-600' : (activeSection === id ? 'text-white' : 'text-slate-500 group-hover:text-white')} /></div><span className={`${!sidebarOpen && 'lg:hidden'} flex items-center gap-1.5`}>{label}{isAi && <Sparkles size={10} className="text-purple-400 animate-pulse"/>}</span>{badgeCount > 0 && (<span className="ml-auto bg-slate-800 text-slate-400 border border-slate-700 text-[9px] font-bold px-1.5 py-0.5 rounded-md min-w-[20px] text-center shadow-sm">{badgeCount}</span>)}{disabled && !badgeCount && sidebarOpen && <Lock size={12} className="ml-auto text-slate-700 opacity-50" />}</button>
  );

  const SubNavButton = ({ id, label, icon: Icon, errorCount, colorScheme }: any) => {
      const isActive = anagraficaSubSection === id;
      const colors: any = { blue: "from-blue-500 to-indigo-600", purple: "from-violet-500 to-purple-600", teal: "from-teal-400 to-emerald-600", amber: "from-amber-400 to-orange-600", rose: "from-rose-500 to-pink-600" };
      return ( <button onClick={() => setAnagraficaSubSection(id)} className={`group px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase transition-all duration-300 flex flex-col items-center justify-center gap-1.5 min-w-[5.5rem] relative border ${isActive ? `bg-gradient-to-br ${colors[colorScheme]} text-white shadow-lg -translate-y-1` : `bg-slate-900/50 border-transparent text-slate-500 hover:bg-slate-800`}`}><div className="relative"><Icon size={20} className={`transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`}/>{!aq.isConfigLocked && errorCount > 0 && (<span className="absolute -top-2 -right-2 w-4 h-4 bg-red-500 text-white text-[9px] flex items-center justify-center rounded-full border-2 border-slate-900 shadow-sm animate-bounce z-10">{errorCount}</span>)}</div><span className="leading-none tracking-wide">{label}</span></button> );
  };

  const currentSectionErrors = validationGroups[anagraficaSubSection];
  const isTimeline = activeSection === 'dati_temporali';
  const isAnagrafica = activeSection === 'anagrafica';

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden relative font-sans">
        
        {/* SIDEBAR */}
        <aside className={`fixed lg:relative inset-y-0 left-0 z-[70] ${sidebarOpen ? 'w-72' : 'w-20'} ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} bg-slate-900 text-white flex flex-col border-r border-slate-900 transition-all duration-300`}>
            {/* ... Keep Sidebar Content as is ... */}
            <div className="p-4 flex justify-between items-center">
                <div className="flex items-center gap-3 w-full overflow-hidden">
                    <button onClick={handleSafeBack} className={`p-2 rounded-lg transition-all ${isResetMode ? 'bg-red-900/30 text-red-500 cursor-not-allowed' : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white'}`}>{isResetMode ? <Ban size={16}/> : <ArrowLeft size={16}/>}</button>
                    {(sidebarOpen || mobileMenuOpen) && <div className="flex items-center gap-2"><span className="text-[10px] text-slate-500 font-bold uppercase">CIG:</span><span className="text-sm font-mono font-bold">{aq.cig}</span></div>}
                </div>
                <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-2"><CloseIcon size={20} /></button>
            </div>
            
            <nav className="flex-1 px-4 overflow-y-auto custom-scrollbar pb-6 space-y-1 mt-1">
                <div className="bg-slate-900/50 border border-slate-800 p-3 rounded-2xl mb-4 relative overflow-hidden">
                    {(sidebarOpen || mobileMenuOpen) && <div className="flex items-center gap-2 mb-2 px-1"><Settings size={12} className="text-blue-400"/><span className="text-[10px] font-black text-blue-400 uppercase">Configurazione</span></div>}
                    <div className="flex flex-col gap-1">
                        <NavItem id="anagrafica" label="Dati Generali" icon={Database} isSetup={true} />
                    </div>
                </div>
                <div className="h-px bg-slate-800 mx-2 my-2"></div>
                <NavItem id="dati_temporali" label="Timeline" icon={Clock} disabled={!isSetupComplete} />
                <NavItem id="verbali" label="Verbali" icon={PlayCircle} disabled={!isSetupComplete} badgeCount={verbaliCount} />
                <div className="h-px bg-slate-800 mx-2 my-2"></div>
                <NavItem id="ods" label="Ordini di Servizio" icon={List} disabled={!isWorkStarted} badgeCount={odsCount} />
                <NavItem id="contabilita" label="Contabilità" icon={TrendingUp} disabled={!isWorkStarted} badgeCount={salCount} />
                <NavItem id="varianti" label="Varianti" icon={GitBranch} disabled={!isWorkStarted} badgeCount={variantiCount} />
                <div className="h-px bg-slate-800 mx-2 my-2"></div>
                <NavItem id="ultimazione" label="Ultimazione" icon={CheckCircle2} disabled={!isWorkStarted} badgeCount={ultimazioneCount} />
                <NavItem id="cre" label="C.R.E." icon={ShieldCheck} disabled={!isWorkEnded} badgeCount={creCount} />
            </nav>

            <div className="p-4 border-t border-slate-900 bg-slate-900 flex flex-col gap-3">
                {aq.datiAmministrativi?.categoriaSOA && (sidebarOpen || mobileMenuOpen) && (
                    <div className="flex flex-wrap gap-1 px-1">
                         {Array.isArray(aq.datiAmministrativi.categoriaSOA) && aq.datiAmministrativi.categoriaSOA.map(cat => (<span key={cat} className="bg-amber-500/20 text-amber-400 text-[9px] px-2 py-0.5 rounded font-black border border-amber-500/20">{cat}</span>))}
                    </div>
                )}
                {(sidebarOpen || mobileMenuOpen) && (
                    <div onClick={() => setShowUserManagement(true)} className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 cursor-pointer hover:bg-slate-800 transition-colors">
                        <div className="p-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg"><UserCircle size={16}/></div>
                        <div className="overflow-hidden"><p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Utente</p><p className="text-xs font-bold truncate">{currentUser.displayName || currentUser.username}</p></div>
                    </div>
                )}
                <button onClick={() => setShowHeaderConfig(true)} className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-900 text-slate-400 hover:text-white transition-all"><div className="flex items-center gap-3"><Building size={16}/><span className="text-xs font-bold uppercase">Intestazione</span></div></button>
            </div>
        </aside>

        <main className={`flex-1 flex flex-col min-w-0 ${isTimeline ? 'relative bg-slate-900 overflow-hidden' : `overflow-y-auto p-4 md:p-8 custom-scrollbar bg-slate-50/50 ${isAnagrafica ? 'pb-48' : 'pb-8'}`}`}>
            {!isTimeline && (<button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 bg-white rounded-lg border border-slate-200 mb-4 w-fit"><Menu size={20}/></button>)}
            {isTimeline && (<button onClick={() => setMobileMenuOpen(true)} className="lg:hidden absolute top-4 left-4 z-50 p-2 bg-slate-800 text-white rounded-lg border border-slate-700 shadow-lg"><Menu size={20}/></button>)}

            <div className={`w-full mx-auto ${isTimeline ? 'h-full' : ''}`}>
                {activeSection === 'anagrafica' && (
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {anagraficaSubSection === 'generali' && <TabIdentificativi activeTab="generali" formData={aq} updateField={updateField} updateNested={updateNested} />}
                        {anagraficaSubSection === 'amministrativi' && <TabIdentificativi activeTab="amministrativi" formData={aq} updateField={updateField} updateNested={updateNested} />}
                        {anagraficaSubSection === 'soggetti' && <TabSoggetti formData={aq} updateNested={updateNested} updateHeaderConfig={updateHeaderConfig} />}
                        {anagraficaSubSection === 'operatore' && <TabOperatore formData={aq} updateNested={updateNested} />}
                        {anagraficaSubSection === 'economico' && (<div className={aq.isConfigLocked ? 'opacity-80 pointer-events-none grayscale-[0.3]' : ''}><QEIniziale aq={aq} onUpdate={handleUpdate} /></div>)}
                    </div>
                )}
                {activeSection === 'verbali' && <VerbaliManager aq={aq} currentUser={currentUser} onUpdate={handleImmediateSave} />}
                {activeSection === 'dati_temporali' && <TempiContrattuali aq={aq} />}
                {activeSection === 'ods' && <OrdiniServizioManager aq={aq} onUpdate={handleImmediateSave} currentUser={currentUser} />}
                {activeSection === 'contabilita' && <ContabilitaManager aq={aq} onUpdate={handleImmediateSave} />}
                {activeSection === 'varianti' && <VariantiManager aq={aq} onUpdate={handleImmediateSave} currentUser={currentUser} />}
                {activeSection === 'ultimazione' && <UltimazioneManager aq={aq} onUpdate={handleImmediateSave} />}
                {activeSection === 'cre' && <CREManager aq={aq} onUpdate={handleImmediateSave} onExit={handleSafeBack} currentUser={currentUser} />}
            </div>
        </main>

        {activeSection === 'anagrafica' && (
            <div className="fixed bottom-0 lg:left-72 left-0 right-0 z-[60] bg-slate-900/80 backdrop-blur-xl border-t border-white/10 p-4 pb-safe shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] transition-all duration-300">
                {!aq.isConfigLocked && currentSectionErrors.length > 0 && (<div className="absolute -top-12 left-1/2 -translate-x-1/2 pointer-events-none animate-in slide-in-from-bottom-2 fade-in z-[70] w-full flex justify-center"><div className="bg-amber-100/90 backdrop-blur-md border border-amber-200 text-amber-800 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-wide flex items-center gap-2 shadow-lg"><AlertCircle size={14} className="animate-pulse text-amber-600"/><span className="truncate max-w-[250px] md:max-w-md">Mancano: {currentSectionErrors.join(', ')}</span></div></div>)}
                <div className="flex flex-col md:flex-row items-center justify-between gap-3 max-w-[1600px] mx-auto w-full">
                    <div className="flex items-center gap-3 overflow-x-auto no-scrollbar w-full md:w-auto justify-center md:justify-start py-1">
                        <SubNavButton id="generali" label="Generali" icon={FileText} errorCount={validationGroups.generali.length} colorScheme="blue" />
                        <SubNavButton id="amministrativi" label="Atti" icon={Landmark} errorCount={validationGroups.amministrativi.length} colorScheme="purple" />
                        <SubNavButton id="soggetti" label="Soggetti" icon={Users} errorCount={validationGroups.soggetti.length} colorScheme="teal" />
                        <SubNavButton id="operatore" label="Impresa" icon={Briefcase} errorCount={validationGroups.operatore.length} colorScheme="amber" />
                        <SubNavButton id="economico" label="QE Start" icon={Calculator} errorCount={validationGroups.economico.length} colorScheme="rose" />
                        {!aq.isConfigLocked && (<><div className="w-px h-8 bg-slate-700/50 mx-1"></div><button onClick={() => setShowSmartImport(true)} className="group px-3 py-2 rounded-2xl bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:border-purple-500/50 hover:bg-slate-700/80 transition-all flex flex-col items-center justify-center gap-1 min-w-[4rem]" title="Import AI"><Wand2 size={18} className="group-hover:text-purple-400 animate-pulse"/><span className="text-[9px] font-black uppercase tracking-wide leading-none group-hover:text-purple-200">Import AI</span></button></>)}
                    </div>
                    <div className="w-full md:w-auto flex justify-center md:justify-end gap-3">
                        {aq.isConfigLocked && (<button onClick={handlePrintGeneralData} className="bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 px-6 py-3.5 rounded-2xl font-bold uppercase text-[10px] shadow-sm flex items-center justify-center gap-2 transition-all"><Printer size={16}/> Stampa Scheda</button>)}
                        {!aq.isConfigLocked && isValid && (<button onClick={() => setShowLockConfirmModal(true)} className="w-full md:w-auto bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white px-8 py-3.5 rounded-2xl font-black uppercase text-xs shadow-[0_0_20px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2 transition-all hover:scale-[1.02] border border-emerald-400/20"><ShieldCheck size={18}/> {isResetMode ? "CONFERMA E RIATTIVA" : "ATTIVA CANTIERE"}</button>)}
                        {aq.isConfigLocked && (<button onClick={() => setShowUnlockModal(true)} className="w-full md:w-auto bg-slate-800/80 backdrop-blur text-red-400 hover:text-white hover:bg-red-900/80 px-6 py-3.5 rounded-2xl font-bold uppercase text-[10px] flex items-center justify-center gap-2 border border-red-900/30 transition-all"><Unlock size={14}/> Sblocca Config</button>)}
                    </div>
                </div>
            </div>
        )}

        {/* ... MODALS (Keep existing ones) ... */}
        {toastMsg && (
            <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[9999] pointer-events-none">
                <div className="bg-slate-900/95 text-white px-8 py-6 rounded-2xl shadow-2xl flex flex-col items-center justify-center text-center animate-in zoom-in fade-in duration-300 border border-white/10 backdrop-blur-xl">
                    <AlertTriangle size={40} className="mb-4 text-amber-400 animate-pulse"/>
                    <span className="text-base font-black uppercase tracking-widest">{toastMsg}</span>
                </div>
            </div>
        )}
        {showLockConfirmModal && (<div className="absolute inset-0 z-[200] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"><div className="bg-white max-w-lg w-full rounded-[2.5rem] p-10 shadow-2xl border-4 border-emerald-50 relative overflow-hidden animate-in zoom-in-95"><div className="absolute top-0 left-0 right-0 h-2 bg-emerald-500"></div><div className="flex items-center gap-3 text-emerald-700 mb-6"><div className="p-3 bg-emerald-100 rounded-2xl"><ShieldCheck size={32}/></div><h3 className="text-2xl font-black uppercase tracking-tight leading-none">Attivazione Cantiere</h3></div><div className="space-y-6 mb-8"><div className="bg-slate-50 p-4 rounded-2xl border border-slate-100"><p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Cosa succede ora:</p><ul className="space-y-3"><li className="flex items-start gap-3 text-sm text-slate-700"><Lock className="text-red-500 shrink-0 mt-0.5" size={16}/><span><strong>Dati Identificativi e Quadro Economico</strong> verranno bloccati.</span></li><li className="flex items-start gap-3 text-sm text-slate-700"><Unlock className="text-emerald-600 shrink-0 mt-0.5" size={16}/><span>Si attiveranno le sezioni <strong>Verbali, OdS e Contabilità</strong>.</span></li></ul></div><p className="text-center text-sm font-medium text-slate-500">Confermi che tutti los dati inseriti sono corretti e definitivi?</p></div><div className="flex gap-4"><button onClick={() => setShowLockConfirmModal(false)} className="flex-1 py-4 text-slate-500 font-bold hover:bg-slate-50 rounded-2xl transition-colors uppercase text-xs tracking-wider">Annulla</button><button onClick={handleLockConfig} className="flex-[1.5] py-4 bg-emerald-600 text-white font-black rounded-2xl shadow-xl hover:bg-emerald-700 transition-all uppercase text-xs tracking-wider flex items-center justify-center gap-2"><CheckCircle2 size={18}/> Conferma e Attiva</button></div></div></div>)}
        {showUnlockModal && (<div className="absolute inset-0 z-[200] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"><div className="bg-white max-w-md w-full rounded-[2rem] p-8 shadow-2xl border-2 border-red-100 animate-in shake"><div className="flex items-center gap-3 text-red-600 mb-4"><AlertTriangle size={32}/><h3 className="text-xl font-black uppercase">Attenzione</h3></div><p className="text-slate-600 mb-6 leading-relaxed">Sbloccare la configurazione mentre il cantiere è attivo è <strong>altamente rischioso</strong>.<br/><br/>Se modifichi il Quadro Economico o i Soggetti dopo aver emesso Ordini di Servizio o SAL, potresti corrompere i calcoli contabili.</p><div className="flex gap-3"><button onClick={() => setShowUnlockModal(false)} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl">Annulla</button><button onClick={handleUnlockConfig} className="flex-1 py-3 bg-red-600 text-white font-black rounded-xl hover:bg-red-700 shadow-lg">Sblocca Comunque</button></div></div></div>)}
        {showSmartImport && <SmartImportModal onClose={() => setShowSmartImport(false)} onImport={handleSmartImport} />}
        {showHeaderConfig && aq && <HeaderConfigModal aq={aq} onClose={() => setShowHeaderConfig(false)} updateNested={updateNested} updateHeaderConfig={updateHeaderConfig} />}
        {showPrintPreview && (
            <DocumentEditor
                title="Scheda Riepilogativa Cantiere"
                initialContent={printContent}
                onClose={() => setShowPrintPreview(false)}
                onSave={() => setShowPrintPreview(false)} 
                initialStatus={undefined}
                isReport={true} 
                printHeaderData={aq?.stazioneAppaltante}
                userAssets={{ signature: currentUser.signature, stamp: currentUser.stamp }} 
                currentUsername={currentUser.username} 
            />
        )}
        
        {showUserManagement && (
            <UserManagementModal
                key={`${currentUser.username}-${Date.now()}`} 
                currentUser={currentUser}
                onClose={() => setShowUserManagement(false)}
                onUpdateUser={(user) => {
                    onUpdateUser(user);
                }}
            />
        )}
    </div>
  );
};

export default AQWorkspace;
