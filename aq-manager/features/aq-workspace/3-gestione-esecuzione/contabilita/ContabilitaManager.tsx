
import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AccordoQuadro, StatoOdS, SAL, StatoCantiere, StatoVariante } from '../../../../types';
import { DataService } from '../../../../services/mockDataService';
import SalWizardModal from './modals/SalWizardModal';
import { Wallet, History, BarChart3, Plus, ArrowRight, PenLine, Save, X, Lock, AlertTriangle, ShieldAlert, Trash2, Ban, Scale, Info, PieChart } from 'lucide-react';
import { formatCurrency } from '../../../../constants';

// Import Tabs
import NuovoSalTab from './tabs/NuovoSalTab';
import StoricoPagamentiTab from './tabs/StoricoPagamentiTab';
import QELiveTab from './tabs/QELiveTab';

interface ContabilitaManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
}

type TabType = 'NUOVO_SAL' | 'STORICO' | 'QE_LIVE';

const ContabilitaManager: React.FC<ContabilitaManagerProps> = ({ aq, onUpdate }) => {
  const [activeTab, setActiveTab] = useState<TabType>('NUOVO_SAL');
  const [isSalWizardOpen, setIsSalWizardOpen] = useState(false);
  
  // EDIT MODE STATES
  const [isEditingHistory, setIsEditingHistory] = useState(false);
  const [pendingAq, setPendingAq] = useState<AccordoQuadro | null>(null);
  const [alertModal, setAlertModal] = useState<{ isOpen: boolean, type: 'ENTER' | 'SAVE', onConfirm: () => void } | null>(null);
  const [emptySalWarning, setEmptySalWarning] = useState<{ salId: string, isFinal?: boolean } | null>(null);
  const [blockingAlert, setBlockingAlert] = useState<{ title: string, message: string } | null>(null);
  const [confirmationModal, setConfirmationModal] = useState<{
      isOpen: boolean;
      title: string;
      message: string;
      confirmLabel: string;
      confirmClass: string;
      onConfirm: () => void;
  } | null>(null);

  // LOGICA BLOCCO ULTIMAZIONE E STATO FINALE
  const isExecutionLocked = aq.stato === StatoCantiere.ULTIMATO || aq.stato === StatoCantiere.CHIUSO;
  const hasFinalState = aq.sals.some(s => s.isContoFinale);
  const isLocked = isExecutionLocked || hasFinalState;

  // Riferimento dati: Se in edit mode usa pendingAq, altrimenti aq reale
  const currentData = isEditingHistory && pendingAq ? pendingAq : aq;

  // Verifica se è possibile creare SAL
  const pendingValuedOds = currentData.ods.filter((o) => 
        o.stato === StatoOdS.EMESSO && 
        !o.salRiferimento && 
        o.importoNetto > 0
  );
  const pendingAmount = pendingValuedOds.reduce((acc, o) => acc + o.importoNetto, 0);
  
  // Controllo Soglia Minima SAL
  const importoMinimoSal = currentData.datiAmministrativi?.importoMinimoSal || 0;
  const isThresholdMet = importoMinimoSal > 0 ? pendingAmount >= importoMinimoSal : true;
  const missingForThreshold = Math.max(0, importoMinimoSal - pendingAmount);
  const percentReached = importoMinimoSal > 0 ? Math.min(100, (pendingAmount / importoMinimoSal) * 100) : 100;

  // NOTA: Se siamo in stato ULTIMATO, possiamo creare solo STATO FINALE (gestito nel Wizard)
  const canCreateSal = (pendingValuedOds.length > 0 && isThresholdMet && !hasFinalState) || (isExecutionLocked && !hasFinalState);

  // --- STATS CALCULATION FOR FOOTER ---
  // 1. Totale Certificato (Soldi pagati via SAL)
  const totalCertified = currentData.sals.reduce((acc, s) => acc + s.importoCertificato, 0);
  const totalSalNetto = currentData.sals.reduce((acc, s) => acc + s.importoNetto, 0);
  
  // 2. Totale Eseguito (Include SAL + OdS Pendenti) - Per QE Live
  const totalExecuted = totalSalNetto + pendingAmount;
  
  // 3. Percentuale sul contratto (Logica: Ultima Variante Approvata o QE Iniziale)
  const approvedVariants = currentData.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
  const latestVariant = approvedVariants.length > 0 
      ? [...approvedVariants].sort((a, b) => b.numero - a.numero)[0] 
      : null;

  const contractAmount = latestVariant 
      ? latestVariant.quadroEconomicoPost.importoContrattuale 
      : (currentData.quadroEconomico.importoContrattuale || 1);

  const percentageExecuted = Math.min(100, (totalExecuted / contractAmount) * 100);

  // --- ACTIONS STANDARD ---
  const handleUpdateOdS = async (updatedOdS: any) => {
      // Se bloccato, non permette update
      if (isLocked && !isExecutionLocked) return; // Permette update solo se non c'è stato finale
      if (hasFinalState) return;

      const updatedList = aq.ods.map(o => o.id === updatedOdS.id ? updatedOdS : o);
      const updatedAQ = { ...aq, ods: updatedList };
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
  };

  const handleSalCreated = async (newSal: any, odsIds: string[]) => {
      const updatedOdsList = aq.ods.map(o => 
          odsIds.includes(o.id) 
          ? { ...o, stato: StatoOdS.COMPLETATO, salRiferimento: newSal.id } 
          : o
      );
      const newTotalRecovery = (aq.datiAmministrativi.recuperoTotale || 0) + (newSal.recuperoAnticipazione || 0);
      const updatedAQ = {
          ...aq,
          ods: updatedOdsList,
          sals: [...aq.sals, newSal],
          datiAmministrativi: { ...aq.datiAmministrativi, recuperoTotale: newTotalRecovery }
      };
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
      setIsSalWizardOpen(false);
      setActiveTab('STORICO');
  };

  // --- HISTORY EDIT MODE LOGIC ---

  const enterEditMode = () => {
      // Se c'è stato finale, si può entrare in edit SOLO se non è bloccato da CRE (che è livello superiore)
      if (aq.cre) return; // Se CRE esiste, tutto bloccato.

      setAlertModal({
          isOpen: true,
          type: 'ENTER',
          onConfirm: () => {
              setPendingAq(JSON.parse(JSON.stringify(aq))); // Deep copy
              setIsEditingHistory(true);
              setAlertModal(null);
          }
      });
  };

  const cancelEditMode = () => {
      setIsEditingHistory(false);
      setPendingAq(null);
      setEmptySalWarning(null);
  };

  const requestSaveHistory = () => {
      setAlertModal({
          isOpen: true,
          type: 'SAVE',
          onConfirm: async () => {
              if (pendingAq) {
                  // SILENT SAVE
                  await DataService.saveAQ(pendingAq, true);
                  onUpdate(pendingAq);
              }
              setIsEditingHistory(false);
              setPendingAq(null);
              setAlertModal(null);
          }
      });
  };

  // Funzione unificata per eliminare un SAL
  const handleDeleteSal = (salId: string, bypassChecks = false) => {
      if (!pendingAq) return;
      
      const salToDelete = pendingAq.sals.find(s => s.id === salId);
      if (!salToDelete) return;

      // CHECK LIFO: Verifica che sia l'ultimo SAL (Bloccante)
      const maxSalNumber = pendingAq.sals.length > 0 ? Math.max(...pendingAq.sals.map(s => s.numero)) : 0;
      
      if (salToDelete.numero < maxSalNumber) {
          setBlockingAlert({
              title: "Violazione Sequenza Contabile",
              message: `Non è possibile eliminare il SAL n. ${salToDelete.numero} perché esistono SAL successivi.\n\nPer mantenere la coerenza contabile, devi eliminare i SAL in ordine inverso (partendo dal n. ${maxSalNumber}).`
          });
          return;
      }

      // CHECK ULTIMAZIONE (Warning - Confirmable)
      // Se i lavori sono ultimati (Stato ULTIMATO o dataUltimazioneLavori presente)
      const isWorkCompleted = pendingAq.stato === StatoCantiere.ULTIMATO || !!pendingAq.dataUltimazioneLavori;
      
      if (isWorkCompleted && !bypassChecks) {
          setConfirmationModal({
              isOpen: true,
              title: "Attenzione: Lavori Ultimati",
              message: "I lavori risultano già ultimati (Verbale di Ultimazione emesso).\n\nModificare la contabilità in questa fase è rischioso e potrebbe richiedere la rettifica degli atti successivi.\n\nVuoi procedere comunque con l'eliminazione del SAL?",
              confirmLabel: "Procedi Comunque",
              confirmClass: "bg-amber-500 hover:bg-amber-600 shadow-amber-200 text-white",
              onConfirm: () => {
                  setConfirmationModal(null);
                  handleDeleteSal(salId, true); // Riapre la chiamata bypassando il check
              }
          });
          return;
      }

      const updatedOds = pendingAq.ods.map(o => 
          salToDelete.odsInclusi.includes(o.id) 
          ? { ...o, stato: StatoOdS.EMESSO, salRiferimento: undefined } 
          : o
      );

      const updatedSals = pendingAq.sals.filter(s => s.id !== salId);
      const recalculatedRecuperoTotale = updatedSals.reduce((acc, s) => acc + (s.recuperoAnticipazione || 0), 0);

      setPendingAq({
          ...pendingAq,
          ods: updatedOds,
          sals: updatedSals,
          datiAmministrativi: { ...pendingAq.datiAmministrativi, recuperoTotale: recalculatedRecuperoTotale }
      });
      
      setEmptySalWarning(null);
  };

  const handleRequestRemoveOds = (salId: string, odsId: string) => {
      if (!pendingAq) return;
      const sal = pendingAq.sals.find(s => s.id === salId);
      if (!sal) return;

      if (sal.odsInclusi.length === 1 && sal.odsInclusi[0] === odsId) {
          setEmptySalWarning({ salId, isFinal: sal.isContoFinale });
          return;
      }
      executeOdsRemoval(salId, odsId);
  };

  const executeOdsRemoval = (salId: string, odsId: string) => {
      if (!pendingAq) return;

      const salIndex = pendingAq.sals.findIndex(s => s.id === salId);
      const odsIndex = pendingAq.ods.findIndex(o => o.id === odsId);
      
      if (salIndex === -1 || odsIndex === -1) return;

      const targetSal = { ...pendingAq.sals[salIndex] };
      const targetOds = { ...pendingAq.ods[odsIndex] };

      const recoveryRatio = targetSal.importoNetto > 0 ? (targetSal.recuperoAnticipazione / targetSal.importoNetto) : 0;

      targetSal.odsInclusi = targetSal.odsInclusi.filter(id => id !== odsId);
      targetSal.importoLordo -= targetOds.importoLordo;
      targetSal.importoNetto -= targetOds.importoNetto;
      
      const deltaRitenuta = targetOds.importoNetto * 0.005;
      targetSal.ritenutaGaranzia -= deltaRitenuta;
      
      const deltaRecupero = targetOds.importoNetto * recoveryRatio; 
      targetSal.recuperoAnticipazione = Math.max(0, targetSal.recuperoAnticipazione - deltaRecupero);

      const totalAccessori = targetSal.oneriAccessori ? targetSal.oneriAccessori.reduce((a, b) => a + b.importo, 0) : 0;
      targetSal.importoCertificato = targetSal.importoNetto - targetSal.ritenutaGaranzia - targetSal.recuperoAnticipazione + totalAccessori;

      const updatedSals = [...pendingAq.sals];
      updatedSals[salIndex] = targetSal;

      const updatedOds = [...pendingAq.ods];
      updatedOds[odsIndex] = { ...targetOds, stato: StatoOdS.EMESSO, salRiferimento: undefined };

      const recalculatedRecuperoTotale = updatedSals.reduce((acc, s) => acc + (s.recuperoAnticipazione || 0), 0);

      setPendingAq({
          ...pendingAq,
          sals: updatedSals,
          ods: updatedOds,
          datiAmministrativi: { ...pendingAq.datiAmministrativi, recuperoTotale: recalculatedRecuperoTotale }
      });
  };

  const NavButton = ({ active, onClick, icon: Icon, label, colorScheme, disabled }: any) => {
      const colors: any = {
          emerald: "from-emerald-500 to-teal-600 shadow-emerald-500/30 border-emerald-400/20",
          violet: "from-violet-500 to-purple-600 shadow-purple-500/30 border-purple-400/20",
          sky: "from-sky-500 to-blue-600 shadow-sky-500/30 border-sky-400/20"
      };

      return (
          <button 
              onClick={() => !disabled && onClick()} 
              disabled={disabled}
              className={`group px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase transition-all duration-300 flex flex-col items-center justify-center gap-1.5 min-w-[5.5rem] relative border z-10
              ${active 
                  ? `bg-gradient-to-br ${colors[colorScheme]} text-white shadow-lg -translate-y-1` 
                  : disabled 
                    ? 'bg-slate-900/30 border-transparent text-slate-600 cursor-not-allowed opacity-50'
                    : `bg-slate-900/50 border-transparent text-slate-500 hover:bg-slate-800 hover:text-${colorScheme === 'emerald' ? 'emerald-400' : (colorScheme === 'violet' ? 'violet-400' : 'sky-400')}`}`}
          >
              <div className="relative">
                  {disabled && <div className="absolute -top-2 -right-2 bg-slate-800 rounded-full p-0.5"><Lock size={10} className="text-slate-500"/></div>}
                  <Icon size={20} className={`transition-transform duration-300 ${active ? 'scale-110' : 'group-hover:scale-110'}`}/>
              </div>
              <span className="leading-none tracking-wide">{label}</span>
          </button>
      );
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 pb-24 relative">
        
        {/* BANNER BLOCCO ULTIMAZIONE (Se esiste stato finale, mostralo qui per contesto) */}
        {hasFinalState && !isEditingHistory && activeTab !== 'STORICO' && (
            <div className="bg-red-900/90 text-white p-4 rounded-2xl shadow-lg border border-red-500/30 flex items-center justify-between mb-4 sticky top-2 z-50 backdrop-blur-md">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-full"><Lock size={20}/></div>
                    <div>
                        <h4 className="font-bold uppercase text-xs tracking-wider">Stato Finale Emesso</h4>
                        <p className="text-[10px] opacity-80">Contabilità chiusa.</p>
                    </div>
                </div>
            </div>
        )}

        {/* TAB CONTENT */}
        <div className="min-h-[500px]">
            {activeTab === 'NUOVO_SAL' && (
                <NuovoSalTab 
                    aq={currentData} 
                    onUpdateOdS={handleUpdateOdS} 
                    onOpenWizard={() => { if(canCreateSal) setIsSalWizardOpen(true); }}
                />
            )}

            {activeTab === 'STORICO' && (
                <StoricoPagamentiTab 
                    sals={currentData.sals || []} 
                    allOds={currentData.ods || []}
                    isEditing={isEditingHistory}
                    onRemoveSal={(id) => handleDeleteSal(id)}
                    onRemoveOds={handleRequestRemoveOds}
                    datiAmministrativi={currentData.datiAmministrativi}
                />
            )}

            {activeTab === 'QE_LIVE' && (
                <QELiveTab aq={currentData} />
            )}
        </div>

        {/* --- FIXED BOTTOM BAR (FOOTER) --- */}
        <div className={`fixed bottom-0 lg:left-72 left-0 right-0 z-[60] backdrop-blur-xl border-t p-4 pb-safe shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] transition-all duration-300 ${isEditingHistory ? 'bg-red-950/90 border-red-900/50' : 'bg-slate-900/80 border-white/10'}`}>
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 max-w-[1600px] mx-auto w-full">
                
                {/* LEFT: NAV TABS */}
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar w-full md:w-auto justify-center md:justify-start py-1">
                    <NavButton 
                        active={activeTab === 'NUOVO_SAL'} 
                        onClick={() => setActiveTab('NUOVO_SAL')} 
                        icon={Wallet} 
                        label="Nuovo SAL" 
                        colorScheme="emerald" 
                        disabled={isEditingHistory} 
                    />
                    <NavButton 
                        active={activeTab === 'STORICO'} 
                        onClick={() => setActiveTab('STORICO')} 
                        icon={History} 
                        label="Storico" 
                        colorScheme="violet" 
                        disabled={isEditingHistory && activeTab !== 'STORICO'} 
                    />
                    <NavButton 
                        active={activeTab === 'QE_LIVE'} 
                        onClick={() => setActiveTab('QE_LIVE')} 
                        icon={BarChart3} 
                        label="QE Live" 
                        colorScheme="sky" 
                        disabled={isEditingHistory} 
                    />
                </div>

                {/* RIGHT: CONTEXTUAL ACTIONS & STATS */}
                <div className="w-full md:w-auto flex justify-center md:justify-end gap-3 flex-1 items-center">
                    
                    {/* CASE 1: NUOVO SAL TAB */}
                    {!isEditingHistory && activeTab === 'NUOVO_SAL' && (
                        <div className="w-full md:w-auto flex flex-1 md:flex-none justify-end">
                            {!canCreateSal ? (
                                <div className="flex items-center gap-3 bg-slate-800 rounded-xl p-2 pr-4 border border-slate-700 w-full md:w-auto">
                                    <div className="bg-slate-700/50 p-2 rounded-lg text-slate-500">
                                        <Lock size={18}/>
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1 justify-between md:justify-start">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase">Soglia {formatCurrency(importoMinimoSal)}</span>
                                            <span className="text-[10px] font-mono text-amber-500">{percentReached.toFixed(0)}%</span>
                                        </div>
                                        <div className="w-full md:w-32 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                            <div className="h-full bg-amber-500 transition-all duration-500" style={{ width: `${percentReached}%` }}></div>
                                        </div>
                                    </div>
                                    <div className="text-right pl-2 border-l border-slate-700 hidden md:block">
                                        <p className="text-[9px] text-slate-400 font-bold uppercase">Mancano</p>
                                        <p className="text-xs font-black text-amber-500">{formatCurrency(missingForThreshold)}</p>
                                    </div>
                                </div>
                            ) : (
                                <button 
                                    onClick={() => setIsSalWizardOpen(true)}
                                    className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2.5 rounded-xl font-black uppercase text-xs shadow-lg shadow-emerald-900/20 flex items-center justify-between md:justify-center gap-3 transition-all hover:scale-105 border border-emerald-500/50"
                                >
                                    <div className="flex flex-col items-start leading-none">
                                        <span className="text-[9px] opacity-80 font-bold text-emerald-100">Totale {formatCurrency(pendingAmount)}</span>
                                        <span>Emetti SAL</span>
                                    </div>
                                    <ArrowRight size={18}/>
                                </button>
                            )}
                        </div>
                    )}

                    {/* CASE 2: STORICO TAB */}
                    {!isEditingHistory && activeTab === 'STORICO' && (
                        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                            {/* Summary Info */}
                            <div className="hidden md:flex flex-col items-end mr-2">
                                <p className="text-[9px] uppercase text-slate-400 font-bold tracking-wider">TOT. CERTIFICATI EMESSI</p>
                                <p className="text-sm font-black text-white">{formatCurrency(totalCertified)}</p>
                            </div>

                            {/* Actions */}
                            {currentData.sals.length > 0 && !hasFinalState && ( 
                                <button 
                                    onClick={enterEditMode}
                                    className="p-2.5 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl hover:text-white hover:bg-slate-700 transition-all shadow-lg flex items-center gap-2"
                                    title="Modifica Storico"
                                >
                                    <PenLine size={18}/>
                                    <span className="text-xs font-bold uppercase md:hidden">Modifica</span>
                                </button>
                            )}
                            
                            {hasFinalState && (
                                <button 
                                    onClick={enterEditMode}
                                    className="px-4 py-2.5 bg-red-900/80 border border-red-700 text-red-200 rounded-xl hover:text-white hover:bg-red-800 transition-all shadow-lg flex items-center gap-2 text-xs font-black uppercase"
                                    title="Elimina Stato Finale per riaprire"
                                >
                                    <Trash2 size={16}/> <span className="hidden md:inline">Elimina Stato Finale</span><span className="md:hidden">Elimina</span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* CASE 3: QE LIVE TAB */}
                    {!isEditingHistory && activeTab === 'QE_LIVE' && (
                        <div className="flex items-center w-full md:w-auto justify-between md:justify-end bg-slate-800/50 p-2 pr-4 rounded-xl border border-slate-700">
                            <div className="flex items-center gap-3">
                                <div className="p-1.5 bg-sky-500/20 rounded-lg text-sky-400">
                                    <PieChart size={18}/>
                                </div>
                                <div>
                                    <p className="text-[9px] uppercase text-sky-200/70 font-bold tracking-wider">Avanzamento</p>
                                    <div className="flex items-center gap-2">
                                        <div className="w-20 md:w-24 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                            <div className="h-full bg-sky-500" style={{ width: `${percentageExecuted}%` }}></div>
                                        </div>
                                        <span className="text-xs font-black text-white">{percentageExecuted.toFixed(1)}%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* EDIT MODE ACTIONS (ONLY IN STORICO) */}
                    {isEditingHistory && (
                        <>
                            <div className="hidden md:flex items-center gap-2 text-red-400 text-xs font-bold mr-4 animate-pulse">
                                <ShieldAlert size={16}/> MODALITÀ CORREZIONE
                            </div>
                            <button 
                                onClick={cancelEditMode}
                                className="px-4 py-2.5 rounded-xl font-bold uppercase text-xs text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                            >
                                Annulla
                            </button>
                            <button 
                                onClick={requestSaveHistory}
                                className="px-6 py-2.5 rounded-xl font-black uppercase text-xs shadow-[0_0_20px_rgba(239,68,68,0.4)] flex items-center justify-center gap-2 transition-all hover:scale-[1.02] bg-gradient-to-r from-red-600 to-red-500 text-white border border-red-400/20"
                            >
                                <Save size={16}/> Salva
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>

        {/* WIZARD CREAZIONE SAL */}
        <SalWizardModal 
            isOpen={isSalWizardOpen}
            onClose={() => setIsSalWizardOpen(false)}
            aq={currentData}
            onConfirm={handleSalCreated}
        />

        {/* ALERT: ENTRY / SAVE CONFIRMATION */}
        {alertModal && (
            <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 border-4 border-red-100">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100">
                            <ShieldAlert size={40}/>
                        </div>
                        <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">
                            {alertModal.type === 'ENTER' ? 'Modifica Documenti Emessi' : 'Conferma Rettifiche'}
                        </h3>
                        <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed">
                            {alertModal.type === 'ENTER' 
                                ? "Stai entrando in una modalità protetta che ti consente di eliminare documenti contabili già emessi."
                                : "Le modifiche apportate altereranno i conteggi progressivi. Confermi il salvataggio?"
                            }
                        </p>
                        <div className="flex gap-3 w-full">
                            <button onClick={() => setAlertModal(null)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs">Annulla</button>
                            <button onClick={alertModal.onConfirm} className="flex-[1.5] py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 uppercase text-xs shadow-lg">
                                {alertModal.type === 'ENTER' ? 'Entra in Modifica' : 'Conferma e Salva'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* ALERT: BLOCKING SEQUENTIAL DELETION */}
        {blockingAlert && (
            <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 border-4 border-red-50">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100">
                            <Lock size={32}/>
                        </div>
                        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                            {blockingAlert.title}
                        </h3>
                        <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed whitespace-pre-line">
                            {blockingAlert.message}
                        </p>
                        <button onClick={() => setBlockingAlert(null)} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-black uppercase text-xs shadow-lg">
                            Ho Capito
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* ALERT: EMPTY SAL / FINAL STATE WARNING */}
        {emptySalWarning && (
            <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 border-4 border-amber-100">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-20 h-20 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-amber-100">
                            <Trash2 size={40}/>
                        </div>
                        <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">
                            {emptySalWarning.isFinal ? 'Eliminazione Stato Finale' : 'Il SAL diventerà vuoto'}
                        </h3>
                        <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed">
                            {emptySalWarning.isFinal 
                                ? "Stai per annullare la chiusura contabile. Questo permetterà di emettere nuovi documenti, ma il cantiere rimarrà 'Ultimato' finché non annulli anche il verbale di ultimazione." 
                                : "Stai rimuovendo l'unico Ordine di Servizio presente. Se procedi, l'intero SAL verrà eliminato."}
                        </p>
                        <div className="flex gap-3 w-full">
                            <button onClick={() => setEmptySalWarning(null)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs">Annulla</button>
                            <button onClick={() => handleDeleteSal(emptySalWarning.salId)} className="flex-[1.5] py-4 bg-amber-500 text-white font-black rounded-2xl hover:bg-amber-600 uppercase text-xs shadow-lg">
                                Conferma Rimozione
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* NEW ALERT: CONFIRM DELETE ULTIMATED WORK */}
        {confirmationModal && (
            <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 border-4 border-amber-50">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-20 h-20 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-amber-100">
                            <AlertTriangle size={40}/>
                        </div>
                        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                            {confirmationModal.title}
                        </h3>
                        <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed whitespace-pre-line">
                            {confirmationModal.message}
                        </p>
                        <div className="flex gap-3 w-full">
                            <button onClick={() => setConfirmationModal(null)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs">Annulla</button>
                            <button onClick={confirmationModal.onConfirm} className={`flex-[1.5] py-4 rounded-2xl font-black uppercase text-xs shadow-lg ${confirmationModal.confirmClass}`}>
                                {confirmationModal.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default ContabilitaManager;
