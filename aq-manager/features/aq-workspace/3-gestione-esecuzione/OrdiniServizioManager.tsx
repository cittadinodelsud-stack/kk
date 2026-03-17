
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Plus, StickyNote, Lock, LayoutList, PenTool, LayoutTemplate, Trash2, AlertTriangle, Wallet, ShieldAlert, X, CheckCircle2, Ban, Scale, AlertOctagon, Printer } from 'lucide-react'; 
import { AccordoQuadro, OrdineDiServizio, StatoOdS, StatoDocumento, TipoOdS, StatoCantiere, User } from '../../../types';
import { formatDate, formatCurrency } from '../../../constants';
import { GeminiService } from '../../../services/geminiService';
import { DataService } from '../../../services/mockDataService';
import DocumentEditor from '../../../components/shared/DocumentEditor';
import AiLoadingOverlay from '../../../components/shared/AiLoadingOverlay';

// NUOVI COMPONENTI MODULARI
import OfficialOdsList from './ods/components/OfficialOdsList';
import DraftOdsList from './ods/components/DraftOdsList';
import OfficialOdsWizard from './ods/modals/OfficialOdsWizard';
import DraftCreationModal from './ods/modals/DraftCreationModal';
import DraftDetailModal from './ods/modals/DraftDetailModal';
import OdsTimeMachineModal from './ods/modals/OdsTimeMachineModal';

interface OrdiniServizioManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
  currentUser: User; // NEW
}

interface ConstraintNode { id: string; date: string; type: string; role: 'PREV' | 'NEXT'; label: string; }
interface CorrectionAnalysis { isValid: boolean; errorMsg?: string; renumberingImpact: { oldNumber: number; newNumber: number; willSwap: boolean; } | null; prevConstraint: ConstraintNode | null; nextConstraint: ConstraintNode | null; }

const OrdiniServizioManager: React.FC<OrdiniServizioManagerProps> = ({ aq, onUpdate, currentUser }) => {
  // ... existing states ...
  const [activeTab, setActiveTab] = useState<'EMESSI' | 'BOZZE'>('EMESSI');
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isDraftModalOpen, setIsDraftModalOpen] = useState(false);
  const [viewDraft, setViewDraft] = useState<OrdineDiServizio | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [printContent, setPrintContent] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<OrdineDiServizio | null>(null);
  const [blockingAlert, setBlockingAlert] = useState<{ title: string; message: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  const [currentOdSId, setCurrentOdSId] = useState<string | null>(null);
  const [correctionOdS, setCorrectionOdS] = useState<OrdineDiServizio | null>(null);
  const [correctionDate, setCorrectionDate] = useState('');
  const [tmAnalysis, setTmAnalysis] = useState<CorrectionAnalysis | null>(null);
  
  const isExecutionLocked = aq.stato === StatoCantiere.ULTIMATO || aq.stato === StatoCantiere.CHIUSO;
  const hasFinalState = aq.sals.some(s => s.isContoFinale);
  const isLocked = isExecutionLocked || hasFinalState;
  
  const canCreateOdS = aq.stato !== StatoCantiere.NON_INIZIATO && !isLocked;
  
  // MODIFICA: OfficialOdsList ora riceve TUTTI gli OdS per mostrarli nel registro
  const allOdsForRegister = aq.ods; 
  const officialOdS = aq.ods.filter(o => o.numero > 0);
  const draftOdS = aq.ods.filter(o => o.numero === 0);

  const contractDeadline = aq.dataUltimazioneLavori || aq.dataScadenzaRicalcolata || aq.dataScadenzaTeorica || new Date().toISOString().split('T')[0];

  const checkBudgetConstraints = (newOdsAmount: number, currentOdsId?: string): { allowed: boolean, warning?: string, error?: string } => {
      const authorizedAmount = aq.quadroEconomico.importoContrattuale;
      const toleranceLimit = authorizedAmount * 1.05; 
      const existingTotal = aq.ods.filter(o => o.id !== currentOdsId).reduce((acc, o) => acc + o.importoNetto, 0);
      const projectedTotal = existingTotal + newOdsAmount;
      if (projectedTotal > toleranceLimit) {
          return { allowed: false, error: `Superamento soglia critica (+5%).\n\nTotale previsto: ${formatCurrency(projectedTotal)}\nLimite Art. 120: ${formatCurrency(toleranceLimit)}\n\nÈ necessaria una Variante in Corso d'Opera.` };
      }
      if (projectedTotal > authorizedAmount) {
          return { allowed: true, warning: `Attenzione: Importo superiore al contrattuale (${formatCurrency(authorizedAmount)}).\nRientra nelle modifiche sotto soglia (<5%) ex Art. 120 D.Lgs 36/2023.` };
      }
      return { allowed: true };
  };

  const DEFAULT_WIZARD_DATA = {
      numero: (aq.ods.filter(o => o.numero > 0).length || 0) + 1, 
      data: new Date().toISOString().split('T')[0], 
      oggetto: '', 
      premesse: [] as string[],
      disposizioni: [] as string[],
      currentPremessa: '',
      currentDisposizione: '',
      isPreventivo: false
  };

  const [wizardData, setWizardData] = useState(DEFAULT_WIZARD_DATA);

  // ... (existing handlers omitted for brevity, keeping logic) ...
  // [INSERT ALL LOGIC HANDLERS HERE]
  const openNewOdS = () => { if (!canCreateOdS) return; setCurrentOdSId(null); setWizardData({ ...DEFAULT_WIZARD_DATA, numero: (aq.ods.filter(o => o.numero > 0).length || 0) + 1, data: new Date().toISOString().split('T')[0] }); setIsWizardOpen(true); };
  const openNewDraft = () => { if (!canCreateOdS) return; setIsDraftModalOpen(true); };
  const openEditOdS = (ods: OrdineDiServizio) => { setCurrentOdSId(ods.id); setEditorContent(ods.contenutoGenerato || ''); setShowEditor(true); };
  const handleCorrectionClick = (e: React.MouseEvent, ods: OrdineDiServizio) => { if (isLocked) return; setCorrectionOdS(ods); setCorrectionDate(ods.dataEmissione); };
  const getSalNumber = (salId: string | undefined) => { if (!salId) return null; const sal = aq.sals.find(s => s.id === salId); return sal ? sal.numero : null; };

  const handleUpdateTitle = async (id: string, newTitle: string) => {
    try {
      const updatedOdsList = aq.ods.map(ods => 
        ods.id === id ? { ...ods, oggetto: newTitle } : ods
      );
      onUpdate({ ...aq, ods: updatedOdsList });
    } catch (error) {
      console.error("Errore durante l'aggiornamento del titolo:", error);
      alert("Errore durante l'aggiornamento del titolo");
    }
  };

  const handlePrintRegister = () => {
      const sortedOds = [...officialOdS].sort((a, b) => a.numero - b.numero);
      const rows = sortedOds.map(ods => {
          const salNum = getSalNumber(ods.salRiferimento);
          const salLabel = salNum ? `<b>SAL n. ${salNum}</b>` : '-';
          const importoLabel = ods.importoNetto ? formatCurrency(ods.importoNetto) : '0,00 €';
          return `<tr><td style="text-align: center;"><b>${ods.numero}</b></td><td style="text-align: center;">${formatDate(ods.dataEmissione)}</td><td>${ods.oggetto}</td><td style="text-align: right;">${importoLabel}</td><td style="text-align: center;">${salLabel}</td></tr>`;
      }).join('');
      const totalAmount = sortedOds.reduce((acc, o) => acc + o.importoNetto, 0);
      const html = `<h1 class="doc-title">REGISTRO ORDINI DI SERVIZIO</h1><div class="doc-ref">Aggiornato al ${formatDate(new Date().toISOString())}</div><div class="doc-body"><p><strong>CIG:</strong> ${aq.cig}<br/><strong>Oggetto:</strong> ${aq.oggetto}<br/><strong>Impresa:</strong> ${aq.operatore?.ragioneSociale || '-'}</p><table style="width: 100%; border-collapse: collapse; margin-top: 20px;"><thead><tr style="background-color: #f0f0f0;"><th style="width: 10%; border: 1px solid #000; padding: 5px;">N.</th><th style="width: 15%; border: 1px solid #000; padding: 5px;">Data</th><th style="width: 40%; border: 1px solid #000; padding: 5px;">Oggetto</th><th style="width: 20%; border: 1px solid #000; padding: 5px;">Importo Netto</th><th style="width: 15%; border: 1px solid #000; padding: 5px;">Rif. SAL</th></tr></thead><tbody>${rows}</tbody><tfoot><tr style="background-color: #eee;"><td colspan="3" style="text-align: right; border: 1px solid #000; padding: 5px;"><strong>TOTALE GENERALE</strong></td><td style="text-align: right; border: 1px solid #000; padding: 5px;"><strong>${formatCurrency(totalAmount)}</strong></td><td style="border: 1px solid #000;"></td></tr></tfoot></table></div>`;
      setPrintContent(html); setShowPrintPreview(true);
  };

  const handleSaveDraft = async (draftInput: any) => {
      const isEdit = !!viewDraft;
      const draftId = isEdit ? viewDraft.id : `ODS-DRAFT-${Date.now()}`;
      const estimatedAmount = draftInput.importoStimato || 0;
      const budgetCheck = checkBudgetConstraints(estimatedAmount, draftId);
      if (!budgetCheck.allowed) { setBlockingAlert({ title: "Budget Insufficiente", message: budgetCheck.error || '' }); return; }
      if (budgetCheck.warning) { alert(budgetCheck.warning); }
      const createdBy = isEdit ? (viewDraft.createdBy || currentUser.displayName || currentUser.username) : (currentUser.displayName || currentUser.username);
      const lastModifiedBy = currentUser.displayName || currentUser.username;
      const dataUltimaModifica = isEdit ? new Date().toISOString() : undefined;
      const newDraft: OrdineDiServizio = { id: draftId, numero: 0, dataEmissione: draftInput.data, oggetto: draftInput.oggetto || 'Appunto senza titolo', descrizione: draftInput.descrizione || '', tipo: TipoOdS.CONTABILE, importoLordo: 0, importoNetto: 0, importoStimato: estimatedAmount, stato: StatoOdS.BOZZA, statoDocumento: StatoDocumento.BOZZA, contenutoGenerato: '', noteInterne: 'Bozza manuale', isRichiestaPreventivo: false, createdBy: createdBy, lastModifiedBy: lastModifiedBy, dataUltimaModifica: dataUltimaModifica };
      let updatedList = [...aq.ods]; if (isEdit) { const idx = updatedList.findIndex(o => o.id === draftId); if (idx >= 0) updatedList[idx] = newDraft; } else { updatedList.push(newDraft); }
      
      const updatedAQ = { ...aq, ods: updatedList }; 
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true); 
      onUpdate(updatedAQ); 
      setIsDraftModalOpen(false); 
      setViewDraft(null); 
      if(!isEdit) setActiveTab('BOZZE'); 
  };

  const handlePromoteDraft = () => { if (!viewDraft) return; const newNumber = (aq.ods.filter(o => o.numero > 0).length || 0) + 1; setWizardData({ ...DEFAULT_WIZARD_DATA, numero: newNumber, data: viewDraft.dataEmissione, oggetto: viewDraft.oggetto, disposizioni: viewDraft.descrizione ? [viewDraft.descrizione] : [], premesse: [], isPreventivo: false }); setCurrentOdSId(viewDraft.id); setViewDraft(null); setIsWizardOpen(true); };

  const handleGenerateOdS = async (inputData: any) => {
    // Sync wizardData per assicurarci di avere i dati più recenti (es. numero se calcolato dinamicamente)
    setWizardData(prev => ({ ...prev, ...inputData }));

    let activeDisposizioni = [...inputData.disposizioni]; if (inputData.currentDisposizione.trim()) activeDisposizioni.push(inputData.currentDisposizione.trim());
    let activePremesse = [...inputData.premesse]; if (inputData.currentPremessa.trim()) activePremesse.push(inputData.currentPremessa.trim());
    
    // Gestione Luoghi
    const locations = inputData.locations || [];
    const luoghiString = locations.length > 0 ? locations.join('; ') : 'Sito generale di cantiere';

    setIsGenerating(true);
    try { 
        const specificData = { 
            NUMERO_ODS: inputData.numero, 
            DATA_ODS: formatDate(inputData.data), 
            ELABORAZIONE_TECNICA: `
                1. LUOGHI DI INTERVENTO: "${luoghiString}". Rielabora descrivendo tecnicamente la localizzazione puntuale delle lavorazioni.
                
                2. PREMESSE (FATTI ACCERTATI): Rielabora i seguenti punti in linguaggio tecnico-amministrativo formale, espandendo i concetti senza usare virgolette:
                ${activePremesse.map((p: string) => `- ${p}`).join('\n')}
                
                3. ORDINA (DISPOSIZIONI): Trasforma i seguenti punti in ordini perentori ed esecutivi rivolti all'Impresa, usando terminologia tecnica appropriata e senza usare virgolette:
                ${activeDisposizioni.map((d: string) => `- ${d}`).join('\n')}
            `,
            IS_RICHIESTA_PREVENTIVO: inputData.isPreventivo 
        }; 
        
        // TITOLO COMPLETO CON NUMERO E DATA
        const docTitle = `ORDINE DI SERVIZIO N. ${inputData.numero} DEL ${formatDate(inputData.data)}`;
        
        let content = await GeminiService.generateDocument(docTitle, aq, specificData); 
        
        // 1. Estrazione Titolo (Oggetto) generato dall'AI
        const titleMatch = content.match(/<ai_title>(.*?)<\/ai_title>/);
        let aiTitle = inputData.oggetto;
        
        if (titleMatch) {
            aiTitle = titleMatch[1].trim();
            // 2. Pulizia tag titolo
            content = content.replace(/<ai_title>.*?<\/ai_title>/gs, '').trim();
            
            // Aggiorna lo stato del wizard con il nuovo titolo, così il salvataggio userà questo
            setWizardData(prev => ({ ...prev, oggetto: aiTitle }));
        }

        // 3. Pulizia tag legacy (se presenti)
        const objectMatch = content.match(/<ai_object>([\s\S]*?)<\/ai_object>/); 
        if (objectMatch) { content = content.replace(/<ai_object>[\s\S]*?<\/ai_object>/, ''); } 
        
        setEditorContent(content); 
        
        // Use a generated ID if not editing an existing draft
        if (!currentOdSId) setCurrentOdSId(`ODS-${Date.now()}`); 
        
        setIsWizardOpen(false); 
        setShowEditor(true); 
    } catch (e) { alert("Errore AI"); } finally { setIsGenerating(false); }
  };

  const handleEditorSave = async (content: string, statoDoc: StatoDocumento) => {
    if (isLocked) return;
    const statoOdS = statoDoc === StatoDocumento.EMESSO ? StatoOdS.EMESSO : StatoOdS.BOZZA;
    const existingOdS = aq.ods.find(o => o.id === currentOdSId);
    
    // LOGICA ASSEGNAZIONE NUMERO:
    let finalNumber = existingOdS?.numero || 0;
    if (finalNumber === 0) {
        finalNumber = officialOdS.length + 1;
    }
    
    // Usa l'oggetto (titolo) che è stato aggiornato dall'AI nel wizardData, oppure quello esistente
    const oggetto = wizardData.oggetto || existingOdS?.oggetto || 'Ordine di Servizio'; 
    const createdBy = existingOdS ? (existingOdS.createdBy || currentUser.displayName || currentUser.username) : (currentUser.displayName || currentUser.username);
    const lastModifiedBy = currentUser.displayName || currentUser.username;
    let dataUltimaModifica = existingOdS?.dataUltimaModifica;
    
    if (statoDoc === StatoDocumento.EMESSO) { 
        if (!existingOdS || existingOdS.statoDocumento === StatoDocumento.BOZZA) { dataUltimaModifica = undefined; } else { dataUltimaModifica = new Date().toISOString(); } 
    } else if (existingOdS) { dataUltimaModifica = new Date().toISOString(); }
    
    const odsToSave: OrdineDiServizio = { id: currentOdSId || `ODS-${Date.now()}`, numero: finalNumber, dataEmissione: wizardData.data || existingOdS?.dataEmissione || new Date().toISOString().split('T')[0], oggetto: oggetto, descrizione: existingOdS?.descrizione || 'Generato da AI', tipo: TipoOdS.CONTABILE, importoLordo: existingOdS?.importoLordo || 0, importoNetto: existingOdS?.importoNetto || 0, importoStimato: existingOdS?.importoStimato || 0, stato: statoOdS, statoDocumento: statoDoc, contenutoGenerato: content, noteInterne: '', isRichiestaPreventivo: existingOdS?.isRichiestaPreventivo || false, createdBy: createdBy, lastModifiedBy: lastModifiedBy, dataUltimaModifica: dataUltimaModifica };
    
    let updatedList = [...aq.ods]; 
    const existingIndex = updatedList.findIndex(o => o.id === odsToSave.id); 
    if (existingIndex >= 0) updatedList[existingIndex] = odsToSave; else updatedList.push(odsToSave);
    
    // Riordino solo se emesso definitivamente
    if (statoDoc === StatoDocumento.EMESSO) { 
        const drafts = updatedList.filter(o => o.numero === 0 && o.id !== odsToSave.id); 
        const officials = updatedList.filter(o => o.numero > 0 || o.id === odsToSave.id); 
        officials.sort((a, b) => new Date(a.dataEmissione).getTime() - new Date(b.dataEmissione).getTime()); 
        const renumbered = officials.map((o, idx) => ({ ...o, numero: idx + 1 })); 
        updatedList = [...renumbered, ...drafts]; 
    }
    
    const updatedAQ = { ...aq, ods: updatedList }; 
    // SILENT SAVE
    await DataService.saveAQ(updatedAQ, true); 
    onUpdate(updatedAQ); 
    setShowEditor(false); 
    
    setActiveTab('EMESSI');
  };

  const handleRequestDelete = (id: string) => { 
      if (isLocked) return; 
      const target = aq.ods.find(o => o.id === id); 
      if (!target) return; 
      if (target.salRiferimento) { 
          const salInfo = aq.sals.find(s => s.id === target.salRiferimento); 
          const salNumber = salInfo ? salInfo.numero : '?'; 
          const salDate = salInfo ? formatDate(salInfo.dataRiferimento) : ''; 
          setBlockingAlert({ 
              title: "Impossibile Eliminare", 
              message: `L'Ordine di Servizio n. ${target.numero} risulta già contabilizzato nel SAL n. ${salNumber} del ${salDate}.\n\nPer procedere, è necessario prima annullare il relativo SAL dalla sezione Contabilità.` 
          }); 
          return; 
      } 
      setDeleteTarget(target); 
  };
  
  const executeDelete = async () => { 
      if (!deleteTarget) return; 
      const remaining = aq.ods.filter(o => o.id !== deleteTarget.id); 
      let updatedList = remaining; 
      if (deleteTarget.numero > 0) { 
          const drafts = remaining.filter(o => o.numero === 0); 
          const officials = remaining.filter(o => o.numero > 0).sort((a, b) => new Date(a.dataEmissione).getTime() - new Date(b.dataEmissione).getTime()); 
          const renumbered = officials.map((o, idx) => ({ ...o, numero: idx + 1 })); 
          updatedList = [...renumbered, ...drafts]; 
      } 
      const updatedAQ = { ...aq, ods: updatedList }; 
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true); 
      onUpdate(updatedAQ); 
      setDeleteTarget(null); 
      if(viewDraft && viewDraft.id === deleteTarget.id) setViewDraft(null); 
  };

  const [sameDatePreference, setSameDatePreference] = useState<string>('AFTER_ALL');

  useEffect(() => { 
      if (!correctionOdS || !correctionDate) return; 
      const officialOds = aq.ods.filter(o => o.numero > 0).sort((a, b) => new Date(a.dataEmissione).getTime() - new Date(b.dataEmissione).getTime()); 
      const currentIndex = officialOds.findIndex(o => o.id === correctionOdS.id); 
      
      let prevConstraint: ConstraintNode | null = null; 
      let nextConstraint: ConstraintNode | null = null; 
      
      if (currentIndex > 0) { 
          const prev = officialOds[currentIndex - 1]; 
          prevConstraint = { id: prev.id, date: prev.dataEmissione, type: `OdS n. ${prev.numero}`, role: 'PREV', label: 'OdS Precedente' }; 
      } else { 
          if (aq.dataConsegna) { 
              prevConstraint = { id: 'START', date: aq.dataConsegna, type: 'Consegna Lavori', role: 'PREV', label: 'Inizio Lavori' }; 
          } 
      } 
      
      if (currentIndex < officialOds.length - 1) { 
          const next = officialOds[currentIndex + 1]; 
          nextConstraint = { id: next.id, date: next.dataEmissione, type: `OdS n. ${next.numero}`, role: 'NEXT', label: 'OdS Successivo' }; 
      } 
      
      const targetDate = new Date(correctionDate); 
      const prevDate = prevConstraint ? new Date(prevConstraint.date) : null; 
      
      let isValid = true; 
      let errorMsg = undefined; 
      let renumberingImpact = null; 
      
      if (aq.dataConsegna && targetDate < new Date(aq.dataConsegna)) { 
          isValid = false; 
          errorMsg = `Data antecedente alla Consegna Lavori (${formatDate(aq.dataConsegna)})`; 
      } 
      
      const targetDateString = correctionDate.split('T')[0];
      const sameDateOrders = officialOds.filter(o => o.id !== correctionOdS.id && o.dataEmissione.startsWith(targetDateString));
      sameDateOrders.sort((a, b) => a.numero - b.numero);
      
      const sortedByDate = [...officialOds].filter(o => o.id !== correctionOdS.id); 
      sortedByDate.push({ ...correctionOdS, dataEmissione: correctionDate }); 
      
      sortedByDate.sort((a, b) => {
          const timeA = new Date(a.dataEmissione).getTime();
          const timeB = new Date(b.dataEmissione).getTime();
          if (timeA !== timeB) return timeA - timeB;
          
          if (a.id === correctionOdS.id) {
              if (sameDatePreference === 'BEFORE_ALL') return -1;
              if (sameDatePreference === 'AFTER_ALL') return 1;
              if (sameDatePreference.startsWith('AFTER_')) {
                  const afterId = sameDatePreference.replace('AFTER_', '');
                  if (b.id === afterId) return 1;
                  const afterIndex = sameDateOrders.findIndex(o => o.id === afterId);
                  const bIndex = sameDateOrders.findIndex(o => o.id === b.id);
                  return bIndex <= afterIndex ? 1 : -1;
              }
          } else if (b.id === correctionOdS.id) {
              if (sameDatePreference === 'BEFORE_ALL') return 1;
              if (sameDatePreference === 'AFTER_ALL') return -1;
              if (sameDatePreference.startsWith('AFTER_')) {
                  const afterId = sameDatePreference.replace('AFTER_', '');
                  if (a.id === afterId) return -1;
                  const afterIndex = sameDateOrders.findIndex(o => o.id === afterId);
                  const aIndex = sameDateOrders.findIndex(o => o.id === a.id);
                  return aIndex <= afterIndex ? -1 : 1;
              }
          }
          return 0;
      });
      
      const newIndex = sortedByDate.findIndex(o => o.id === correctionOdS.id); 
      const newNumber = newIndex + 1; 
      
      if (newNumber !== correctionOdS.numero) { 
          renumberingImpact = { oldNumber: correctionOdS.numero, newNumber: newNumber, willSwap: true }; 
      } 
      
      setTmAnalysis({ isValid, errorMsg, renumberingImpact, prevConstraint, nextConstraint, sameDateOrders }); 
  }, [correctionDate, correctionOdS, aq.ods, aq.dataConsegna, sameDatePreference]);

  const applyCorrection = async () => { 
      if (!correctionOdS || !tmAnalysis?.isValid) return; 
      
      let updatedOdsList = [...aq.ods]; 
      const targetDateString = correctionDate.split('T')[0];
      const sameDateOrders = updatedOdsList.filter(o => o.numero > 0 && o.id !== correctionOdS.id && o.dataEmissione.startsWith(targetDateString));
      sameDateOrders.sort((a, b) => a.numero - b.numero);
      
      let finalCorrectionDate = correctionDate;
      
      if (sameDateOrders.length > 0) {
          sameDateOrders.forEach((o, idx) => {
              const hour = 8 + idx * 2;
              const timeString = `${hour.toString().padStart(2, '0')}:00:00.000Z`;
              const updatedO = { ...o, dataEmissione: `${targetDateString}T${timeString}` };
              const index = updatedOdsList.findIndex(x => x.id === o.id);
              if (index >= 0) updatedOdsList[index] = updatedO;
          });
          
          if (sameDatePreference === 'BEFORE_ALL') {
              finalCorrectionDate = `${targetDateString}T07:00:00.000Z`;
          } else if (sameDatePreference === 'AFTER_ALL') {
              const lastHour = 8 + (sameDateOrders.length - 1) * 2;
              finalCorrectionDate = `${targetDateString}T${(lastHour + 1).toString().padStart(2, '0')}:00:00.000Z`;
          } else if (sameDatePreference.startsWith('AFTER_')) {
              const afterId = sameDatePreference.replace('AFTER_', '');
              const afterIndex = sameDateOrders.findIndex(o => o.id === afterId);
              if (afterIndex >= 0) {
                  const hour = 8 + afterIndex * 2;
                  finalCorrectionDate = `${targetDateString}T${(hour + 1).toString().padStart(2, '0')}:00:00.000Z`;
              }
          }
      }
      
      updatedOdsList = updatedOdsList.map(o => o.id === correctionOdS.id ? { ...o, dataEmissione: finalCorrectionDate, lastModifiedBy: currentUser.displayName || currentUser.username, dataUltimaModifica: new Date().toISOString() } : o); 
      
      const drafts = updatedOdsList.filter(o => o.numero === 0); 
      const officials = updatedOdsList.filter(o => o.numero > 0); 
      officials.sort((a, b) => new Date(a.dataEmissione).getTime() - new Date(b.dataEmissione).getTime()); 
      const renumberedOfficials = officials.map((o, idx) => ({ ...o, numero: idx + 1 })); 
      updatedOdsList = [...renumberedOfficials, ...drafts]; 
      
      const updatedAQ = { ...aq, ods: updatedOdsList }; 
      
      // SILENT SAVE
      await DataService.saveAQ(updatedAQ, true); 
      onUpdate(updatedAQ); 
      setCorrectionOdS(null); 
  };

  const NavButton = ({ active, onClick, icon: Icon, label, colorScheme }: any) => {
      const colors: any = { blue: "from-blue-500 to-indigo-600 shadow-blue-500/30 border-blue-400/20", amber: "from-amber-400 to-orange-600 shadow-orange-500/30 border-orange-400/20" };
      return ( <button onClick={onClick} className={`group px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase transition-all duration-300 flex flex-col items-center justify-center gap-1.5 min-w-[5.5rem] relative border z-10 ${active ? `bg-gradient-to-br ${colors[colorScheme]} text-white shadow-lg -translate-y-1` : `bg-slate-900/50 border-transparent text-slate-500 hover:bg-slate-800 hover:text-${colorScheme === 'blue' ? 'blue-400' : 'amber-400'}`}`}><Icon size={20} className={`transition-transform duration-300 ${active ? 'scale-110' : 'group-hover:scale-110'}`}/><span className="leading-none tracking-wide">{label}</span></button> );
  };

  // Helper per ottenere il numero corrente per il titolo dell'editor
  const getEditorTitleNumber = () => {
      // Se stiamo modificando un esistente ufficiale, usa il suo numero
      const existing = aq.ods.find(o => o.id === currentOdSId);
      if (existing && existing.numero > 0) return existing.numero;
      
      // Se stiamo creando o modificando bozza promossa, usa il numero dal wizard state
      return wizardData.numero;
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 pb-24 relative">
      
      {/* AGGIUNTO: OVERLAY DI CARICAMENTO AI */}
      <AiLoadingOverlay isGenerating={isGenerating} progressLabel="Redazione Ordine di Servizio in corso..." />

      {isLocked && (<div className="bg-red-900/90 text-white p-4 rounded-2xl shadow-lg border border-red-500/30 flex items-center justify-between mb-4 sticky top-2 z-50 backdrop-blur-md"><div className="flex items-center gap-3"><div className="p-2 bg-white/20 rounded-full"><Lock size={20}/></div><div><h4 className="font-bold uppercase text-xs tracking-wider">{hasFinalState ? 'Stato Finale Emesso' : 'Fase Esecutiva Terminata'}</h4><p className="text-[10px] opacity-80">L'emissione di nuovi Ordini di Servizio è bloccata.</p></div></div><div className="bg-white/10 px-3 py-1 rounded-lg text-[10px] font-bold uppercase border border-white/20">Sola Lettura</div></div>)}

      {/* MODIFICA: OfficialOdsList riceve allOdsForRegister */}
      {activeTab === 'EMESSI' ? (<div className="animate-in fade-in slide-in-from-bottom-2"><OfficialOdsList odsList={allOdsForRegister} getSalNumber={getSalNumber} onEdit={openEditOdS} onDelete={isLocked ? () => {} : handleRequestDelete} onCorrectDate={handleCorrectionClick} onUpdateTitle={handleUpdateTitle}/></div>) : (<div className="animate-in fade-in slide-in-from-bottom-2"><DraftOdsList draftList={draftOdS} onView={(draft) => setViewDraft(draft)} onDelete={isLocked ? () => {} : handleRequestDelete} onUpdateTitle={handleUpdateTitle} aq={aq} /></div>)}

      <div className="fixed bottom-0 lg:left-72 left-0 right-0 z-[60] bg-slate-900/80 backdrop-blur-xl border-t border-white/10 p-4 pb-safe shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] transition-all duration-300">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 max-w-[1600px] mx-auto w-full">
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar w-full md:w-auto justify-center md:justify-start py-1"><NavButton active={activeTab === 'EMESSI'} onClick={() => setActiveTab('EMESSI')} icon={LayoutList} label="Registro" colorScheme="blue" /><NavButton active={activeTab === 'BOZZE'} onClick={() => setActiveTab('BOZZE')} icon={StickyNote} label="Programmazione" colorScheme="amber"/></div>
              <div className="w-full md:w-auto flex justify-center md:justify-end gap-3">
                  {activeTab === 'EMESSI' && officialOdS.length > 0 && (<button onClick={handlePrintRegister} className="bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 px-6 py-3.5 rounded-2xl font-bold uppercase text-xs shadow-sm flex items-center justify-center gap-2 transition-all"><Printer size={18}/> <span className="hidden md:inline">Stampa Registro</span></button>)}
                  {activeTab === 'EMESSI' ? (<button onClick={openNewOdS} disabled={!canCreateOdS} className={`w-full md:w-auto px-8 py-3.5 rounded-2xl font-black uppercase text-xs shadow-xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02] ${!canCreateOdS ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700' : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-blue-600/30 border border-blue-500/20'}`}>{!canCreateOdS ? (isLocked ? <Ban size={16}/> : <Lock size={16}/>) : <Plus size={18}/>} {!canCreateOdS ? (hasFinalState ? "Stato Finale Emesso" : (isExecutionLocked ? "Fase Terminata" : "In Attesa Consegna")) : "Nuovo Ordine"}</button>) : (<button onClick={openNewDraft} disabled={!canCreateOdS} className={`w-full md:w-auto px-8 py-3.5 rounded-2xl font-black uppercase text-xs shadow-xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02] ${!canCreateOdS ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700' : 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-orange-500/30 border border-amber-500/20'}`}>{!canCreateOdS ? (isLocked ? <Ban size={16}/> : <Lock size={16}/>) : <PenTool size={18}/>} {!canCreateOdS ? (hasFinalState ? "Stato Finale Emesso" : (isExecutionLocked ? "Fase Terminata" : "In Attesa Consegna")) : "Nuovo Appunto"}</button>)}
              </div>
          </div>
      </div>

      <DraftCreationModal isOpen={isDraftModalOpen} onClose={() => setIsDraftModalOpen(false)} onSave={handleSaveDraft} aq={aq}/>
      <DraftDetailModal draft={viewDraft} onClose={() => setViewDraft(null)} onSave={handleSaveDraft} onPromote={handlePromoteDraft} onDelete={handleRequestDelete} aq={aq}/>
      <OfficialOdsWizard isOpen={isWizardOpen} onClose={() => setIsWizardOpen(false)} onGenerate={handleGenerateOdS} isGenerating={isGenerating} initialData={wizardData} minDate={aq.dataConsegna || ''} maxDate={contractDeadline} />
      <OdsTimeMachineModal correctionOdS={correctionOdS} analysis={tmAnalysis} correctionDate={correctionDate} onClose={() => setCorrectionOdS(null)} onDateChange={setCorrectionDate} onConfirm={applyCorrection} sameDatePreference={sameDatePreference} setSameDatePreference={setSameDatePreference}/>

        {/* MODALE DI BLOCCO (Already in SAL) */}
        {blockingAlert && (
            <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 border-4 border-red-50 relative">
                    <button onClick={() => setBlockingAlert(null)} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400"/></button>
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

        {/* MODALE CONFERMA ELIMINAZIONE */}
        {deleteTarget && (
            <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border-4 border-red-50 animate-in zoom-in-95 relative">
                    <button onClick={() => setDeleteTarget(null)} className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400"/></button>
                    <div className="flex flex-col items-center text-center">
                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100">
                            <Trash2 size={32}/>
                        </div>
                        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">
                            Elimina Ordine
                        </h3>
                        <p className="text-sm text-slate-600 font-medium mb-6 leading-relaxed">
                            Stai per eliminare l'Ordine di Servizio <strong>{deleteTarget.numero > 0 ? `n. ${deleteTarget.numero}` : 'Bozza'}</strong>.
                            <br/>L'operazione è irreversibile.
                        </p>
                        <div className="flex gap-3 w-full">
                            <button onClick={() => setDeleteTarget(null)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs tracking-wider">Annulla</button>
                            <button onClick={executeDelete} className="flex-[1.5] py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 uppercase text-xs tracking-wider shadow-lg shadow-red-200">
                                Conferma Eliminazione
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}

      {showEditor && (
          <DocumentEditor 
              title={`OdS n. ${getEditorTitleNumber()}`} 
              initialContent={editorContent} 
              onClose={() => setShowEditor(false)} 
              onSave={handleEditorSave} 
              printHeaderData={aq.stazioneAppaltante} 
              initialStatus={aq.ods.find(o => o.id === currentOdSId)?.statoDocumento} 
              editorName={currentUser.displayName || currentUser.username}
              userAssets={currentUser ? { signature: currentUser.signature, stamp: currentUser.stamp } : undefined}
              currentUsername={currentUser.username} 
          />
      )}
      
      {showPrintPreview && (
          <DocumentEditor
              title="Registro Ordini di Servizio"
              initialContent={printContent}
              onClose={() => setShowPrintPreview(false)}
              onSave={() => setShowPrintPreview(false)} 
              initialStatus={undefined}
              isReport={true} 
              printHeaderData={aq.stazioneAppaltante}
              userAssets={currentUser ? { signature: currentUser.signature, stamp: currentUser.stamp } : undefined}
              currentUsername={currentUser.username} 
          />
      )}
    </div>
  );
};

export default OrdiniServizioManager;
