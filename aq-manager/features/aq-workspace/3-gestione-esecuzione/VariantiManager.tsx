
import React, { useState } from 'react';
import { GitBranch, Plus, Lock, AlertTriangle, Scale, Trash2, X, CheckCircle2, ShieldAlert, FileWarning, ArrowRight, Edit3, Banknote, Ban } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, TipoVerbale, StatoVariante, PeriziaVariante, StatoOdS, User } from '../../../types';
import VariantHistory from './varianti/components/VariantHistory';
import DettaglioVariante from './varianti/DettaglioVariante';
import { formatDate, formatCurrency } from '../../../constants';

interface VariantiManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => Promise<void> | void;
  currentUser?: User; // NEW
}

const VariantiManager: React.FC<VariantiManagerProps> = ({ aq, onUpdate, currentUser }) => {
  // Navigation State: null = List View, string = Variant ID, 'NEW' = Create New
  const [activeVariantId, setActiveVariantId] = useState<string | 'NEW' | null>(null);
  
  // States per Modali di Conflitto/Eliminazione
  const [draftConflict, setDraftConflict] = useState<PeriziaVariante | null>(null);
  const [deleteBlockReason, setDeleteBlockReason] = useState<{ title: string, message: string, detail?: string } | null>(null);
  const [variantToDelete, setVariantToDelete] = useState<PeriziaVariante | null>(null);

  // LOGICA BLOCCO ULTIMAZIONE E STATO FINALE
  const isExecutionLocked = aq.stato === StatoCantiere.ULTIMATO || aq.stato === StatoCantiere.CHIUSO;
  const hasFinalState = aq.sals.some(s => s.isContoFinale);
  const isLocked = isExecutionLocked || hasFinalState;

  // 1. VINCOLI NORMATIVI PER NUOVA VARIANTE
  const hasContract = !!aq.datiAmministrativi?.numeroContratto;
  const hasConsegna = aq.eventi?.some(e => e.tipo === TipoVerbale.CONSEGNA);
  const isWorkStarted = aq.stato !== StatoCantiere.NON_INIZIATO;
  
  const canAddVariant = hasContract && hasConsegna && isWorkStarted && !isLocked;

  // --- CALCOLO STORICO E ORIGINARIO (Art. 120) ---
  const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
  const cumulativeApprovedDeltas = approvedVariants.reduce((acc, v) => acc + (v.deltaLavori || 0) + (v.deltaSicurezza || 0), 0);
  
  // Ricostruzione Importo Originario
  const currentContractAmount = aq.quadroEconomico.importoContrattuale || 0;
  const originalContractAmount = currentContractAmount - cumulativeApprovedDeltas;

  // Percentuale Attuale
  const currentVariantPercent = originalContractAmount > 0 ? (cumulativeApprovedDeltas / originalContractAmount) * 100 : 0;
  const isOverLimit = currentVariantPercent >= 50;

  const handleSaveVariant = async (variant: PeriziaVariante) => {
      let updatedVarianti = [...(aq.varianti || [])];
      const index = updatedVarianti.findIndex(v => v.id === variant.id);
      if (index >= 0) {
          updatedVarianti[index] = variant;
      } else {
          updatedVarianti.push(variant);
      }

      let updatedQE = aq.quadroEconomico;
      if (variant.stato === StatoVariante.APPROVATA) {
          updatedQE = variant.quadroEconomicoPost;
      }

      // SILENT SAVE
      const updatedAQ = {
          ...aq,
          varianti: updatedVarianti,
          quadroEconomico: updatedQE
      };
      
      await onUpdate(updatedAQ);
      // NOTE: onUpdate in AQWorkspace now triggers autosave logic, BUT for critical state changes like this we might want immediate.
      // AQWorkspace passes handleImmediateSave which already has silent=true.
      // So onUpdate here IS handleImmediateSave.
      
      if (activeVariantId === 'NEW') {
          setActiveVariantId(variant.id);
      }
  };

  const handleDeleteVariant = (variantId: string) => {
      const variant = aq.varianti?.find(v => v.id === variantId);
      if (!variant) {
          setActiveVariantId(null);
          return;
      }

      let updatedQE = aq.quadroEconomico;
      if (variant.stato === StatoVariante.APPROVATA) {
          updatedQE = variant.quadroEconomicoPre;
      }

      const updatedVarianti = aq.varianti?.filter(v => v.id !== variantId) || [];
      
      // SILENT SAVE
      onUpdate({
          ...aq,
          varianti: updatedVarianti,
          quadroEconomico: updatedQE
      });
      setActiveVariantId(null);
  };

  // --- LOGICA DI CONTROLLO ELIMINAZIONE RIGOROSA ---
  const handleRequestDelete = (variantId: string) => {
      if (isLocked) return;
      const variant = aq.varianti?.find(v => v.id === variantId);
      if (!variant) return;

      // Se è BOZZA, cancellazione libera
      if (variant.stato === StatoVariante.BOZZA) {
          setVariantToDelete(variant);
          return;
      }

      // --- CONTROLLI PER VARIANTE APPROVATA ---

      // 1. LIFO: Deve essere l'ultima approvata
      const sortedApproved = aq.varianti
          ?.filter(v => v.stato === StatoVariante.APPROVATA)
          .sort((a, b) => b.numero - a.numero) || [];
      
      const isLatestApproved = sortedApproved.length > 0 && sortedApproved[0].id === variant.id;

      if (!isLatestApproved) {
          setDeleteBlockReason({
              title: "Violazione Sequenza Temporale",
              message: "Non è possibile eliminare una variante intermedia.",
              detail: `Per mantenere la coerenza contabile, devi prima eliminare le varianti successive (es. Variante n. ${sortedApproved[0].numero}).`
          });
          return;
      }

      // 2. CHECK FINANZIARIO (SAL & ODS)
      // Calcoliamo a quanto ammonterebbe il contratto se annullassimo questa variante
      const amountToRestore = (variant.deltaLavori || 0) + (variant.deltaSicurezza || 0);
      const currentTotalAmount = aq.quadroEconomico.importoContrattuale || 0;
      const restoredTotalAmount = currentTotalAmount - amountToRestore;

      // Calcoliamo quanto è stato già speso (SAL) e impegnato (OdS Pendenti)
      const totalNettoSals = aq.sals.reduce((acc, s) => acc + s.importoNetto, 0);
      
      const pendingOds = aq.ods.filter(o => o.stato === StatoOdS.EMESSO && !o.salRiferimento);
      const totalPendingOds = pendingOds.reduce((acc, o) => acc + o.importoNetto, 0);
      
      const totalCommitted = totalNettoSals + totalPendingOds;

      // SE Speso > Ripristinato -> BLOCCO
      if (totalCommitted > restoredTotalAmount) {
          const diff = totalCommitted - restoredTotalAmount;
          setDeleteBlockReason({
              title: "Copertura Finanziaria Insufficiente",
              message: "Impossibile annullare la variante: i fondi sono già stati spesi o impegnati.",
              detail: `Il totale contabilizzato e impegnato (${formatCurrency(totalCommitted)}) supererebbe il plafond contrattuale ripristinato (${formatCurrency(restoredTotalAmount)}). 
              
              Differenza scoperta: ${formatCurrency(diff)}.
              
              Per procedere, devi prima annullare i SAL o gli OdS eccedenti.`
          });
          return;
      }

      // Se supera tutti i controlli -> CONFERMA
      setVariantToDelete(variant);
  };

  const executeDelete = () => {
      if (!variantToDelete) return;
      handleDeleteVariant(variantToDelete.id);
      setVariantToDelete(null);
  };

  const handleNewVariantClick = () => {
      const existingDraft = aq.varianti?.find(v => v.stato === StatoVariante.BOZZA);
      if (existingDraft) {
          setDraftConflict(existingDraft);
      } else {
          setActiveVariantId('NEW');
      }
  };

  const handleResolveConflict = (action: 'CONTINUE' | 'DELETE') => {
      if (!draftConflict) return;
      if (action === 'CONTINUE') {
          setActiveVariantId(draftConflict.id);
          setDraftConflict(null);
      } else if (action === 'DELETE') {
          handleDeleteVariant(draftConflict.id);
          setDraftConflict(null);
      }
  };

  // --- RENDER DETAIL VIEW ---
  if (activeVariantId) {
      const variantToEdit = activeVariantId === 'NEW' 
          ? null 
          : aq.varianti?.find(v => v.id === activeVariantId);

      if (activeVariantId !== 'NEW' && !variantToEdit) {
          setActiveVariantId(null);
          return null;
      }

      return (
          <>
            <DettaglioVariante 
                aq={aq}
                existingVariant={variantToEdit || undefined}
                onClose={() => setActiveVariantId(null)}
                onSave={handleSaveVariant}
                onRequestDelete={handleRequestDelete}
                originalContractAmount={originalContractAmount} // PROP CALCOLATA
                cumulativeApprovedDeltas={cumulativeApprovedDeltas} // PROP CALCOLATA
                currentUser={currentUser}
            />
            {variantToDelete && (
                <DeleteConfirmationModal 
                    variant={variantToDelete} 
                    onConfirm={executeDelete} 
                    onCancel={() => setVariantToDelete(null)} 
                />
            )}
            {deleteBlockReason && (
                <DeleteBlockModal 
                    reason={deleteBlockReason}
                    onClose={() => setDeleteBlockReason(null)}
                />
            )}
          </>
      );
  }

  // --- RENDER LIST VIEW ---
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 pb-24 relative">
        
        {/* BANNER BLOCCO ULTIMAZIONE / STATO FINALE */}
        {isLocked && (
            <div className="bg-red-900/90 text-white p-4 rounded-2xl shadow-lg border border-red-500/30 flex items-center justify-between mb-4 sticky top-2 z-50 backdrop-blur-md">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-full"><Lock size={20}/></div>
                    <div>
                        <h4 className="font-bold uppercase text-xs tracking-wider">{hasFinalState ? 'Stato Finale Emesso' : 'Fase Esecutiva Terminata'}</h4>
                        <p className="text-[10px] opacity-80">La creazione di nuove Varianti è bloccata.</p>
                    </div>
                </div>
                <div className="bg-white/10 px-3 py-1 rounded-lg text-[10px] font-bold uppercase border border-white/20">Sola Lettura</div>
            </div>
        )}

        {/* HEADER */}
        <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="relative z-10 flex items-center gap-4">
                <div className="p-3 bg-indigo-500/20 rounded-2xl backdrop-blur-sm border border-indigo-500/30">
                    <GitBranch size={32} className="text-indigo-400"/>
                </div>
                <div>
                    <h2 className="text-3xl font-black tracking-tight uppercase">Gestione Varianti</h2>
                    <p className="text-indigo-200 text-sm font-medium">Modifiche contrattuali in corso d'opera</p>
                </div>
            </div>

            {/* STATUS LIMITI */}
            <div className="bg-white/10 backdrop-blur-md border border-white/10 px-6 py-3 rounded-2xl flex items-center gap-6">
                <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cumulo Varianti</p>
                    <p className={`text-xl font-black ${isOverLimit ? 'text-red-400' : 'text-emerald-400'}`}>{currentVariantPercent.toFixed(2)}%</p>
                </div>
                <div className="w-px h-8 bg-white/20"></div>
                <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Limite Art. 120</p>
                    <p className="text-xl font-black text-white">50%</p>
                </div>
            </div>
        </div>

        {/* CONTENUTO PRINCIPALE */}
        {(aq.varianti && aq.varianti.length > 0) ? (
            <div className="space-y-6">
                <div className="flex justify-between items-center">
                    <h3 className="text-lg font-black text-slate-700 uppercase tracking-wide">Storico Perizie</h3>
                    <button 
                        onClick={handleNewVariantClick} 
                        disabled={!canAddVariant || isOverLimit}
                        className={`
                            flex items-center gap-2 px-6 py-3 rounded-2xl font-black uppercase text-xs shadow-lg transition-all
                            ${(!canAddVariant || isOverLimit)
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                                : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-500/30 hover:-translate-y-1'}
                        `}
                    >
                        {isOverLimit ? <AlertTriangle size={16}/> : (!canAddVariant ? (isLocked ? <Ban size={16}/> : <Lock size={16}/>) : <Plus size={16}/>)}
                        {isOverLimit ? "Limite Raggiunto" : (isLocked ? (hasFinalState ? "Stato Finale Emesso" : "Fase Terminata") : "Nuova Perizia")}
                    </button>
                </div>
                
                {/* LISTA VARIANTI */}
                <div className="grid gap-4">
                    {aq.varianti.sort((a, b) => b.numero - a.numero).map(v => (
                        <div 
                            key={v.id} 
                            onClick={() => setActiveVariantId(v.id)}
                            className="cursor-pointer transition-transform hover:scale-[1.01]"
                        >
                            <VariantHistory 
                                varianti={[v]} 
                                onRequestDelete={handleRequestDelete}
                            />
                        </div>
                    ))}
                </div>
            </div>
        ) : (
            // EMPTY STATE
            <div className="bg-white rounded-[3rem] border-4 border-slate-100 border-dashed p-16 text-center flex flex-col items-center justify-center min-h-[400px]">
                <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-6 transition-colors ${canAddVariant ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
                    <Scale size={48} strokeWidth={1.5}/>
                </div>
                
                <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">Nessuna Variante</h3>
                
                {!canAddVariant ? (
                    <div className="max-w-md mx-auto bg-amber-50 border border-amber-200 p-4 rounded-xl mt-4">
                        <p className="text-amber-800 font-bold text-xs uppercase flex items-center justify-center gap-2 mb-2">
                            {isLocked ? <Ban size={14}/> : <Lock size={14}/>} {isLocked ? 'Operazione Non Consentita' : 'Requisiti Mancanti'}
                        </p>
                        <ul className="text-xs text-amber-700 space-y-1 text-left list-disc pl-4">
                            {isLocked && <li>La fase esecutiva è terminata.</li>}
                            {!isLocked && !hasContract && <li>Contratto non registrato nei Dati Generali.</li>}
                            {!isLocked && !hasConsegna && <li>Verbale di Consegna Lavori non ancora emesso.</li>}
                        </ul>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <p className="text-slate-500 max-w-lg mx-auto">
                            Non sono presenti perizie di variante approvate.<br/>
                            Puoi avviare la procedura per definire nuove condizioni contrattuali ai sensi dell'Art. 120 D.Lgs. 36/2023.
                        </p>
                        <button 
                            onClick={handleNewVariantClick}
                            className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl hover:bg-indigo-700 transition-all hover:scale-105 flex items-center gap-3 mx-auto"
                        >
                            <Plus size={18}/> Crea Nuova Perizia
                        </button>
                    </div>
                )}
            </div>
        )}

        {/* ... MODALI INVARIATE ... */}
        {variantToDelete && (
            <DeleteConfirmationModal 
                variant={variantToDelete} 
                onConfirm={executeDelete} 
                onCancel={() => setVariantToDelete(null)} 
            />
        )}

        {deleteBlockReason && (
            <DeleteBlockModal 
                reason={deleteBlockReason}
                onClose={() => setDeleteBlockReason(null)}
            />
        )}

        {draftConflict && (
            <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border-4 border-amber-100 animate-in zoom-in-95 relative">
                    <button onClick={() => setDraftConflict(null)} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400"/></button>
                    <div className="flex flex-col items-center text-center">
                        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-6 ring-4 ring-amber-50 shadow-lg">
                            <FileWarning size={32}/>
                        </div>
                        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                            Bozza in Corso
                        </h3>
                        
                        <div className="bg-amber-50 rounded-xl p-4 mb-6 border border-amber-200 w-full text-left">
                            <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                Esiste già la <strong>Variante n. {draftConflict.numero}</strong> in stato di bozza ({formatDate(draftConflict.dataApprovazione || new Date().toISOString())}).
                            </p>
                            <p className="text-xs text-amber-700 mt-2">
                                Non puoi crearne una nuova finché quella attuale non viene finalizzata o eliminata.
                            </p>
                        </div>

                        <div className="space-y-3 w-full">
                            <button 
                                onClick={() => handleResolveConflict('CONTINUE')} 
                                className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl hover:bg-indigo-700 uppercase text-xs tracking-wider shadow-lg flex items-center justify-center gap-2"
                            >
                                <Edit3 size={16}/> Continua Modifica Bozza
                            </button>
                            
                            <div className="relative py-2">
                                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200"></span></div>
                                <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-slate-400 font-bold">Oppure</span></div>
                            </div>

                            <button 
                                onClick={() => handleResolveConflict('DELETE')} 
                                className="w-full py-4 bg-white border-2 border-red-100 text-red-500 font-black rounded-2xl hover:bg-red-50 hover:border-red-200 uppercase text-xs tracking-wider flex items-center justify-center gap-2 transition-colors"
                            >
                                <Trash2 size={16}/> Elimina Bozza e Riparti
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

const DeleteConfirmationModal = ({ variant, onConfirm, onCancel }: { variant: PeriziaVariante, onConfirm: () => void, onCancel: () => void }) => {
    const isApproved = variant.stato === StatoVariante.APPROVATA;

    return (
        <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border-4 border-red-50 animate-in zoom-in-95 relative">
                <button onClick={onCancel} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400"/></button>
                <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 ring-4 ring-red-50">
                        {isApproved ? <ShieldAlert size={32}/> : <Trash2 size={32}/>}
                    </div>
                    <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                        {isApproved ? 'Annullamento Variante' : 'Elimina Bozza'}
                    </h3>
                    <p className="text-sm text-slate-600 font-medium leading-relaxed mb-6">
                        {isApproved 
                            ? <span>Stai per annullare la <strong>Variante n. {variant.numero}</strong>.<br/>Il Quadro Economico generale verrà ripristinato allo stato precedente a questa variante.</span>
                            : <span>Sei sicuro di voler eliminare definitivamente questa bozza di variante? L'operazione non è reversibile.</span>
                        }
                    </p>
                    <div className="flex gap-3 w-full">
                        <button onClick={onCancel} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs tracking-wider">Annulla</button>
                        <button onClick={onConfirm} className="flex-[1.5] py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 uppercase text-xs tracking-wider shadow-lg shadow-red-200 flex items-center justify-center gap-2">
                            <Trash2 size={16}/> Conferma
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const DeleteBlockModal = ({ reason, onClose }: { reason: { title: string, message: string, detail?: string }, onClose: () => void }) => {
    return (
        <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border-4 border-slate-200 animate-in zoom-in-95 relative">
                <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400"/></button>
                <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 bg-slate-100 text-slate-500 rounded-full flex items-center justify-center mb-6 ring-4 ring-slate-50">
                        <Banknote size={32}/>
                    </div>
                    <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                        {reason.title}
                    </h3>
                    <p className="text-sm text-slate-600 font-bold mb-4">
                        {reason.message}
                    </p>
                    {reason.detail && (
                        <div className="bg-red-50 border border-red-100 p-4 rounded-xl text-xs text-red-800 text-left w-full mb-6 leading-relaxed whitespace-pre-line font-medium">
                            {reason.detail}
                        </div>
                    )}
                    <button onClick={onClose} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-black uppercase text-xs tracking-wider shadow-lg">
                        Ho Capito
                    </button>
                </div>
            </div>
        </div>
    );
};

export default VariantiManager;
