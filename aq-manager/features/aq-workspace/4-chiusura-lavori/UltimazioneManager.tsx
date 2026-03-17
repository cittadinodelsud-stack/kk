
import React, { useState } from 'react';
import { CheckCircle2, Wand2, Eye, Calendar, Lock, AlertTriangle, FileSignature, ShieldCheck, ArrowRight, Ban, Flag, Clock, PlayCircle, AlertOctagon, Infinity as InfinityIcon, BookOpen, Trash2, X, AlertCircle, Briefcase, Hash, PenTool, FileText } from 'lucide-react';
import { AccordoQuadro, TipoVerbale, StatoCantiere, EventoCantiere, StatoDocumento, StatoVariante, StatoOdS } from '../../../types';
import { formatDate } from '../../../constants';
import { GeminiService } from '../../../services/geminiService';
import { DataService } from '../../../services/mockDataService';
import DocumentEditor from '../../../components/shared/DocumentEditor';
import WizardModal from '../2-avvio-tempi/verbali/WizardModal';

interface UltimazioneManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
}

const InfoCard = ({ label, value, icon: Icon, colorClass = "text-slate-500", bgClass = "bg-white" }: any) => (
    <div className={`p-4 rounded-2xl border border-slate-100 shadow-sm flex items-start gap-3 ${bgClass}`}>
        <div className={`p-2 rounded-xl bg-slate-50 ${colorClass}`}>
            <Icon size={18} />
        </div>
        <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{label}</p>
            <p className="text-sm font-bold text-slate-800 leading-tight">{value || '-'}</p>
        </div>
    </div>
);

const UltimazioneManager: React.FC<UltimazioneManagerProps> = ({ aq, onUpdate }) => {
  const [showEditor, setShowEditor] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  
  // WIZARD STATE
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // DELETE STATE
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteBlockReason, setDeleteBlockReason] = useState<string | null>(null);
  
  // DATA INPUTS
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [certificaStato, setCertificaStato] = useState(true);
  const [sgombero, setSgombero] = useState(true);

  const eventoUltimazione = aq.eventi?.find(e => e.tipo === TipoVerbale.ULTIMATO && e.statoDocumento === StatoDocumento.EMESSO);
  const draftUltimazione = aq.eventi?.find(e => e.tipo === TipoVerbale.ULTIMATO && e.statoDocumento === StatoDocumento.BOZZA);

  // --- CALCOLO VINCOLI TEMPORALI (DATA MINIMA) ---
  const calculateLastOperationalDate = () => {
      let maxDate = aq.dataConsegna ? new Date(aq.dataConsegna).getTime() : 0;
      let reason = "Data Consegna";

      // 1. Ultimo SAL
      const lastSal = aq.sals[aq.sals.length - 1];
      if (lastSal) {
          const d = new Date(lastSal.dataRiferimento).getTime();
          if (d > maxDate) { 
              maxDate = d; 
              reason = lastSal.isContoFinale ? 'Stato Finale' : `SAL n. ${lastSal.numero}`; 
          }
      }

      // 2. Ultimo OdS Emesso
      const lastOds = aq.ods
          .filter(o => o.stato !== StatoOdS.BOZZA)
          .sort((a, b) => new Date(b.dataEmissione).getTime() - new Date(a.dataEmissione).getTime())[0];
      if (lastOds) {
          const d = new Date(lastOds.dataEmissione).getTime();
          if (d > maxDate) { maxDate = d; reason = `OdS n. ${lastOds.numero}`; }
      }

      // 3. Ultima Variante Approvata
      const lastVar = aq.varianti
          .filter(v => v.stato === StatoVariante.APPROVATA)
          .sort((a, b) => new Date(b.dataApprovazione).getTime() - new Date(a.dataApprovazione).getTime())[0];
      if (lastVar) {
          const d = new Date(lastVar.dataApprovazione).getTime();
          if (d > maxDate) { maxDate = d; reason = `Variante n. ${lastVar.numero}`; }
      }

      // 4. Ultimo Verbale (Escluso Ultimazione stesso)
      const lastVerbale = aq.eventi
          .filter(e => e.tipo !== TipoVerbale.ULTIMATO && e.statoDocumento === StatoDocumento.EMESSO)
          .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())[0];
      if (lastVerbale) {
          const d = new Date(lastVerbale.data).getTime();
          if (d > maxDate) { maxDate = d; reason = lastVerbale.tipo; }
      }

      return { date: new Date(maxDate).toISOString().split('T')[0], reason };
  };

  const constraint = calculateLastOperationalDate();
  const minDate = constraint.date;
  
  // Scadenza Contrattuale (include proroghe standard)
  const deadlineDate = aq.dataScadenzaRicalcolata || aq.dataScadenzaTeorica || new Date().toISOString().split('T')[0];
  
  // Verifica Proroga Tecnica (Art. 120)
  const activeProrogaTecnica = aq.varianti?.find(v => v.stato === StatoVariante.APPROVATA && v.scenario === 'PLAFOND_PONTE');
  const isInfiniteTime = !!activeProrogaTecnica;

  // Validazione Data
  const isBeforeConstraint = date < minDate;
  
  // È in ritardo SE supera la scadenza E NON c'è proroga tecnica
  const isLateBlocked = !isInfiniteTime && date > deadlineDate;
  
  const isDateValid = !isBeforeConstraint && !isLateBlocked;

  // Calcolo Durata Effettiva
  const startDateObj = aq.dataConsegna ? new Date(aq.dataConsegna) : new Date();
  const endDateObj = new Date(date);
  const diffTime = Math.abs(endDateObj.getTime() - startDateObj.getTime());
  const durationDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const handleOpenWizard = () => {
      // Pre-set date to minDate if today is before minDate
      const today = new Date().toISOString().split('T')[0];
      if (today < minDate) setDate(minDate);
      else setDate(today);
      setIsWizardOpen(true);
  };

  const handleResumeDraft = () => {
      if (draftUltimazione) {
          setEditorContent(draftUltimazione.documentoRef || '');
          setShowEditor(true);
      }
  };

  const handleDeleteDraft = async () => {
      if (!draftUltimazione) return;
      if (!confirm("Eliminare la bozza del verbale di ultimazione?")) return;
      
      const updatedEvents = aq.eventi?.filter(e => e.id !== draftUltimazione.id) || [];
      const updatedAQ = { ...aq, eventi: updatedEvents };
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
  };

  const generateUltimazione = async () => {
      setIsGenerating(true);
      try { 
          const wizardData = {
              date,
              DATA_INIZIO: formatDate(aq.dataConsegna),
              DURATA_EFFETTIVA: durationDays,
              CERTIFICA_STATO: certificaStato,
              SGOMBERO_CANTIERE: sgombero,
              tipoVerbale: TipoVerbale.ULTIMATO,
              customPrompt: `
                SPECIFICHE TEMPORALI:
                - Data Inizio Lavori: ${formatDate(aq.dataConsegna)}.
                - Data Fine Lavori: ${formatDate(date)}.
                - Durata Effettiva: ${durationDays} giorni solari consecutivi.
                ${isInfiniteTime 
                    ? `- NOTA SPECIALE: L'ultimazione avviene in regime di Proroga Tecnica (Art. 120 D.Lgs 36/2023) come da Variante n. ${activeProrogaTecnica.numero}. Il termine contrattuale è vincolato al subentro del nuovo affidatario.` 
                    : `- Confermare il rispetto del termine contrattuale previsto per il ${formatDate(deadlineDate)}.`
                }
                
                ATTESTAZIONI:
                - ${certificaStato ? 'Certificare esplicitamente che tutti gli Ordini di Servizio emessi dalla D.L. sono stati regolarmente eseguiti.' : ''}
                - ${sgombero ? 'Attestare che le aree di cantiere sono state liberate da persone e mezzi.' : ''}
              `
          };
          const content = await GeminiService.generateDocument(TipoVerbale.ULTIMATO, aq, wizardData); 
          setEditorContent(content); 
          setIsWizardOpen(false);
          setShowEditor(true); 
      } catch (error: any) { 
          alert(error.message || "Errore sconosciuto AI"); 
      } finally { 
          setIsGenerating(false); 
      }
  };

  const handleSave = async (content: string, status: StatoDocumento = StatoDocumento.BOZZA) => {
      const existingEvent = aq.eventi?.find(e => e.tipo === TipoVerbale.ULTIMATO);
      const eventId = existingEvent ? existingEvent.id : `EVT-${Date.now()}`;
      
      const newEvent: EventoCantiere = { 
          id: eventId, 
          tipo: TipoVerbale.ULTIMATO, 
          data: date, 
          statoDocumento: status, 
          documentoRef: content,
          note: 'Chiusura temporale lavori'
      };
      
      let updatedAQ = { ...aq };
      
      if (existingEvent) {
          updatedAQ.eventi = aq.eventi.map(e => e.id === eventId ? newEvent : e);
      } else {
          updatedAQ.eventi = [...(aq.eventi || []), newEvent];
      }

      if (status === StatoDocumento.EMESSO) { 
          updatedAQ.stato = StatoCantiere.ULTIMATO; 
          updatedAQ.dataUltimazioneLavori = newEvent.data; 
      }

      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
      setShowEditor(false);
  };

  const checkDeletePossibility = () => {
      // 1. Controllo Stato Finale
      const hasFinalState = aq.sals.some(s => s.isContoFinale);
      if (hasFinalState) {
          setDeleteBlockReason("Impossibile eliminare l'Ultimazione Lavori perché è già stato emesso lo Stato Finale (Contabilità). Devi prima eliminare lo Stato Finale.");
          return;
      }
      
      // Se passa i controlli
      setDeleteBlockReason(null);
      setShowDeleteConfirm(true);
  };

  const handleDelete = async () => {
      if (!eventoUltimazione) return;
      
      let updatedAQ = { ...aq };
      // Rimuovi evento
      updatedAQ.eventi = aq.eventi.filter(e => e.id !== eventoUltimazione.id);
      // Ripristina stato
      updatedAQ.stato = StatoCantiere.APERTO;
      updatedAQ.dataUltimazioneLavori = undefined;

      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
      setShowDeleteConfirm(false);
  };

  if (eventoUltimazione) {
      return (
        <div className="animate-in fade-in slide-in-from-bottom-4 space-y-8 pb-20">
            {/* SUMMARY HEADER */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <InfoCard label="CIG" value={aq.cig} icon={Hash} />
                <InfoCard label="Impresa" value={aq.operatore?.ragioneSociale} icon={Briefcase} />
                <InfoCard label="Consegna Lavori" value={formatDate(aq.dataConsegna)} icon={PlayCircle} />
                <InfoCard label="Ultimazione" value={formatDate(eventoUltimazione.data)} icon={Flag} colorClass="text-emerald-500" bgClass="bg-emerald-50/50 border-emerald-100" />
            </div>

            {/* SUCCESS BANNER */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-[2.5rem] p-12 text-center relative overflow-hidden shadow-lg">
                <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none"><Flag size={200}/></div>
                <div className="relative z-10 flex flex-col items-center gap-6">
                    <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 shadow-xl mb-2 border-4 border-white">
                        <CheckCircle2 size={48} />
                    </div>
                    <div>
                        <h3 className="text-3xl font-black text-emerald-900 uppercase tracking-tight mb-2">Lavori Ultimati</h3>
                        <p className="text-emerald-700 font-medium text-lg">
                            Verbale emesso in data <span className="font-bold bg-white px-3 py-1 rounded-lg border border-emerald-200 ml-1">{formatDate(eventoUltimazione.data)}</span>
                        </p>
                    </div>
                    <div className="flex gap-4 mt-4">
                        <button onClick={() => { setEditorContent(eventoUltimazione.documentoRef || ''); setShowEditor(true); }} className="bg-emerald-600 text-white px-8 py-3.5 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-lg hover:bg-emerald-700 hover:-translate-y-1 transition-all flex items-center gap-2">
                            <Eye size={16}/> Visualizza Verbale
                        </button>
                        <button onClick={checkDeletePossibility} className="bg-white border-2 border-red-100 text-red-500 px-6 py-3.5 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-sm hover:bg-red-50 hover:border-red-200 transition-all flex items-center gap-2">
                            <Trash2 size={16}/> Elimina
                        </button>
                    </div>
                </div>
            </div>

            {/* INFO LOCK */}
            <div className="bg-slate-900 text-slate-300 p-6 rounded-2xl border border-slate-700 flex items-center justify-between shadow-xl">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-slate-800 rounded-xl border border-slate-600"><Lock size={20} className="text-red-400"/></div>
                    <div>
                        <h4 className="text-white font-bold uppercase text-sm mb-1">Fase Esecutiva Terminata</h4>
                        <p className="text-xs">Ordini di Servizio, Varianti e Verbali sono bloccati alla data di ultimazione.</p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-1 text-slate-400">Passa alla fase successiva</p>
                    <div className="flex flex-col items-end">
                        <p className="text-emerald-400 font-black text-sm flex items-center justify-end gap-2 uppercase">Certificato di Regolare Esecuzione e Relazione sul Conto Finale <ArrowRight size={14}/></p>
                        <p className="text-[9px] text-slate-500 font-medium mt-0.5">Rif. Art. 115 e All. II.14 D.Lgs 36/2023</p>
                    </div>
                </div>
            </div>
            
            {showEditor && <DocumentEditor title="Verbale di Ultimazione" docNumber="Definitivo" initialContent={editorContent} initialStatus={StatoDocumento.EMESSO} onClose={() => setShowEditor(false)} onSave={handleSave} printHeaderData={aq.stazioneAppaltante}/>}

            {/* MODALI (DELETE BLOCK / CONFIRM) */}
            {deleteBlockReason && (
                <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white w-full max-w-md rounded-[2rem] p-8 shadow-2xl border-4 border-red-100 animate-in zoom-in-95 relative">
                        <button onClick={() => setDeleteBlockReason(null)} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full"><X size={20} className="text-slate-400"/></button>
                        <div className="flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100">
                                <ShieldCheck size={32}/>
                            </div>
                            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-4">Eliminazione Bloccata</h3>
                            <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed bg-red-50 p-4 rounded-xl border border-red-100 text-left">
                                {deleteBlockReason}
                            </p>
                            <button onClick={() => setDeleteBlockReason(null)} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-black uppercase text-xs shadow-lg">
                                Ho Capito
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showDeleteConfirm && (
                <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white w-full max-w-md rounded-[2rem] p-8 shadow-2xl border-4 border-red-50 animate-in zoom-in-95 relative">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6">
                                <Trash2 size={32}/>
                            </div>
                            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">Elimina Ultimazione</h3>
                            <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed">
                                Sei sicuro di voler annullare l'Ultimazione Lavori?
                                <br/>Il cantiere tornerà nello stato <strong>"Attivo"</strong> e la fase esecutiva sarà riaperta.
                            </p>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs">Annulla</button>
                                <button onClick={handleDelete} className="flex-[1.5] py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 uppercase text-xs shadow-lg">
                                    Conferma Eliminazione
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
      );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 space-y-8 pb-20">
        
        {/* SUMMARY HEADER (Context) */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <InfoCard label="CIG" value={aq.cig} icon={Hash} />
            <InfoCard label="Impresa" value={aq.operatore?.ragioneSociale} icon={Briefcase} />
            <InfoCard label="Data Consegna" value={formatDate(aq.dataConsegna)} icon={PlayCircle} />
            <InfoCard label="Scadenza" value={formatDate(deadlineDate)} icon={Clock} highlight={isLateBlocked} colorClass={isLateBlocked ? "text-red-500 bg-red-50" : "text-blue-500 bg-blue-50"} />
        </div>

        {/* DRAFT STATE CARD */}
        {draftUltimazione ? (
            <div className="bg-amber-50 border border-amber-200 rounded-[2.5rem] p-12 text-center relative overflow-hidden shadow-lg animate-in zoom-in-95">
                <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none"><FileText size={200}/></div>
                <div className="relative z-10 flex flex-col items-center gap-6">
                    <div className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 shadow-xl mb-2 border-4 border-white">
                        <PenTool size={48} />
                    </div>
                    <div>
                        <h3 className="text-3xl font-black text-amber-900 uppercase tracking-tight mb-2">Bozza in Lavorazione</h3>
                        <p className="text-amber-800 font-medium text-lg">
                            Verbale creato il <span className="font-bold bg-white px-3 py-1 rounded-lg border border-amber-200 ml-1">{formatDate(draftUltimazione.data)}</span>
                        </p>
                    </div>
                    <div className="flex gap-4 mt-4">
                        <button onClick={handleResumeDraft} className="bg-amber-600 text-white px-8 py-3.5 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-lg hover:bg-amber-700 hover:-translate-y-1 transition-all flex items-center gap-2">
                            <PenTool size={16}/> Riprendi Compilazione
                        </button>
                        <button onClick={handleDeleteDraft} className="bg-white border-2 border-red-200 text-red-500 px-6 py-3.5 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-sm hover:bg-red-50 hover:border-red-300 transition-all flex items-center gap-2">
                            <Trash2 size={16}/> Elimina Bozza
                        </button>
                    </div>
                </div>
            </div>
        ) : (
            <>
                {/* HERO CARD GENERAZIONE */}
                <div className="bg-white border-2 border-dashed border-slate-200 rounded-[2.5rem] p-12 text-center flex flex-col items-center justify-center gap-8 hover:border-indigo-300 transition-all group shadow-sm hover:shadow-xl relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-slate-50 to-indigo-50/50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    
                    <div className="relative z-10 w-24 h-24 bg-white border-4 border-slate-100 group-hover:border-indigo-100 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-500 shadow-xl">
                        <CheckCircle2 size={48} className="text-slate-300 group-hover:text-indigo-600 transition-colors"/>
                    </div>
                    
                    <div className="relative z-10 max-w-lg">
                        <h3 className="text-3xl font-black text-slate-800 uppercase tracking-tight mb-3 group-hover:text-indigo-900 transition-colors">
                            Certifica Ultimazione
                        </h3>
                        <p className="text-slate-500 text-sm leading-relaxed font-medium">
                            Genera il Verbale di Ultimazione Lavori per chiudere ufficialmente il tempo contrattuale.
                            <br/><span className="text-xs text-indigo-600 font-bold mt-2 block">Attenzione: Questa operazione bloccherà la fase esecutiva.</span>
                        </p>
                    </div>

                    <button 
                        onClick={handleOpenWizard} 
                        className="relative z-10 bg-slate-900 hover:bg-indigo-600 text-white px-12 py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl transition-all flex items-center gap-3 hover:-translate-y-1 hover:shadow-indigo-500/30"
                    >
                        <Wand2 size={18}/> Avvia Procedura di Chiusura
                    </button>
                </div>

                {/* INFO BOX */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-amber-50 p-6 rounded-3xl border border-amber-100 flex gap-4 items-start">
                        <AlertTriangle size={24} className="text-amber-500 shrink-0 mt-1"/>
                        <div>
                            <h4 className="font-bold text-amber-900 text-sm uppercase mb-1">Effetti della Chiusura</h4>
                            <p className="text-xs text-amber-800/80 leading-relaxed">
                                Una volta emesso il verbale, non sarà più possibile creare nuovi Ordini di Servizio o Varianti.
                                Il conteggio dei giorni contrattuali verrà arrestato alla data di fine lavori.
                            </p>
                        </div>
                    </div>
                    <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100 flex gap-4 items-start">
                        <ShieldCheck size={24} className="text-blue-500 shrink-0 mt-1"/>
                        <div>
                            <h4 className="font-bold text-blue-900 text-sm uppercase mb-1">Sblocco Fasi Successive</h4>
                            <p className="text-xs text-blue-800/80 leading-relaxed">
                                L'emissione dell'Ultimazione sbloccherà automaticamente le sezioni:
                                <strong> Quadro Economico Finale</strong> e <strong>Certificato di Regolare Esecuzione (CRE)</strong>.
                            </p>
                        </div>
                    </div>
                </div>
            </>
        )}

        {/* WIZARD MODAL */}
        <WizardModal
            isOpen={isWizardOpen}
            onClose={() => setIsWizardOpen(false)}
            title="Verbale di Ultimazione Lavori"
            isGenerating={isGenerating}
            onGenerate={generateUltimazione}
            isGenerateDisabled={!isDateValid || !certificaStato || !sgombero}
        >
            <div className="space-y-6">
                
                {/* BLOCCO AVVISI DI STATO (Proroga Tecnica vs Scadenza) */}
                {isInfiniteTime && (
                    <div className="bg-purple-50 border border-purple-200 p-4 rounded-2xl flex items-center gap-4 animate-in slide-in-from-top-2">
                        <div className="p-2 bg-purple-100 text-purple-600 rounded-xl"><InfinityIcon size={24}/></div>
                        <div>
                            <h4 className="font-black text-purple-900 uppercase text-xs tracking-wide mb-1">Proroga Tecnica Attiva (Art. 120)</h4>
                            <p className="text-xs text-purple-700 leading-snug">
                                Il termine contrattuale è vincolato al nuovo affidamento. È possibile emettere l'ultimazione oltre la scadenza originaria.
                            </p>
                        </div>
                    </div>
                )}

                {isLateBlocked && (
                    <div className="bg-red-50 border-2 border-red-200 p-5 rounded-2xl flex gap-4 animate-in shake">
                        <AlertOctagon size={32} className="text-red-500 shrink-0"/>
                        <div>
                            <h4 className="font-black text-red-800 uppercase text-sm mb-1">Fuori Termine Contrattuale</h4>
                            <p className="text-xs text-red-700 font-medium leading-relaxed mb-3">
                                La data selezionata ({formatDate(date)}) è successiva alla scadenza contrattuale ({formatDate(deadlineDate)}).
                                <br/><br/>
                                <strong>Non è possibile emettere il Certificato di Ultimazione.</strong>
                            </p>
                            <div className="bg-white/50 p-3 rounded-xl border border-red-100 text-[10px] text-red-800">
                                <strong>Azione Richiesta:</strong> Emettere prima un <em>Verbale di Proroga</em> o una <em>Variante</em> per estendere i termini temporali.
                            </div>
                        </div>
                    </div>
                )}

                {/* CALENDARIO & DURATA */}
                <div className={`text-center bg-slate-50 rounded-2xl p-6 border-2 transition-colors ${isLateBlocked ? 'border-red-200 opacity-70' : (isInfiniteTime ? 'border-purple-200' : 'border-slate-200')}`}>
                    <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center justify-center gap-2">
                        <Calendar size={16}/> Data Fine Lavori
                    </label>
                    <input 
                        type="date" 
                        value={date} 
                        min={minDate}
                        max={undefined} // Nessun max fisico, solo logico
                        onChange={e => setDate(e.target.value)} 
                        className={`text-4xl font-black text-slate-800 bg-transparent border-b-2 focus:outline-none text-center w-full pb-2 transition-colors mb-6 ${isLateBlocked ? 'border-red-300 text-red-800' : 'border-slate-300 focus:border-indigo-500'}`}
                    />
                    
                    {/* VISUALIZZAZIONE SCADENZA */}
                    <div className="flex flex-col gap-2 mb-6">
                        <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400">
                            <span className="text-left">Minimo: {formatDate(minDate)}<br/><span className="text-[9px] font-normal">({constraint.reason})</span></span>
                            <span>Scadenza: {formatDate(deadlineDate)}</span>
                        </div>
                        <div className="h-2 bg-slate-200 rounded-full overflow-hidden flex relative">
                            {/* Marker Scadenza */}
                            <div className="absolute top-0 bottom-0 w-0.5 bg-slate-400 z-10" style={{ left: isLateBlocked ? '80%' : '100%' }}></div>
                            
                            {/* Barra Progresso */}
                            <div 
                                className={`h-full transition-all duration-500 ${isLateBlocked ? 'bg-red-500' : (isInfiniteTime ? 'bg-purple-500' : 'bg-emerald-500')}`} 
                                style={{ width: isLateBlocked ? '100%' : (isInfiniteTime ? '100%' : '90%') }}
                            ></div>
                        </div>
                    </div>

                    {/* TIMELINE VISUALIZZAZIONE DURATA */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="text-left">
                            <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><PlayCircle size={10}/> Inizio Lavori</p>
                            <p className="text-sm font-bold text-slate-700">{formatDate(aq.dataConsegna)}</p>
                        </div>
                        
                        <div className="flex-1 w-full md:w-auto flex flex-col items-center">
                            <p className="text-xs font-black text-indigo-600 uppercase tracking-wide bg-indigo-50 px-3 py-1 rounded-lg">
                                Durata: {durationDays} Giorni
                            </p>
                        </div>

                        <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center justify-end gap-1">Fine Lavori <Flag size={10}/></p>
                            <p className="text-sm font-bold text-slate-700">{formatDate(date)}</p>
                        </div>
                    </div>

                    {isBeforeConstraint && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-[10px] text-red-700 font-medium text-left flex gap-2 items-start">
                            <AlertCircle size={14} className="shrink-0 mt-0.5"/>
                            <p>
                                <strong>Data Invalida:</strong> La data di ultimazione ({formatDate(date)}) non può essere antecedente all'ultimo evento operativo registrato: 
                                <strong> {constraint.reason}</strong> del {formatDate(minDate)}.
                            </p>
                        </div>
                    )}
                </div>

                {!isLateBlocked && (
                    <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
                        <label className="flex items-center gap-3 p-4 border rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                            <input type="checkbox" checked={certificaStato} onChange={e => setCertificaStato(e.target.checked)} className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500"/>
                            <span className="text-sm font-bold text-slate-700">Certifico che tutti gli ordini di servizio sono stati regolarmente eseguiti</span>
                        </label>
                        <label className="flex items-center gap-3 p-4 border rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                            <input type="checkbox" checked={sgombero} onChange={e => setSgombero(e.target.checked)} className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500"/>
                            <span className="text-sm font-bold text-slate-700">Il cantiere è stato sgomberato da uomini e mezzi</span>
                        </label>
                    </div>
                )}
            </div>
        </WizardModal>

        {showEditor && (
            <DocumentEditor 
                title="Verbale di Ultimazione" 
                docNumber="Definitivo" 
                initialContent={editorContent} 
                initialStatus={eventoUltimazione ? StatoDocumento.EMESSO : StatoDocumento.BOZZA}
                onClose={() => setShowEditor(false)} 
                onSave={handleSave} 
                printHeaderData={aq.stazioneAppaltante}
                userAssets={aq.operatore ? { signature: '', stamp: '' } : undefined} 
            />
        )}
    </div>
  );
};

export default UltimazioneManager;
