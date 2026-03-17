
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Calculator, FileText, CheckCircle2, ShieldAlert, Lock, Unlock, Trash2, Save, BookOpen, AlertTriangle, Lightbulb, Scale, Clock, AlertOctagon, RotateCcw, TrendingUp, TrendingDown, FileSignature, BookText, PenLine, FileCheck, Edit3 } from 'lucide-react';
import { AccordoQuadro, PeriziaVariante, StatoVariante, StatoDocumento, User } from '../../../../types';
import { formatCurrency, formatDate } from '../../../../constants';
import DocumentEditor from '../../../../components/shared/DocumentEditor';

// Import Steps per Editing Mode
import Step0Motivations from './wizard/steps/Step0Motivations';
import Step1TimeAnalysis from './wizard/steps/Step1TimeAnalysis'; 
import Step1Economic from './wizard/steps/Step1Economic';
import Step2Documents from './wizard/steps/Step2Documents';
import Step3Summary from './wizard/steps/Step3Summary';

interface DettaglioVarianteProps {
    aq: AccordoQuadro;
    existingVariant?: PeriziaVariante;
    onClose: () => void;
    onSave: (variant: PeriziaVariante) => Promise<void> | void;
    onRequestDelete: (id: string) => void;
    originalContractAmount?: number;
    cumulativeApprovedDeltas?: number;
    currentUser?: User;
}

type TabType = 'MOTIVAZIONI' | 'TEMPI' | 'QE_VARIANTE' | 'ATTI' | 'APPROVAZIONE';

const DettaglioVariante: React.FC<DettaglioVarianteProps> = ({ 
    aq, existingVariant, onClose, onSave, onRequestDelete,
    originalContractAmount = 0, cumulativeApprovedDeltas = 0, currentUser 
}) => {
    const [activeTab, setActiveTab] = useState<TabType>('MOTIVAZIONI');
    
    // --- INIZIALIZZAZIONE DRAFT ---
    const getInitialQEPre = () => {
        const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
        const latestVariant = approvedVariants.length > 0
            ? [...approvedVariants].sort((a, b) => b.numero - a.numero)[0]
            : null;
        return latestVariant ? latestVariant.quadroEconomicoPost : aq.quadroEconomico;
    };

    const initialDraft: PeriziaVariante = existingVariant || {
        id: `VAR-${Date.now()}`,
        numero: (aq.varianti?.length || 0) + 1,
        stato: StatoVariante.BOZZA,
        dataApprovazione: new Date().toISOString().split('T')[0],
        causale: 'IMPREVISTO',
        descrizioneTecnica: '',
        impattoTempi: 0,
        deltaLavori: 0,
        deltaSicurezza: 0,
        deltaImprevisti: 0,
        deltaDuvri: 0,
        deltaIncentivi: 0,
        quadroEconomicoPre: JSON.parse(JSON.stringify(getInitialQEPre())), 
        quadroEconomicoPost: JSON.parse(JSON.stringify(getInitialQEPre())) 
    };

    const [draft, setDraft] = useState<PeriziaVariante>(initialDraft);

    const [isTechnicalLocked, setIsTechnicalLocked] = useState(false); 
    const [isEditingTechnical, setIsEditingTechnical] = useState(false);
    const [snapshot, setSnapshot] = useState<PeriziaVariante | null>(null);

    const [alertMessage, setAlertMessage] = useState<string | null>(null);
    const [showLockConfirmModal, setShowLockConfirmModal] = useState(false);
    const [showEditWarningModal, setShowEditWarningModal] = useState(false);
    const [showApproveModal, setShowApproveModal] = useState(false); 
    const [editorConfig, setEditorConfig] = useState<{ title: string, content: string, type: 'RELAZIONE' | 'RELAZIONE_VARIANTE' | 'SOTTOMISSIONE' } | null>(null);

    // STATO PER MODIFICA ATTO APPROVAZIONE
    const [isEditingAtto, setIsEditingAtto] = useState(false);
    const [showAttoAlert, setShowAttoAlert] = useState(false);

    useEffect(() => {
        if (existingVariant) {
            setDraft(existingVariant);
            // Se esiste data perizia e relazione variante, consideriamo la fase tecnica bloccata
            if (existingVariant.stato === StatoVariante.BOZZA && (existingVariant.dataPerizia || existingVariant.relazioneVarianteGenerata)) {
                setIsTechnicalLocked(true);
            }
        }
    }, [existingVariant]);

    const isApproved = draft.stato === StatoVariante.APPROVATA;
    const isTechnicalReadOnly = (isTechnicalLocked && !isEditingTechnical);

    const handleUpdateDraft = (updatedDraft: PeriziaVariante) => setDraft(updatedDraft);
    const handleDocsUpdate = (docs: { qeComparativo?: string, relazione?: string, relazioneVariante?: string, sottomissione?: string, dataPerizia?: string }) => { setDraft(prev => { const updated = { ...prev, ...docs, qeComparativoGenerato: docs.qeComparativo !== undefined ? docs.qeComparativo : prev.qeComparativoGenerato, relazioneVarianteGenerata: docs.relazioneVariante !== undefined ? docs.relazioneVariante : prev.relazioneVarianteGenerata, relazioneGenerata: docs.relazione !== undefined ? docs.relazione : prev.relazioneGenerata, attoSottomissioneGenerato: docs.sottomissione !== undefined ? docs.sottomissione : prev.attoSottomissioneGenerato }; onSave(updated); return updated; }); };
    const handleSaveDraft = () => onSave(draft); 
    const handleDelete = () => { const isPersisted = aq.varianti?.some(v => v.id === draft.id); if (isPersisted) onRequestDelete(draft.id); else onClose(); };

    const openDocumentEditor = (type: 'RELAZIONE' | 'RELAZIONE_VARIANTE' | 'SOTTOMISSIONE') => { let content = ''; let title = ''; if (type === 'RELAZIONE_VARIANTE') { content = draft.relazioneVarianteGenerata || ''; title = 'Relazione e Giustificativa DL'; } else if (type === 'RELAZIONE') { content = draft.relazioneGenerata || ''; title = 'Relazione del RUP'; } else { content = draft.attoSottomissioneGenerato || ''; title = 'Atto di Sottomissione'; } if (!content) { setAlertMessage("Il documento selezionato non è stato generato o è vuoto."); return; } setEditorConfig({ title, content, type }); };
    const saveDocumentFromEditor = async (content: string) => { if (!editorConfig) return; let updatedDraft = { ...draft }; if (editorConfig.type === 'RELAZIONE_VARIANTE') updatedDraft.relazioneVarianteGenerata = content; else if (editorConfig.type === 'RELAZIONE') updatedDraft.relazioneGenerata = content; else updatedDraft.attoSottomissioneGenerato = content; setDraft(updatedDraft); await onSave(updatedDraft); setEditorConfig(null); };

    const validateTechnicalPhase = () => { const errors: string[] = []; if (!draft.scenario) errors.push("Sezione Motivazioni: Seleziona uno Scenario."); if (!draft.descrizioneTecnica || draft.descrizioneTecnica.length < 20) errors.push("Sezione Motivazioni: Inserisci una Descrizione Tecnica valida (>20 car.)."); return errors; };
    const validateDocsPhase = () => { const errors: string[] = []; if (!draft.dataPerizia) errors.push("Sezione Atti: Inserisci la Data della Perizia."); if (!draft.relazioneVarianteGenerata) errors.push("Sezione Atti: Genera la Relazione Tecnica."); return errors; };
    const handleTabChange = (newTab: TabType) => { if (isEditingTechnical) { if (newTab === 'ATTI' || newTab === 'APPROVAZIONE') return; setActiveTab(newTab); return; } if (newTab === 'ATTI' || newTab === 'APPROVAZIONE') { const techErrors = validateTechnicalPhase(); if (techErrors.length > 0) { setAlertMessage(`Per procedere, completa prima le sezioni tecniche:\n\n• ${techErrors.join('\n• ')}`); return; } if (!isTechnicalLocked && newTab === 'ATTI') { setShowLockConfirmModal(true); return; } } if (newTab === 'APPROVAZIONE') { const docErrors = validateDocsPhase(); if (docErrors.length > 0) { setAlertMessage(`Per procedere all'approvazione, completa gli Atti Amministrativi:\n\n• ${docErrors.join('\n• ')}`); return; } } setActiveTab(newTab); };
    const confirmLock = () => { setIsTechnicalLocked(true); setShowLockConfirmModal(false); setActiveTab('ATTI'); onSave(draft); };
    const startEditing = () => { setSnapshot(JSON.parse(JSON.stringify(draft))); setShowEditWarningModal(true); };
    const confirmStartEditing = () => { setShowEditWarningModal(false); setIsEditingTechnical(true); setActiveTab('MOTIVAZIONI'); };
    
    // --- FUNZIONE DI SALVATAGGIO MODIFICHE TECNICHE ---
    const saveEditing = () => { 
        // RESET DOCUMENTI: Se cambiano i dati tecnici, i documenti vecchi non sono più validi.
        const updatedDraft = {
            ...draft,
            relazioneVarianteGenerata: undefined,
            relazioneGenerata: undefined,
            attoSottomissioneGenerato: undefined,
            qeComparativoGenerato: undefined // Anche se virtuale, lo resetto per pulizia
            // Nota: Manteniamo la dataPerizia per comodità, ma i contenuti vengono azzerati
        };

        setDraft(updatedDraft); 
        setIsEditingTechnical(false); 
        setSnapshot(null); 
        onSave(updatedDraft); 
    };

    const cancelEditing = () => { if (snapshot) setDraft(snapshot); setIsEditingTechnical(false); setSnapshot(null); };
    
    const handleRequestApprove = () => { 
        const errors = []; 
        if (!draft.relazioneVarianteGenerata) errors.push("Relazione Tecnica DL mancante.");
        if (!draft.relazioneGenerata) errors.push("Relazione del RUP mancante.");
        if (!draft.attoSottomissioneGenerato) errors.push("Atto di Sottomissione mancante.");
        
        if (errors.length > 0) { 
            setAlertMessage(`IMPOSSIBILE APPROVARE\n\nCompleta la generazione dei documenti:\n• ${errors.join('\n• ')}`); 
            return; 
        } 

        if (!draft.quadroEconomicoPost || !draft.quadroEconomicoPost.totaleComplessivo) {
             setAlertMessage("Errore nei dati economici: Quadro Economico Post-Variante non valido.");
             return;
        }

        setShowApproveModal(true);
    };

    const confirmApprove = () => {
        try {
            const finalized = { ...draft, stato: StatoVariante.APPROVATA }; 
            onSave(finalized); 
            setShowApproveModal(false);
            onClose(); 
        } catch (e) {
            console.error(e);
            setAlertMessage("Errore durante il salvataggio. Riprova.");
        }
    };

    // Handler per conferma sblocco atto
    const confirmUnlockAtto = () => {
        setIsEditingAtto(true);
        setShowAttoAlert(false);
    };

    // Handler per salvataggio e blocco atto
    const saveAndLockAtto = () => {
        setIsEditingAtto(false);
        onSave(draft); // Ensure persistence
    };

    if (isApproved) {
        const deltaTotal = (draft.deltaLavori || 0) + (draft.deltaSicurezza || 0);
        const isIncrease = deltaTotal >= 0;
        return (
            <div className="flex flex-col h-full bg-slate-50 animate-in fade-in pb-20">
                <div className="bg-slate-900 text-white p-8 pb-12 shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none"><CheckCircle2 size={200}/></div>
                    <div className="flex justify-between items-start relative z-10"><div><div className="flex items-center gap-3 mb-2"><button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"><ArrowLeft size={20}/></button><span className="bg-emerald-500 text-white px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider shadow-sm">Variante Approvata</span><span className="text-slate-400 text-xs font-bold uppercase flex items-center gap-1"><Clock size={12}/> Del {formatDate(draft.dataApprovazione)}</span></div><h2 className="text-4xl font-black uppercase tracking-tighter mb-2">Perizia di Variante n. {draft.numero}</h2><p className="text-indigo-200 text-sm font-medium max-w-2xl">{draft.causale} - {draft.descrizioneTecnica}</p></div><div className="text-right"><p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Impatto Economico</p><div className={`text-3xl font-black flex items-center justify-end gap-2 ${isIncrease ? 'text-white' : 'text-emerald-400'}`}>{isIncrease ? <TrendingUp size={28}/> : <TrendingDown size={28}/>} {formatCurrency(Math.abs(deltaTotal))}</div><p className="text-xs text-slate-500 font-medium mt-1">Nuovo Contratto: {formatCurrency(draft.quadroEconomicoPost.importoContrattuale)}</p></div></div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar p-8 mt-4 relative z-20">
                    
                    {/* ATTO DI APPROVAZIONE - CON BLOCCO DI SICUREZZA */}
                    <div className={`border-2 p-6 rounded-2xl mb-8 flex items-center gap-6 shadow-sm transition-all ${isEditingAtto ? 'bg-amber-50 border-amber-300 ring-4 ring-amber-100' : 'bg-emerald-50 border-emerald-200'}`}>
                        <div className={`p-4 rounded-2xl transition-colors ${isEditingAtto ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                            <FileCheck size={32}/>
                        </div>
                        <div className="flex-1">
                            <p className={`font-black uppercase text-sm tracking-wide mb-1 ${isEditingAtto ? 'text-amber-800' : 'text-emerald-800'}`}>ATTO DI APPROVAZIONE</p>
                            <input 
                                type="text" 
                                disabled={!isEditingAtto}
                                placeholder="Inserisci Estremi Atto (es. Determina n. 123 del 01/01/2024)..." 
                                value={draft.estremiAttoApprovazione || ''} 
                                onChange={(e) => { const updated = { ...draft, estremiAttoApprovazione: e.target.value }; setDraft(updated); onSave(updated); }} 
                                onKeyDown={(e) => { if (e.key === 'Enter') saveAndLockAtto(); }}
                                className={`text-2xl font-black w-full bg-transparent outline-none transition-all placeholder:text-opacity-50 ${isEditingAtto ? 'text-slate-900 border-b-2 border-amber-400 placeholder:text-amber-800' : 'text-slate-700 border-transparent cursor-not-allowed opacity-80'}`}
                            />
                        </div>
                        <div>
                            {!isEditingAtto ? (
                                <button 
                                    onClick={() => setShowAttoAlert(true)} 
                                    className="p-3 bg-white border border-emerald-200 text-emerald-600 rounded-xl hover:bg-emerald-100 hover:text-emerald-800 transition-all shadow-sm group"
                                    title="Modifica Estremi Atto"
                                >
                                    <Edit3 size={20} className="group-hover:scale-110 transition-transform"/>
                                </button>
                            ) : (
                                <button 
                                    onClick={saveAndLockAtto}
                                    className="px-4 py-3 bg-amber-500 text-white rounded-xl font-bold uppercase text-xs shadow-lg hover:bg-amber-600 transition-all flex items-center gap-2"
                                >
                                    <Save size={16}/> Salva
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                        <div className="xl:col-span-1 space-y-8"><h4 className="text-lg font-black text-slate-700 uppercase tracking-tight">Dati & Documenti</h4><div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-4"><div className="p-4 bg-purple-50 text-purple-600 rounded-2xl"><Clock size={32}/></div><div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Impatto Temporale</p><p className="text-xl font-black text-slate-800">{draft.impattoTempi > 0 ? `+${draft.impattoTempi} Giorni` : 'Nessuna Proroga'}</p></div></div><div className="space-y-3">{[ { type: 'RELAZIONE_VARIANTE', label: 'Relazione Tecnica DL', icon: BookText, exists: !!draft.relazioneVarianteGenerata }, { type: 'RELAZIONE', label: 'Relazione RUP', icon: FileText, exists: !!draft.relazioneGenerata }, { type: 'SOTTOMISSIONE', label: 'Atto di Sottomissione', icon: FileSignature, exists: !!draft.attoSottomissioneGenerato }, ].map((doc: any) => (<div key={doc.type} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between hover:border-indigo-300 transition-all group"><div className="flex items-center gap-4"><div className="p-2 bg-slate-50 text-slate-500 rounded-xl group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors"><doc.icon size={20}/></div><span className="text-sm font-bold text-slate-700">{doc.label}</span></div><button onClick={() => openDocumentEditor(doc.type)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Visualizza / Modifica"><PenLine size={18}/></button></div>))}</div><div className="bg-slate-100 p-5 rounded-2xl border border-slate-200"><p className="text-xs text-slate-500 font-medium leading-relaxed"><strong>Nota:</strong> I documenti possono essere visualizzati e modificati testualmente. Le modifiche verranno salvate.</p></div></div>
                        <div className="xl:col-span-2"><h4 className="text-lg font-black text-slate-700 uppercase tracking-tight mb-6">Quadro Economico Comparativo</h4><div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6"><Step1Economic draft={draft} aq={aq} onUpdate={() => {}} readOnly={true} originalContractAmount={originalContractAmount} cumulativeApprovedDeltas={cumulativeApprovedDeltas}/></div></div>
                    </div>
                </div>

                {/* MODALE CONFERMA SBLOCCO ATTO */}
                {showAttoAlert && (
                    <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                        <div className="bg-white max-w-sm w-full rounded-[2.5rem] p-8 shadow-2xl border-4 border-amber-100 animate-in zoom-in-95">
                            <div className="flex flex-col items-center text-center">
                                <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-amber-50 ring-4 ring-white"><AlertTriangle size={32}/></div>
                                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-3">Modifica Atto</h3>
                                <p className="text-sm text-slate-600 font-medium leading-relaxed mb-6">
                                    Stai per modificare gli estremi di un atto già consolidato.
                                    <br/><br/>
                                    <span className="text-xs bg-amber-50 text-amber-800 px-2 py-1 rounded border border-amber-200">Questa operazione viene tracciata.</span>
                                </p>
                                <div className="flex gap-3 w-full">
                                    <button onClick={() => setShowAttoAlert(false)} className="flex-1 py-3 bg-slate-100 font-bold rounded-xl text-slate-600 hover:bg-slate-200 uppercase text-xs">Annulla</button>
                                    <button onClick={confirmUnlockAtto} className="flex-1 py-3 bg-amber-500 text-white font-black rounded-xl hover:bg-amber-600 shadow-lg uppercase text-xs">Procedi</button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {editorConfig && (<DocumentEditor title={editorConfig.title} initialContent={editorConfig.content} onClose={() => setEditorConfig(null)} onSave={(c) => saveDocumentFromEditor(c)} printHeaderData={aq.stazioneAppaltante} initialStatus={StatoDocumento.EMESSO} userAssets={currentUser ? { signature: currentUser.signature, stamp: currentUser.stamp } : undefined} currentUsername={currentUser?.username} />)}
            </div>
        );
    }

    const NavButton = ({ active, onClick, icon: Icon, label, colorScheme, disabled, locked }: any) => {
        const colors: any = { emerald: "from-emerald-500 to-teal-600 shadow-emerald-500/30 border-emerald-400/20", violet: "from-violet-500 to-purple-600 shadow-purple-500/30 border-purple-400/20", sky: "from-sky-500 to-blue-600 shadow-sky-500/30 border-sky-400/20", amber: "from-amber-500 to-orange-600 shadow-orange-500/30 border-orange-400/20", indigo: "from-indigo-500 to-blue-600 shadow-indigo-500/30 border-indigo-400/20" };
        return ( <button onClick={() => !disabled && onClick()} disabled={disabled} className={`group px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase transition-all duration-300 flex flex-col items-center justify-center gap-1.5 min-w-[5.5rem] relative border z-10 ${active ? `bg-gradient-to-br ${colors[colorScheme]} text-white shadow-lg -translate-y-1` : disabled ? 'bg-slate-900/30 border-transparent text-slate-600 cursor-not-allowed opacity-50' : `bg-slate-900/50 border-transparent text-slate-500 hover:bg-slate-800 hover:text-${colorScheme === 'emerald' ? 'emerald-400' : (colorScheme === 'violet' ? 'violet-400' : (colorScheme === 'amber' ? 'amber-400' : 'sky-400'))}`}`}><div className="relative">{locked && <div className="absolute -top-3 -right-3 bg-slate-800 rounded-full p-1 border border-slate-600 shadow-md"><Lock size={10} className="text-slate-400"/></div>}<Icon size={20} className={`transition-transform duration-300 ${active ? 'scale-110' : 'group-hover:scale-110'}`}/></div><span className="leading-none tracking-wide">{label}</span></button> );
    };

    return (
        <div className="flex flex-col h-full animate-in fade-in slide-in-from-right-4 pb-24 relative">
            {alertMessage && (<div className="absolute inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"><div className="bg-white w-full max-w-sm rounded-[2rem] p-8 shadow-2xl border-4 border-red-50 text-center animate-in zoom-in-95"><div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4"><ShieldAlert size={32}/></div><h3 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-4">Attenzione</h3><p className="text-sm text-slate-600 font-medium whitespace-pre-line mb-6 leading-relaxed">{alertMessage}</p><button onClick={() => setAlertMessage(null)} className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl uppercase text-xs tracking-widest shadow-lg hover:bg-black transition-all">Ho Capito</button></div></div>)}
            
            {/* HEADER TOOLBAR */}
            <div className={`p-6 rounded-[2rem] shadow-lg mb-6 flex justify-between items-center ${isEditingTechnical ? 'bg-amber-50 border-2 border-amber-200' : 'bg-white border border-slate-200 text-slate-900'}`}>
                <div className="flex items-center gap-4">
                    <button onClick={onClose} disabled={isEditingTechnical} className={`p-2 rounded-full transition-colors ${isEditingTechnical ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'hover:bg-slate-100'}`}><ArrowLeft size={24}/></button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h2 className="text-2xl font-black uppercase tracking-tight">Perizia di Variante n. {draft.numero}</h2>
                            <span className="bg-amber-400 text-amber-900 text-[10px] px-2 py-0.5 rounded font-bold uppercase">Bozza</span>
                            {isEditingTechnical && <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded font-bold uppercase animate-pulse">MODIFICA DATI TECNICI</span>}
                        </div>
                        <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-indigo-500"><BookOpen size={12}/> Art. 120 D.Lgs. 36/2023</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-3">
                    {/* TASTO APPROVAZIONE */}
                    {isTechnicalLocked && !isEditingTechnical && (
                        <button 
                            onClick={handleRequestApprove} 
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-black text-xs uppercase flex items-center gap-2 transition-all shadow-lg hover:scale-105"
                        >
                            <CheckCircle2 size={16}/> Approva
                        </button>
                    )}

                    {isTechnicalLocked && !isEditingTechnical && (
                        <button onClick={startEditing} className="bg-white border-2 border-slate-200 text-slate-600 px-4 py-2 rounded-xl font-bold text-xs uppercase flex items-center gap-2 transition-all hover:bg-slate-50 hover:border-slate-300">
                            <Unlock size={14}/> Modifica Dati Tecnici
                        </button>
                    )}
                    
                    {isEditingTechnical && (
                        <>
                            <button onClick={cancelEditing} className="bg-white border border-slate-200 text-slate-500 px-4 py-2 rounded-xl font-bold text-xs uppercase flex items-center gap-2 transition-all hover:bg-slate-50">
                                <RotateCcw size={14}/> Annulla
                            </button>
                            <button onClick={saveEditing} className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-xl font-black text-xs uppercase flex items-center gap-2 transition-all shadow-lg">
                                <Save size={16}/> Salva Modifiche
                            </button>
                        </>
                    )}
                    
                    {!isEditingTechnical && (
                        <button onClick={handleSaveDraft} className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-2 rounded-xl font-bold text-xs uppercase flex items-center gap-2 transition-all">
                            <Save size={16}/> Salva Bozza
                        </button>
                    )}
                    
                    {!isEditingTechnical && (
                        <button onClick={handleDelete} className="bg-red-50 hover:bg-red-100 text-red-600 px-4 py-2 rounded-xl font-bold text-xs uppercase flex items-center gap-2 transition-all">
                            <Trash2 size={16}/> {aq.varianti?.some(v => v.id === draft.id) ? 'Elimina' : 'Annulla'}
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar px-1">
                {activeTab === 'MOTIVAZIONI' && <Step0Motivations draft={draft} aq={aq} onUpdate={handleUpdateDraft} readOnly={isTechnicalReadOnly}/>}
                {activeTab === 'TEMPI' && <Step1TimeAnalysis draft={draft} aq={aq} onUpdate={handleUpdateDraft} readOnly={isTechnicalReadOnly}/>}
                {activeTab === 'QE_VARIANTE' && <Step1Economic draft={draft} aq={aq} onUpdate={handleUpdateDraft} readOnly={isTechnicalReadOnly} originalContractAmount={originalContractAmount} cumulativeApprovedDeltas={cumulativeApprovedDeltas}/>}
                {activeTab === 'ATTI' && <Step2Documents draft={draft} aq={aq} onUpdate={handleDocsUpdate} readOnly={false} />}
                {activeTab === 'APPROVAZIONE' && (
                    <div className="space-y-8">
                        <Step3Summary draft={draft} />
                    </div>
                )}
            </div>

            <div className={`fixed bottom-0 lg:left-72 left-0 right-0 z-[60] backdrop-blur-xl border-t p-4 pb-safe shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] transition-all duration-300 ${isEditingTechnical ? 'bg-amber-900/90 border-amber-500/30' : 'bg-slate-900/80 border-white/10'}`}>
                <div className="flex flex-col md:flex-row items-center justify-between gap-3 max-w-[1600px] mx-auto w-full">
                    <div className="flex items-center gap-3 overflow-x-auto no-scrollbar w-full md:w-auto justify-center md:justify-start py-1">
                        <NavButton active={activeTab === 'MOTIVAZIONI'} onClick={() => handleTabChange('MOTIVAZIONI')} icon={Lightbulb} label="Motivazioni" colorScheme="amber" />
                        <NavButton active={activeTab === 'TEMPI'} onClick={() => handleTabChange('TEMPI')} icon={Clock} label="Analisi Tempi" colorScheme="indigo" />
                        <NavButton active={activeTab === 'QE_VARIANTE'} onClick={() => handleTabChange('QE_VARIANTE')} icon={Calculator} label="QE Variante" colorScheme="emerald" />
                        <NavButton active={activeTab === 'ATTI'} onClick={() => handleTabChange('ATTI')} icon={FileText} label="Atti Amm." colorScheme="violet" locked={!isTechnicalLocked || isEditingTechnical} disabled={isEditingTechnical} />
                        <NavButton active={activeTab === 'APPROVAZIONE'} onClick={() => handleTabChange('APPROVAZIONE')} icon={CheckCircle2} label="Approvazione" colorScheme="sky" locked={!isTechnicalLocked || isEditingTechnical} disabled={isEditingTechnical} />
                    </div>
                </div>
            </div>

            {/* MODALS */}
            {showLockConfirmModal && (
                <div className="fixed inset-0 z-[300] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
                    <div className="bg-white max-w-md w-full rounded-[2.5rem] p-8 shadow-2xl border-4 border-emerald-50 animate-in zoom-in-95">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6 shadow-xl"><CheckCircle2 size={40}/></div>
                            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">Conferma Dati Tecnici</h3>
                            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-left w-full mb-6 mt-2"><p className="text-sm text-slate-600 font-medium leading-relaxed">Stai per passare alla generazione degli atti amministrativi.<br/><br/><strong>Le sezioni Motivazioni, Tempi e QE verranno bloccate</strong> per garantire la coerenza dei documenti che andrai a generare.</p></div>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setShowLockConfirmModal(false)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs tracking-wider">Indietro</button>
                                <button onClick={confirmLock} className="flex-[1.5] py-4 bg-emerald-600 text-white font-black rounded-2xl hover:bg-emerald-700 shadow-lg transition-all uppercase text-xs tracking-wider flex items-center justify-center gap-2"><Lock size={16}/> Conferma e Procedi</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showEditWarningModal && (
                <div className="fixed inset-0 z-[300] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
                    <div className="bg-white max-w-md w-full rounded-[2.5rem] p-8 shadow-2xl border-4 border-amber-100 animate-in zoom-in-95">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-20 h-20 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-6 shadow-xl"><AlertOctagon size={40}/></div>
                            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">Modifica Dati Consolidati</h3>
                            <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-left w-full mb-6 mt-2"><p className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2 flex items-center gap-2"><AlertTriangle size={12}/> Attenzione</p><p className="text-sm text-amber-900/80 leading-relaxed font-medium">Modificando i dati tecnici, <strong>i documenti già generati verranno ELIMINATI</strong> in quanto non più coerenti.<br/><br/>Sarà necessario rigenerarli nella sezione "Atti Amm." dopo aver salvato le modifiche.</p></div>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setShowEditWarningModal(false)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs tracking-wider">Annulla</button>
                                <button onClick={confirmStartEditing} className="flex-[1.5] py-4 bg-amber-500 text-white font-black rounded-2xl hover:bg-amber-600 shadow-lg transition-all uppercase text-xs tracking-wider flex items-center justify-center gap-2"><Unlock size={16}/> Ho capito, Modifica</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showApproveModal && (
                <div className="fixed inset-0 z-[300] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
                    <div className="bg-white max-w-md w-full rounded-[2.5rem] p-8 shadow-2xl border-4 border-emerald-50 animate-in zoom-in-95">
                        <div className="flex flex-col items-center text-center">
                            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6 shadow-xl ring-4 ring-emerald-50"><CheckCircle2 size={40}/></div>
                            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">Conferma Approvazione</h3>
                            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-left w-full mb-6 mt-2">
                                <p className="text-sm text-slate-600 font-medium leading-relaxed">
                                    Stai per approvare definitivamente la Variante n. {draft.numero}.
                                </p>
                                <ul className="mt-3 space-y-2 text-xs text-slate-500">
                                    <li className="flex gap-2"><CheckCircle2 size={12} className="text-emerald-500 shrink-0"/> Il Quadro Economico generale verrà aggiornato.</li>
                                    <li className="flex gap-2"><CheckCircle2 size={12} className="text-emerald-500 shrink-0"/> La perizia non sarà più modificabile.</li>
                                    <li className="flex gap-2"><CheckCircle2 size={12} className="text-emerald-500 shrink-0"/> I nuovi importi diventeranno il riferimento per la contabilità.</li>
                                </ul>
                            </div>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setShowApproveModal(false)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs tracking-wider">Annulla</button>
                                <button onClick={confirmApprove} className="flex-[1.5] py-4 bg-emerald-600 text-white font-black rounded-2xl hover:bg-emerald-700 shadow-lg transition-all uppercase text-xs tracking-wider flex items-center justify-center gap-2"><FileCheck size={16}/> Conferma e Approva</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {editorConfig && (
                <DocumentEditor 
                    title={editorConfig.title} 
                    initialContent={editorConfig.content} 
                    onClose={() => setEditorConfig(null)} 
                    onSave={(c) => saveDocumentFromEditor(c)} 
                    printHeaderData={aq.stazioneAppaltante} 
                    initialStatus={StatoDocumento.BOZZA}
                    userAssets={currentUser ? { signature: currentUser.signature, stamp: currentUser.stamp } : undefined}
                    currentUsername={currentUser?.username} 
                />
            )}
        </div>
    );
};

export default DettaglioVariante;
