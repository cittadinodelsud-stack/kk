
import React, { useState, useEffect } from 'react';
import { Wand2, AlertTriangle, ArrowLeft, XCircle, ShieldAlert, CalendarDays, Save, GitCommit, Trash2, Info, CheckCircle2, Clock, Lock, FileX, PlayCircle, PauseCircle, Hourglass, History, FileText, ArrowDown, ChevronDown, BookOpen, FileSignature, PenLine, Bot, AlertCircle, Calendar, ScrollText, Files, PenTool, FileWarning, Megaphone, Send, Mail, ArrowRight, Ban, X } from 'lucide-react';
import { AccordoQuadro, TipoVerbale, StatoCantiere, EventoCantiere, StatoDocumento, User, StatoVariante } from '../../../types';
import { formatDate } from '../../../constants';
import { DataService } from '../../../services/mockDataService';
import { DateUtils } from '../../../services/documentService';
import { GeminiService } from '../../../services/geminiService';
import DocumentEditor from '../../../components/shared/DocumentEditor';
import WizardModal from './verbali/WizardModal';

// Importazioni Locali Actions
import VerbaliTimeline from './verbali/VerbaliTimeline';
import ActionConsegna from './verbali/actions/ActionConsegna';
import ActionSospensione from './verbali/actions/ActionSospensione';
import ActionRipresa from './verbali/actions/ActionRipresa';
import ActionProroga from './verbali/actions/ActionProroga';
import ActionComunicazione from './verbali/actions/ActionComunicazione';

interface VerbaliManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
  currentUser: User; 
}

type DeleteRiskLevel = 'SAFE' | 'WARNING' | 'BLOCKED';
interface DeleteContext { id: string; tipo: string; level: DeleteRiskLevel; title: string; message: string; dependencies?: string[]; }

interface ConstraintNode {
    id: string;
    date: string;
    type: string; 
    role: 'PREV' | 'NEXT';
    label: string;
}

interface CorrectionAnalysis {
    isValid: boolean;
    errorMsg?: string;
    warningMsg?: string;
    deltaDays: number;
    impactDescription: string;
    prevConstraint: ConstraintNode | null;
    nextConstraint: ConstraintNode | null;
}

type TabView = 'VERBALI' | 'COMUNICAZIONI';

const VerbaliManager: React.FC<VerbaliManagerProps> = ({ aq, onUpdate, currentUser }) => {
  const [activeTab, setActiveTab] = useState<TabView>('VERBALI'); 
  const [showEditor, setShowEditor] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  const [pendingEventData, setPendingEventData] = useState<any>(null);
  const [deleteContext, setDeleteContext] = useState<DeleteContext | null>(null);
  
  const [correctionTarget, setCorrectionTarget] = useState<EventoCantiere | null>(null);
  const [correctionDate, setCorrectionDate] = useState('');
  const [correctionDays, setCorrectionDays] = useState(0); 
  const [analysis, setAnalysis] = useState<CorrectionAnalysis | null>(null);
  const [showCorrectionWarning, setShowCorrectionWarning] = useState(false); 

  const [draftToEdit, setDraftToEdit] = useState<EventoCantiere | null>(null);
  const [draftChoiceTarget, setDraftChoiceTarget] = useState<EventoCantiere | null>(null);

  const isExecutionLocked = aq.stato === StatoCantiere.ULTIMATO || aq.stato === StatoCantiere.CHIUSO;
  const hasFinalState = aq.sals.some(s => s.isContoFinale);
  const isLocked = isExecutionLocked || hasFinalState;

  const totalEvents = aq.eventi?.length || 0;
  const emessiEvents = aq.eventi?.filter(e => e.statoDocumento === StatoDocumento.EMESSO).length || 0;
  const draftEvents = (aq.eventi?.filter(e => e.statoDocumento === StatoDocumento.BOZZA).length || 0) + (aq.comunicazioni?.filter(c => c.statoDocumento === StatoDocumento.BOZZA).length || 0);
  
  const lastEvent = aq.eventi
    ?.filter(e => e.statoDocumento === StatoDocumento.EMESSO)
    .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())[0];

  const totalComunicazioni = aq.comunicazioni?.length || 0;

  const getNextProgressiveNumber = (type: TipoVerbale): number => {
      const existing = aq.eventi?.filter(e => e.tipo === type && e.statoDocumento === StatoDocumento.EMESSO).length || 0;
      return existing + 1;
  };

  const recalculateAQStatus = (currentAQ: AccordoQuadro, events: EventoCantiere[]): AccordoQuadro => {
      const sortedEvents = [...events].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
      
      // FILTRO: Solo eventi EMESSI influenzano lo stato e le date ufficiali
      const effectiveEvents = sortedEvents.filter(e => e.statoDocumento === StatoDocumento.EMESSO);

      let newState = StatoCantiere.NON_INIZIATO;
      let dataConsegna = undefined;
      let dataScadenzaTeorica = undefined;
      let dataScadenzaRicalcolata = undefined;
      let dataUltimazione = undefined;
      let dataUltimaSospensione = undefined;
      let giorniSosp = 0;
      let giorniProroga = 0;

      // Cerca Consegna EMESSA
      const consegna = effectiveEvents.find(e => e.tipo === TipoVerbale.CONSEGNA);
      
      if (consegna) {
          newState = StatoCantiere.APERTO;
          dataConsegna = consegna.data;
          const start = new Date(consegna.data);
          
          // CORREZIONE: Priorità ai Mesi se definiti
          const daysDuration = (currentAQ.durataMesi && currentAQ.durataMesi > 0) 
              ? (currentAQ.durataMesi * 30) 
              : (currentAQ.durataGiorni || 0);
              
          const teorica = new Date(start);
          teorica.setDate(start.getDate() + daysDuration);
          dataScadenzaTeorica = teorica.toISOString().split('T')[0];
          dataScadenzaRicalcolata = dataScadenzaTeorica;
      }

      let lastSuspensionDate: Date | null = null;
      
      // Itera solo sugli eventi emessi per calcolo sospensioni/proroghe
      for (const ev of effectiveEvents) {
          if (ev.tipo === TipoVerbale.SOSPENSIONE) {
              newState = StatoCantiere.SOSPESO;
              dataUltimaSospensione = ev.data;
              lastSuspensionDate = new Date(ev.data);
          } else if (ev.tipo === TipoVerbale.RIPRESA) {
              newState = StatoCantiere.APERTO;
              if (lastSuspensionDate) {
                  const ripresaDate = new Date(ev.data);
                  const diffTime = ripresaDate.getTime() - lastSuspensionDate.getTime();
                  giorniSosp += Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                  lastSuspensionDate = null;
              }
          } else if (ev.tipo === TipoVerbale.PROROGA) {
              giorniProroga += (ev.giorniProroga || 0);
          } else if (ev.tipo === TipoVerbale.ULTIMATO) {
              newState = StatoCantiere.ULTIMATO;
              dataUltimazione = ev.data;
          }
      }

      // CALCOLO IMPATTO VARIANTI
      const approvedVariants = currentAQ.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
      const variantDays = approvedVariants.reduce((acc, v) => acc + (v.impattoTempi || 0), 0);

      if (dataScadenzaTeorica) {
          const d = new Date(dataScadenzaTeorica);
          // La scadenza ricalcolata deve includere Sospensioni + Proroghe + Varianti
          d.setDate(d.getDate() + giorniSosp + giorniProroga + variantDays);
          dataScadenzaRicalcolata = d.toISOString().split('T')[0];
      }

      // Restituisce l'AQ aggiornato ma con TUTTI gli eventi (anche bozze), mentre stato e date sono calcolati solo sugli emessi
      return { 
          ...currentAQ, 
          eventi: events, 
          stato: newState, 
          dataConsegna, 
          dataScadenzaTeorica, 
          dataScadenzaRicalcolata, 
          giorniSospensioneTotali: giorniSosp, 
          giorniProrogaTotali: giorniProroga, 
          dataUltimaSospensione, 
          dataUltimazioneLavori: dataUltimazione 
      };
  };

  const handleGeneratedContent = (content: string, wizardData: any) => { 
      let numeroProgressivo = undefined;
      if ([TipoVerbale.SOSPENSIONE, TipoVerbale.RIPRESA, TipoVerbale.PROROGA].includes(wizardData.tipoVerbale)) {
          if (draftToEdit && draftToEdit.numero) {
              numeroProgressivo = draftToEdit.numero;
          } else {
              numeroProgressivo = getNextProgressiveNumber(wizardData.tipoVerbale);
          }
      }

      const pendingData = { 
          ...wizardData, 
          id: draftToEdit?.id, 
          originalStatus: draftToEdit ? draftToEdit.statoDocumento : StatoDocumento.BOZZA,
          numero: numeroProgressivo
      };

      setPendingEventData(pendingData); 
      setEditorContent(content); 
      setShowEditor(true); 
      setDraftToEdit(null); 
  };

  const handleSaveDraftDirect = async (wizardData: any) => {
      const eventId = draftToEdit ? draftToEdit.id : `EVT-${Date.now()}`;
      const existingDoc = draftToEdit?.documentoRef || '';
      
      const newEvent: EventoCantiere = { 
          id: eventId, 
          tipo: wizardData.tipoVerbale, 
          data: wizardData.date, 
          statoDocumento: StatoDocumento.BOZZA, 
          documentoRef: existingDoc, 
          note: wizardData.note || wizardData.customPrompt, 
          giorniProroga: wizardData.days, 
          causaSospensione: wizardData.causa,
          numero: pendingEventData?.numero, 
          createdBy: draftToEdit?.createdBy || currentUser.displayName || currentUser.username,
          lastModifiedBy: currentUser.displayName || currentUser.username
      };
      
      let newEventsList = [...(aq.eventi || [])];
      const existingIdx = newEventsList.findIndex(e => e.id === eventId);
      if (existingIdx >= 0) newEventsList[existingIdx] = newEvent; else newEventsList.push(newEvent);
      const updatedAQ = recalculateAQStatus(aq, newEventsList);
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
      setDraftToEdit(null);
  };

  const handleSave = async (content: string, status: StatoDocumento) => {
      if (!pendingEventData) return;
      
      const eventId = pendingEventData.id || (pendingEventData.tipoVerbale === TipoVerbale.COMUNICAZIONE ? `COM-${Date.now()}` : `EVT-${Date.now()}`);
      const isComunicazione = pendingEventData.tipoVerbale === TipoVerbale.COMUNICAZIONE;

      let dataUltimaModifica = undefined;
      let createdBy = currentUser.displayName || currentUser.username;
      
      let targetList = isComunicazione ? [...(aq.comunicazioni || [])] : [...(aq.eventi || [])];
      const existingIdx = targetList.findIndex(e => e.id === eventId);

      if (existingIdx >= 0) {
          const oldEvent = targetList[existingIdx];
          if (oldEvent.statoDocumento === StatoDocumento.EMESSO) {
              dataUltimaModifica = new Date().toISOString();
          } else if (oldEvent.dataUltimaModifica) {
              dataUltimaModifica = oldEvent.dataUltimaModifica;
          }
          createdBy = oldEvent.createdBy || createdBy;
      }

      const newEvent: EventoCantiere = { 
          id: eventId, 
          tipo: pendingEventData.tipoVerbale, 
          data: pendingEventData.date, 
          statoDocumento: status, 
          documentoRef: content, 
          note: pendingEventData.note || (isComunicazione ? pendingEventData.OGGETTO : undefined), 
          giorniProroga: pendingEventData.days, 
          causaSospensione: pendingEventData.causa,
          dataUltimaModifica: dataUltimaModifica,
          numero: pendingEventData.numero, 
          firmatari: pendingEventData.firmatari,
          createdBy: createdBy,
          lastModifiedBy: currentUser.displayName || currentUser.username
      };
      
      if (existingIdx >= 0) targetList[existingIdx] = newEvent; else targetList.push(newEvent);
      
      let updatedAQ = { ...aq };
      if (isComunicazione) {
          updatedAQ.comunicazioni = targetList;
      } else {
          updatedAQ = recalculateAQStatus(aq, targetList); 
      }

      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true);
      onUpdate(updatedAQ);
      setShowEditor(false);
      setPendingEventData(null);
      if (isComunicazione) setActiveTab('COMUNICAZIONI'); 
  };

  const handleTimelineClick = (ev: EventoCantiere) => {
      if (ev.statoDocumento === StatoDocumento.BOZZA) {
          if (isLocked) return; 
          if (ev.documentoRef && ev.documentoRef.length > 50) setDraftChoiceTarget(ev);
          else setDraftToEdit(ev);
      } else {
          setEditorContent(ev.documentoRef || '');
          setPendingEventData({ 
              id: ev.id, 
              tipoVerbale: ev.tipo, 
              date: ev.data, 
              originalStatus: ev.statoDocumento,
              numero: ev.numero,
              note: ev.note, 
              days: ev.giorniProroga, 
              causa: ev.causaSospensione, 
              firmatari: ev.firmatari 
          }); 
          setShowEditor(true);
      }
  };

  const handleDraftChoice = (action: 'WIZARD' | 'EDITOR') => {
      if (!draftChoiceTarget) return;
      if (action === 'WIZARD') {
          if (draftChoiceTarget.documentoRef && draftChoiceTarget.documentoRef.length > 50) {
              const confirm = window.confirm("⚠️ ATTENZIONE: Rigenerando, il documento attuale verrà sovrascritto. Continuare?");
              if (!confirm) return;
          }
          setDraftToEdit(draftChoiceTarget);
      } else {
          setEditorContent(draftChoiceTarget.documentoRef || '');
          setPendingEventData({ id: draftChoiceTarget.id, tipoVerbale: draftChoiceTarget.tipo, date: draftChoiceTarget.data, note: draftChoiceTarget.note, days: draftChoiceTarget.giorniProroga, causa: draftChoiceTarget.causaSospensione, originalStatus: draftChoiceTarget.statoDocumento, numero: draftChoiceTarget.numero });
          setShowEditor(true);
      }
      setDraftChoiceTarget(null);
  };

  const checkDeleteSafety = (id: string, tipo: string, status: StatoDocumento, dateStr: string): DeleteContext => {
      if (tipo === TipoVerbale.COMUNICAZIONE) return { id, tipo, level: 'SAFE', title: 'Elimina Comunicazione', message: 'Nessun impatto sulla cronologia verbali.' };

      if (status === StatoDocumento.BOZZA) return { id, tipo, level: 'SAFE', title: 'Elimina Bozza', message: 'Nessun impatto sulla cronologia.' };
      const sortedEvents = [...(aq.eventi || [])].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
      const eventIndex = sortedEvents.findIndex(e => e.id === id);
      const isLastEvent = eventIndex === sortedEvents.length - 1;
      
      // Regola LIFO: Solo l'ultimo verbale può essere eliminato
      // Questo implicitamente permette di eliminare il verbale di Ultimazione se è l'ultimo
      if (!isLastEvent) return { id, tipo, level: 'BLOCKED', title: 'Eliminazione Vietata', message: 'Non è possibile eliminare un verbale intermedio. Per mantenere la coerenza temporale, devi eliminare prima i verbali successivi (cronologicamente).', dependencies: ['Verbali successivi presenti'] };
      
      if (tipo === TipoVerbale.CONSEGNA) { const hasOds = (aq.ods?.length || 0) > 0; const hasSal = (aq.sals?.length || 0) > 0; if (hasOds || hasSal) return { id, tipo, level: 'BLOCKED', title: 'Eliminazione Vietata', message: 'Non puoi eliminare la Consegna Lavori se esistono già documenti contabili o esecutivi.', dependencies: [ hasOds ? `${aq.ods.length} Ordini di Servizio` : '', hasSal ? `${aq.sals.length} SAL` : '' ].filter(Boolean) }; }
      if (tipo === TipoVerbale.PROROGA || tipo === TipoVerbale.SOSPENSIONE || tipo === TipoVerbale.RIPRESA) { const eventDate = new Date(dateStr); const subsequentOds = aq.ods?.filter(o => new Date(o.dataEmissione) >= eventDate) || []; const subsequentSals = aq.sals?.filter(s => new Date(s.dataRiferimento) >= eventDate) || []; if (subsequentOds.length > 0 || subsequentSals.length > 0) return { id, tipo, level: 'BLOCKED', title: 'Eliminazione Vietata', message: `Esistono documenti emessi in data successiva a questo verbale (${formatDate(dateStr)}). Eliminarlo creerebbe incongruenze temporali nei dati registrati.`, dependencies: [ subsequentOds.length > 0 ? `${subsequentOds.length} OdS successivi` : '', subsequentSals.length > 0 ? `${subsequentSals.length} SAL successivi` : '' ].filter(Boolean) }; }
      
      return { id, tipo, level: 'WARNING', title: 'Conferma Eliminazione', message: 'L\'eliminazione comporterà il ricalcolo automatico della scadenza contrattuale.' };
  };

  const handleDeleteClick = (id: string, tipo: string, status: StatoDocumento, e: React.MouseEvent) => { 
      // Rimosso check `isLocked` generico. Controlliamo solo se c'è Stato Finale.
      e.stopPropagation(); 
      
      if (hasFinalState) {
          setDeleteContext({
              id, tipo, level: 'BLOCKED',
              title: "Contabilità Chiusa",
              message: "Non è possibile modificare la cronologia verbali perché è stato emesso lo Stato Finale (SAL a saldo). Devi prima annullare lo Stato Finale nella sezione Contabilità."
          });
          return;
      }

      const isCom = tipo === TipoVerbale.COMUNICAZIONE; 
      const ev = isCom ? aq.comunicazioni?.find(c => c.id === id) : aq.eventi?.find(ev => ev.id === id); 
      if(ev) setDeleteContext(checkDeleteSafety(id, tipo, status, ev.data)); 
  };
  
  const handleDeleteConfirm = async () => { 
      if (!deleteContext) return; 
      let updatedAQ = { ...aq };
      if (deleteContext.tipo === TipoVerbale.COMUNICAZIONE) {
          updatedAQ.comunicazioni = aq.comunicazioni?.filter(c => c.id !== deleteContext.id) || [];
      } else {
          const updatedEvents = aq.eventi?.filter(e => e.id !== deleteContext.id) || []; 
          updatedAQ = recalculateAQStatus(aq, updatedEvents); 
      }
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true); 
      onUpdate(updatedAQ); 
      setDeleteContext(null); 
  };

  const handleDateCorrectionClick = (event: EventoCantiere, e: React.MouseEvent) => { 
      // Rimosso check `isLocked` generico.
      e.stopPropagation(); 
      
      if (hasFinalState) {
          setDeleteContext({
              id: event.id, tipo: event.tipo, level: 'BLOCKED',
              title: "Modifica Bloccata",
              message: "Impossibile rettificare date storiche: esiste uno Stato Finale approvato."
          });
          return;
      }

      setCorrectionTarget(event); 
      setCorrectionDate(event.data); 
      setCorrectionDays(event.giorniProroga || 0); 
      setShowCorrectionWarning(false); 
  };

  useEffect(() => { 
      if (!correctionTarget || !correctionDate) return; 
      const sortedEvents = [...(aq.eventi || [])].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime()); 
      const currentIndex = sortedEvents.findIndex(e => e.id === correctionTarget.id); 
      let prevConstraint: ConstraintNode | null = null; 
      let nextConstraint: ConstraintNode | null = null; 
      
      if (correctionTarget.tipo === TipoVerbale.CONSEGNA) { 
          const dataContratto = aq.datiAmministrativi?.dataContratto; 
          const dataAggiudicazione = aq.datiAmministrativi?.dataDeterminaAggiudicazione; 
          if (dataContratto) prevConstraint = { id: 'CONTRACT', date: dataContratto, type: 'Stipula Contratto', role: 'PREV', label: 'Vincolo Amministrativo' }; 
          else if (dataAggiudicazione) prevConstraint = { id: 'AWARD', date: dataAggiudicazione, type: 'Aggiudicazione', role: 'PREV', label: 'Vincolo Amministrativo' }; 
      } else if (currentIndex > 0) { 
          const prevEvent = sortedEvents[currentIndex - 1]; 
          prevConstraint = { id: prevEvent.id, date: prevEvent.data, type: prevEvent.tipo, role: 'PREV', label: `Verbale Precedente` }; 
      } 
      
      if (currentIndex < sortedEvents.length - 1) { 
          const nextEvent = sortedEvents[currentIndex + 1]; 
          nextConstraint = { id: nextEvent.id, date: nextEvent.data, type: nextEvent.tipo, role: 'NEXT', label: `Verbale Successivo` }; 
      } 
      
      let isValid = true; 
      let errorMsg = undefined; 
      let warningMsg = undefined; 
      const targetD = new Date(correctionDate); 
      const prevD = prevConstraint ? new Date(prevConstraint.date) : null; 
      const nextD = nextConstraint ? new Date(nextConstraint.date) : null; 
      
      if (prevD && targetD < prevD) { isValid = false; errorMsg = `Impossibile anticipare prima del ${formatDate(prevConstraint!.date)}.`; } 
      if (nextD && targetD > nextD) { isValid = false; errorMsg = `Impossibile posticipare dopo il ${formatDate(nextConstraint!.date)}.`; } 
      
      const relevantOds = aq.ods || [];
      if (correctionTarget.tipo === TipoVerbale.SOSPENSIONE) {
          let ripresaDate = nextConstraint?.type === TipoVerbale.RIPRESA ? new Date(nextConstraint.date) : new Date();
          const conflictingOds = relevantOds.find(o => {
              const odsDate = new Date(o.dataEmissione);
              return odsDate > targetD && odsDate < ripresaDate;
          });
          
          if (conflictingOds) {
              isValid = false;
              errorMsg = `Conflitto con OdS n.${conflictingOds.numero} del ${formatDate(conflictingOds.dataEmissione)}. Non puoi sospendere se ci sono ordini emessi.`;
          }
      }
      
      const oldD = new Date(correctionTarget.data); 
      const diffTime = targetD.getTime() - oldD.getTime(); 
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
      
      let impactDescription = "Nessuna variazione data."; 
      if (diffDays > 0) impactDescription = `Posticipo di ${diffDays} giorni.`; 
      else if (diffDays < 0) impactDescription = `Anticipo di ${Math.abs(diffDays)} giorni.`; 
      
      setAnalysis({ isValid, errorMsg, warningMsg, deltaDays: diffDays, impactDescription, prevConstraint, nextConstraint }); 
  }, [correctionDate, correctionTarget, aq.eventi, aq.datiAmministrativi, aq.ods]);

  const handleCorrectionRequest = () => { if (!correctionTarget || !analysis?.isValid) return; setShowCorrectionWarning(true); };
  
  const applyCorrection = async () => { 
      if (!correctionTarget || !analysis?.isValid) return; 
      
      const updatedEvents = aq.eventi?.map(ev => 
          ev.id === correctionTarget.id 
          ? { 
              ...ev, 
              data: correctionDate,
              giorniProroga: correctionTarget.tipo === TipoVerbale.PROROGA ? correctionDays : ev.giorniProroga,
              lastModifiedBy: currentUser.displayName || currentUser.username
            } 
          : ev
      ) || []; 
      
      const updatedAQ = recalculateAQStatus(aq, updatedEvents); 
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true); 
      onUpdate(updatedAQ); 
      setCorrectionTarget(null); 
      setAnalysis(null); 
      setShowCorrectionWarning(false); 
  };

  const getDocumentTitle = () => {
      if (!pendingEventData) return "Verbale";
      if (pendingEventData.tipoVerbale === TipoVerbale.COMUNICAZIONE) return "Comunicazione";
      return pendingEventData.tipoVerbale || 'Verbale Generico';
  };

  const getDocumentNumber = () => {
      if (!pendingEventData) return "";
      let suffix = "";
      if (pendingEventData.numero) {
          suffix = `n. ${pendingEventData.numero} `;
      }
      if (pendingEventData.date) {
          suffix += `del ${formatDate(pendingEventData.date)}`;
      }
      return suffix;
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4">
        
        {/* ... (UI unchanged) ... */}
        {isLocked && (
            <div className="bg-red-900/90 text-white p-4 rounded-2xl shadow-lg border border-red-500/30 flex items-center justify-between mb-4 sticky top-2 z-50 backdrop-blur-md">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-full"><Lock size={20}/></div>
                    <div>
                        <h4 className="font-bold uppercase text-xs tracking-wider">{hasFinalState ? 'Stato Finale Emesso' : 'Fase Esecutiva Terminata'}</h4>
                        <p className="text-[10px] opacity-80">La creazione di nuovi verbali è bloccata.</p>
                    </div>
                </div>
                <div className="bg-white/10 px-3 py-1 rounded-lg text-[10px] font-bold uppercase border border-white/20">Sola Lettura</div>
            </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-6">
                <div className={`bg-white p-6 rounded-[2rem] shadow-sm border border-slate-200 sticky top-4 ${isLocked ? 'opacity-70 pointer-events-none grayscale' : ''}`}>
                    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                        <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl"><Wand2 size={20}/></div>
                        <div>
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">Generatore Documentale</h3>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">Azioni Rapide</p>
                        </div>
                    </div>
                    
                    <div className="space-y-3">
                        <ActionConsegna aq={aq} onGenerate={handleGeneratedContent} onSaveDraft={handleSaveDraftDirect} draftEvent={draftToEdit?.tipo === TipoVerbale.CONSEGNA ? draftToEdit : null}/>
                        <ActionSospensione aq={aq} onGenerate={handleGeneratedContent} onSaveDraft={handleSaveDraftDirect} draftEvent={draftToEdit?.tipo === TipoVerbale.SOSPENSIONE ? draftToEdit : null}/>
                        <ActionRipresa aq={aq} onGenerate={handleGeneratedContent} onSaveDraft={handleSaveDraftDirect} draftEvent={draftToEdit?.tipo === TipoVerbale.RIPRESA ? draftToEdit : null}/>
                        <ActionProroga aq={aq} onGenerate={handleGeneratedContent} onSaveDraft={handleSaveDraftDirect} draftEvent={draftToEdit?.tipo === TipoVerbale.PROROGA ? draftToEdit : null}/>
                        <div className="border-t border-slate-100 my-4 pt-4">
                            <ActionComunicazione aq={aq} onGenerate={handleGeneratedContent}/>
                        </div>
                    </div>
                    <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-100 text-center"><p className="text-[10px] text-slate-400 leading-relaxed">I documenti generati sono conformi al <strong>D.Lgs. 36/2023</strong>. Verifica sempre i contenuti prima dell'emissione.</p></div>
                </div>
            </div>

            <div className="lg:col-span-8">
                <div className="flex p-1 bg-slate-200 rounded-xl mb-6 w-fit">
                    <button onClick={() => setActiveTab('VERBALI')} className={`px-6 py-2 rounded-lg text-xs font-black uppercase tracking-wide transition-all ${activeTab === 'VERBALI' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Cronologia Verbali</button>
                    <button onClick={() => setActiveTab('COMUNICAZIONI')} className={`px-6 py-2 rounded-lg text-xs font-black uppercase tracking-wide transition-all ${activeTab === 'COMUNICAZIONI' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Archivio Comunicazioni</button>
                </div>

                {activeTab === 'VERBALI' && (
                    <VerbaliTimeline events={aq.eventi || []} onOpenDocument={(docRef) => {}} onTimelineClick={handleTimelineClick} onCorrectDate={handleDateCorrectionClick} onDelete={handleDeleteClick} />
                )}

                {activeTab === 'COMUNICAZIONI' && (
                    <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm p-8 min-h-[600px]">
                        <div className="flex justify-between items-center mb-8 pb-4 border-b border-slate-100">
                            <h4 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3"><div className="p-2 bg-red-100 text-red-600 rounded-lg"><Mail size={18}/></div>Comunicazioni Ufficiali</h4>
                            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">{aq.comunicazioni?.length || 0} Inviate</span>
                        </div>
                        {!aq.comunicazioni || aq.comunicazioni.length === 0 ? (<div className="flex flex-col items-center justify-center h-64 text-slate-300 border-2 border-dashed border-slate-100 rounded-3xl bg-slate-50/50"><Mail size={48} className="mb-4 opacity-50"/><p className="font-bold text-sm uppercase tracking-wide">Nessuna comunicazione registrata</p></div>) : (<div className="space-y-4">{[...(aq.comunicazioni || [])].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()).map(comm => (<div key={comm.id} onClick={() => handleTimelineClick(comm)} className="group bg-white border border-slate-100 hover:border-red-200 p-5 rounded-2xl flex items-center gap-5 cursor-pointer transition-all hover:shadow-lg relative overflow-hidden"><div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500"></div><div className="w-12 h-12 bg-red-50 text-red-600 rounded-xl flex items-center justify-center shrink-0 border border-red-100"><Send size={20}/></div><div className="flex-1"><div className="flex justify-between items-start mb-1"><h5 className="font-black text-slate-800 text-sm">{comm.note || 'Oggetto Mancante'}</h5><span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100">{formatDate(comm.data)}</span></div><p className="text-xs text-slate-500 line-clamp-1">Inviata a: Impresa Appaltatrice</p>{comm.statoDocumento === StatoDocumento.BOZZA && (<span className="inline-flex items-center gap-1 bg-amber-50 text-amber-600 border border-amber-200 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide mt-2"><PenTool size={10}/> Bozza</span>)}</div>{!isLocked && (<button onClick={(e) => handleDeleteClick(comm.id, comm.tipo, comm.statoDocumento, e)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"><Trash2 size={18}/></button>)}</div>))}</div>)}
                    </div>
                )}
            </div>
        </div>

        {draftChoiceTarget && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
                <div className="bg-white w-full max-w-lg rounded-[2rem] p-8 shadow-2xl relative animate-in zoom-in-95">
                    <button onClick={() => setDraftChoiceTarget(null)} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full"><XCircle size={24} className="text-slate-300"/></button>
                    <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg"><PenLine size={32}/></div>
                        <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Gestione Bozza</h3>
                        <p className="text-slate-500 font-medium mt-1">Come vuoi procedere con questo verbale?</p>
                        <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-lg text-xs font-bold text-slate-600">{formatDate(draftChoiceTarget.data)} • {draftChoiceTarget.tipo}</div>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                        {!isLocked && (<button onClick={() => handleDraftChoice('WIZARD')} className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-blue-200 hover:bg-blue-50 transition-all group text-left relative overflow-hidden"><div className="w-12 h-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform shrink-0"><Bot size={24}/></div><div className="flex-1"><h4 className="font-bold text-slate-800 group-hover:text-blue-700">Riapri Wizard (AI)</h4><p className="text-xs text-slate-500">Modifica i dati (date, motivi) e rigenera.</p><p className="text-[10px] text-red-500 font-bold mt-1 uppercase tracking-wide">⚠️ Sovrascrive il documento attuale</p></div></button>)}
                        <button onClick={() => handleDraftChoice('EDITOR')} className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-emerald-200 hover:bg-emerald-50 transition-all group text-left"><div className="w-12 h-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform shrink-0"><FileSignature size={24}/></div><div><h4 className="font-bold text-slate-800 group-hover:text-emerald-700">Apri Documento Esistente</h4><p className="text-xs text-slate-500">Modifica manualmente il testo già generato.</p></div></button>
                    </div>
                </div>
            </div>
        )}

        {correctionTarget && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
                <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl relative">
                    <button onClick={() => setCorrectionTarget(null)} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full"><X size={24} className="text-slate-400"/></button>
                    <div className="mb-6">
                        <div className="flex items-center gap-3 mb-2"><div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><History size={24}/></div><div><h3 className="text-xl font-black text-slate-900 uppercase">Rettifica Data</h3><p className="text-xs text-slate-500 font-bold">{correctionTarget.tipo}</p></div></div>
                    </div>
                    <div className="space-y-6">
                        <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center"><label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Nuova Data Evento</label><input type="date" value={correctionDate} onChange={(e) => setCorrectionDate(e.target.value)} className={`text-2xl font-black bg-transparent text-center w-full outline-none ${analysis?.isValid ? 'text-slate-800' : 'text-red-500'}`}/>{analysis && (<div className={`mt-4 text-xs font-bold px-3 py-1.5 rounded-lg inline-block ${analysis.isValid ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{analysis.isValid ? analysis.impactDescription : "Data non valida"}</div>)}</div>
                        <div className="space-y-2">{analysis?.prevConstraint && (<div className="flex justify-between items-center text-xs text-slate-500 px-2"><span>Min: {formatDate(analysis.prevConstraint.date)}</span><span className="opacity-50">{analysis.prevConstraint.label}</span></div>)}<div className="h-1.5 bg-slate-100 rounded-full overflow-hidden w-full relative"><div className={`absolute top-0 bottom-0 w-1/3 left-1/3 transition-all ${analysis?.isValid ? 'bg-blue-500' : 'bg-red-500'}`}></div></div>{analysis?.nextConstraint && (<div className="flex justify-between items-center text-xs text-slate-500 px-2"><span>Max: {formatDate(analysis.nextConstraint.date)}</span><span className="opacity-50">{analysis.nextConstraint.label}</span></div>)}</div>
                        {!analysis?.isValid && analysis?.errorMsg && (<div className="bg-red-50 p-3 rounded-xl border border-red-100 text-xs text-red-600 font-medium flex items-center gap-2"><AlertTriangle size={16}/> {analysis.errorMsg}</div>)}
                        {correctionTarget.tipo === TipoVerbale.PROROGA && (<div className="bg-purple-50 p-4 rounded-xl border border-purple-100"><label className="block text-[10px] font-black text-purple-400 uppercase mb-1">Giorni di Proroga</label><div className="flex items-center gap-2"><input type="number" value={correctionDays} onChange={(e) => setCorrectionDays(parseInt(e.target.value) || 0)} className="w-20 bg-white border border-purple-200 rounded-lg p-2 font-bold text-center outline-none focus:ring-2 focus:ring-purple-200"/><span className="text-xs font-bold text-purple-700">Giorni concessi</span></div></div>)}
                        {showCorrectionWarning ? (<div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 animate-in fade-in"><p className="text-xs font-bold text-amber-800 mb-3">Confermi la rettifica? I conteggi verranno aggiornati.</p><div className="flex gap-2"><button onClick={() => setShowCorrectionWarning(false)} className="flex-1 py-2 bg-white text-amber-700 font-bold rounded-xl text-xs border border-amber-100">Annulla</button><button onClick={applyCorrection} className="flex-1 py-2 bg-amber-500 text-white font-bold rounded-xl text-xs shadow-md hover:bg-amber-600">Conferma</button></div></div>) : (<button onClick={handleCorrectionRequest} disabled={!analysis?.isValid} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-600 transition-all shadow-xl uppercase text-xs tracking-widest flex items-center justify-center gap-2"><Save size={16}/> Applica Rettifica</button>)}
                    </div>
                </div>
            </div>
        )}

        {deleteContext && (
            <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className={`bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl relative border-4 ${deleteContext.level === 'BLOCKED' ? 'border-red-100' : 'border-slate-100'}`}>
                    <div className="flex flex-col items-center text-center">
                        <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 ${deleteContext.level === 'BLOCKED' ? 'bg-red-100 text-red-500' : 'bg-amber-100 text-amber-500'}`}>{deleteContext.level === 'BLOCKED' ? <ShieldAlert size={40}/> : <Trash2 size={40}/>}</div>
                        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">{deleteContext.title}</h3>
                        <p className="text-sm text-slate-600 font-medium leading-relaxed mb-6">{deleteContext.message}</p>
                        {deleteContext.dependencies && deleteContext.dependencies.length > 0 && (<div className="bg-slate-50 rounded-xl p-4 w-full mb-6 text-left border border-slate-200"><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Vincoli Rilevati:</p><ul className="space-y-1">{deleteContext.dependencies.map((dep, idx) => (<li key={idx} className="text-xs font-bold text-slate-700 flex items-center gap-2"><Lock size={12} className="text-red-400"/> {dep}</li>))}</ul></div>)}
                        <div className="flex gap-3 w-full">{deleteContext.level === 'BLOCKED' ? (<button onClick={() => setDeleteContext(null)} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-slate-800 transition-all uppercase text-xs tracking-widest">Ho Capito</button>) : (<><button onClick={() => setDeleteContext(null)} className="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl hover:bg-slate-200 transition-all uppercase text-xs tracking-wide">Annulla</button><button onClick={handleDeleteConfirm} className="flex-1 py-4 bg-red-500 text-white font-black rounded-2xl hover:bg-red-600 shadow-lg shadow-red-200 transition-all uppercase text-xs tracking-wide">Elimina</button></>)}</div>
                    </div>
                </div>
            </div>
        )}
        
        {showEditor && (
            <DocumentEditor 
                title={getDocumentTitle()} 
                docNumber={getDocumentNumber()}
                initialContent={editorContent} 
                initialStatus={pendingEventData?.originalStatus}
                editorName={currentUser.displayName || currentUser.username} 
                onClose={() => setShowEditor(false)} 
                onSave={handleSave} 
                printHeaderData={aq.stazioneAppaltante}
                userAssets={currentUser ? { signature: currentUser.signature, stamp: currentUser.stamp } : undefined}
                currentUsername={currentUser.username} // AGGIUNTO
            />
        )}
    </div>
  );
};

export default VerbaliManager;
