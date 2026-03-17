
import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { PeriziaVariante, AccordoQuadro } from '../../../../../../types';
import { GeminiService } from '../../../../../../services/geminiService';
import { Wand2, FileText, Check, AlertCircle, Scale, FileSignature, BookText, Loader2, X, Calendar, Lock, AlertTriangle, RotateCcw } from 'lucide-react';
import DocumentEditor from '../../../../../../components/shared/DocumentEditor';
import { formatDate } from '../../../../../../constants';
import AiLoadingOverlay from '../../../../../../components/shared/AiLoadingOverlay';

interface Step2Props {
    draft: PeriziaVariante;
    aq: AccordoQuadro;
    onUpdate: (docs: { qeComparativo?: string, relazione?: string, relazioneVariante?: string, sottomissione?: string, dataPerizia?: string }) => Promise<void> | void;
    readOnly?: boolean; 
}

const Step2Documents: React.FC<Step2Props> = ({ draft, aq, onUpdate, readOnly = false }) => {
    // Stato Editor
    const [editorConfig, setEditorConfig] = useState<{ title: string, content: string, type: 'RELAZIONE' | 'RELAZIONE_VARIANTE' | 'SOTTOMISSIONE' } | null>(null);
    
    // Stato Generazione Multipla
    const [isGeneratingAll, setIsGeneratingAll] = useState(false);
    const [progressLabel, setProgressLabel] = useState<string>('');
    const abortRef = useRef<boolean>(false);

    // --- LOGICA VALIDAZIONE DATE ---
    const minDate = aq.dataConsegna || '';
    const contractExpiration = aq.dataUltimazioneLavori || aq.dataScadenzaRicalcolata || aq.dataScadenzaTeorica;
    const maxDate = contractExpiration || new Date().toISOString().split('T')[0];

    const isDateValid = () => {
        if (!draft.dataPerizia) return false;
        if (minDate && draft.dataPerizia < minDate) return false;
        if (maxDate && draft.dataPerizia > maxDate) return false;
        return true;
    };

    const dateErrorMsg = () => {
        if (!draft.dataPerizia) return null;
        if (minDate && draft.dataPerizia < minDate) return `Antecedente alla Consegna (${formatDate(minDate)})`;
        if (maxDate && draft.dataPerizia > maxDate) return `Successiva alla Scadenza Contratto (${formatDate(maxDate)})`;
        return null;
    };

    // Check if docs already exist (rimosso qeComparativo)
    const docsExist = !!draft.relazioneVarianteGenerata && !!draft.relazioneGenerata && !!draft.attoSottomissioneGenerato;

    // FUNZIONE GENERAZIONE MASSIVA
    const handleGenerateAll = async () => {
        if (readOnly) return;
        if (!isDateValid()) {
            alert("Data Perizia non valida. Controlla i limiti temporali.");
            return;
        }

        setIsGeneratingAll(true);
        abortRef.current = false;
        setProgressLabel("Inizializzazione...");

        try {
            // Nota: QE Comparativo rimosso, ora è integrato nella relazione

            // 1. Relazione DL (AI)
            if (abortRef.current) throw new Error("Annullato");
            setProgressLabel("Redazione Relazione del Direttore Lavori...");
            const relDlContent = await GeminiService.generateVarianteDocumentazione('RELAZIONE_VARIANTE', aq, draft, `Data Perizia: ${draft.dataPerizia}`);
            // Simuliamo il QE Comparativo popolandolo con una stringa vuota o un placeholder se necessario per compatibilità DB, 
            // ma l'UI non lo mostrerà più. Per ora lo mettiamo come stringa vuota "integrated".
            onUpdate({ relazioneVariante: relDlContent, qeComparativo: "INTEGRATO_IN_RELAZIONE" });

            // 2. Relazione RUP (AI)
            if (abortRef.current) throw new Error("Annullato");
            setProgressLabel("Redazione Relazione del RUP...");
            const relRupContent = await GeminiService.generateVarianteDocumentazione('RELAZIONE', aq, draft, `Data Perizia: ${draft.dataPerizia}`);
            onUpdate({ relazione: relRupContent });

            // 3. Atto di Sottomissione (AI)
            if (abortRef.current) throw new Error("Annullato");
            setProgressLabel("Compilazione Atto di Sottomissione...");
            const sottomissioneContent = await GeminiService.generateVarianteDocumentazione('SOTTOMISSIONE', aq, draft, `Data Perizia: ${draft.dataPerizia}`);
            onUpdate({ sottomissione: sottomissioneContent });

        } catch (error: any) {
            if (error.message === "Annullato") {
                console.log("Generazione annullata dall'utente.");
            } else {
                console.error(error);
                alert(error.message || "Errore durante la generazione dei documenti. Riprova.");
            }
        } finally {
            setIsGeneratingAll(false);
            setProgressLabel('');
        }
    };

    const handleAbort = () => {
        if (confirm("Sei sicuro di voler interrompere la generazione? I documenti non ancora creati mancheranno.")) {
            abortRef.current = true;
        }
    };

    const openEditor = (type: 'RELAZIONE' | 'RELAZIONE_VARIANTE' | 'SOTTOMISSIONE') => {
        let content = '';
        let title = '';
        if (type === 'RELAZIONE_VARIANTE') { content = draft.relazioneVarianteGenerata || ''; title = 'Relazione e Giustificativa DL'; }
        else if (type === 'RELAZIONE') { content = draft.relazioneGenerata || ''; title = 'Relazione del RUP'; }
        else { content = draft.attoSottomissioneGenerato || ''; title = 'Atto di Sottomissione'; }

        if (content) setEditorConfig({ title, content, type });
    };

    const handleEditorSave = async (content: string) => {
        if (!editorConfig || readOnly) return;
        if (editorConfig.type === 'RELAZIONE_VARIANTE') await onUpdate({ relazioneVariante: content });
        else if (editorConfig.type === 'RELAZIONE') await onUpdate({ relazione: content });
        else await onUpdate({ sottomissione: content });
        setEditorConfig(null);
    };

    const DocCard = ({ title, type, hasDoc, description, icon: Icon }: { title: string, type: 'RELAZIONE' | 'RELAZIONE_VARIANTE' | 'SOTTOMISSIONE', hasDoc: boolean, description: string, icon: any }) => (
        <div className={`p-6 rounded-2xl border-2 transition-all flex flex-col justify-between h-full ${hasDoc ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200 opacity-60'}`}>
            <div>
                <div className="flex justify-between items-start mb-4">
                    <div className={`p-3 rounded-xl ${hasDoc ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                        <Icon size={28}/>
                    </div>
                    {hasDoc && <div className="bg-emerald-200 text-emerald-800 p-1 rounded-full"><Check size={14} strokeWidth={3}/></div>}
                </div>
                <h4 className="font-black text-slate-800 uppercase text-sm mb-2">{title}</h4>
                <p className="text-xs text-slate-500 font-medium leading-relaxed mb-6">{description}</p>
            </div>
            
            <div className="mt-auto">
                {hasDoc ? (
                    <button 
                        onClick={() => openEditor(type)}
                        className="w-full py-3 bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 rounded-xl font-bold text-[10px] uppercase transition-all shadow-sm"
                    >
                        {readOnly ? 'Visualizza Documento' : 'Apri Editor'}
                    </button>
                ) : (
                    <div className="w-full py-3 bg-slate-50 border border-slate-100 text-slate-400 rounded-xl font-bold text-[10px] uppercase text-center cursor-not-allowed">
                        In attesa generazione
                    </div>
                )}
            </div>
        </div>
    );

    const errorMessage = dateErrorMsg();

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 pb-24">
            
            <AiLoadingOverlay isGenerating={isGeneratingAll} progressLabel={progressLabel} onAbort={handleAbort} />

            {/* 1. SELEZIONE DATA (GATEKEEPER) */}
            <div className={`p-8 rounded-[2.5rem] shadow-xl border-2 transition-all ${draft.dataPerizia && !errorMessage ? 'bg-white border-slate-200' : (errorMessage ? 'bg-red-50 border-red-200' : 'bg-indigo-50 border-indigo-200 ring-4 ring-indigo-50/50')}`}>
                <div className="flex flex-col md:flex-row items-center gap-8">
                    <div className={`p-6 rounded-3xl shrink-0 ${draft.dataPerizia && !errorMessage ? 'bg-slate-100 text-slate-400' : (errorMessage ? 'bg-red-100 text-red-500' : 'bg-white text-indigo-600 shadow-md')}`}>
                        {errorMessage ? <AlertTriangle size={48}/> : <Calendar size={48}/>}
                    </div>
                    
                    <div className="flex-1 text-center md:text-left">
                        <h3 className={`text-xl font-black uppercase tracking-tight mb-2 ${draft.dataPerizia && !errorMessage ? 'text-slate-700' : (errorMessage ? 'text-red-900' : 'text-indigo-900')}`}>
                            {draft.dataPerizia ? 'Data Redazione Atti' : 'Imposta Data Atti'}
                        </h3>
                        
                        {errorMessage ? (
                            <p className="text-sm font-bold text-red-600 mb-6 max-w-lg bg-white/50 p-2 rounded-lg border border-red-200">
                                Errore: {errorMessage}
                            </p>
                        ) : (
                            <p className="text-sm font-medium text-slate-500 mb-6 max-w-lg">
                                Inserisci la data ufficiale. Deve essere compresa tra la <strong>Consegna</strong> e la <strong>Scadenza Contratto</strong>.
                            </p>
                        )}
                        
                        <div className="relative max-w-xs mx-auto md:mx-0">
                            {readOnly ? (
                                <div className="text-2xl font-black text-slate-800 bg-slate-50 border-2 border-slate-200 rounded-xl p-4 text-center">
                                    {formatDate(draft.dataPerizia)}
                                </div>
                            ) : (
                                <input 
                                    type="date" 
                                    min={minDate}
                                    max={maxDate}
                                    value={draft.dataPerizia || ''} 
                                    onChange={(e) => onUpdate({ dataPerizia: e.target.value })}
                                    className={`w-full p-4 rounded-xl border-2 font-black text-lg outline-none text-center shadow-inner transition-all ${draft.dataPerizia ? (errorMessage ? 'bg-white border-red-300 text-red-900 focus:ring-4 focus:ring-red-200' : 'bg-slate-50 border-slate-200 text-slate-800') : 'bg-white border-indigo-300 text-indigo-700 focus:ring-4 focus:ring-indigo-100'}`}
                                />
                            )}
                            {!draft.dataPerizia && (
                                <div className="absolute top-1/2 -translate-x-1/2 right-4 text-indigo-400 pointer-events-none animate-pulse">
                                    <AlertCircle size={20}/>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ACTION BUTTON */}
                    <div className="shrink-0">
                        {!readOnly && (
                            <button 
                                onClick={handleGenerateAll}
                                disabled={isGeneratingAll || !isDateValid() || docsExist}
                                className={`px-8 py-5 rounded-2xl font-black uppercase text-sm shadow-xl transition-all flex items-center gap-3 
                                    ${docsExist 
                                        ? 'bg-emerald-500 text-white cursor-default border-emerald-600' 
                                        : (isDateValid() ? 'bg-indigo-600 text-white hover:bg-indigo-700 hover:scale-105' : 'bg-slate-200 text-slate-400 cursor-not-allowed')
                                    }`}
                            >
                                {docsExist ? <Check size={20}/> : (isDateValid() ? <Wand2 size={20}/> : <Lock size={20}/>)}
                                {docsExist ? 'Documenti Generati' : 'Genera Documenti AI'}
                            </button>
                        )}
                        {readOnly && (
                            <div className="px-6 py-4 bg-slate-100 text-slate-400 rounded-2xl font-bold text-xs uppercase flex items-center gap-2">
                                <Lock size={16}/> Documenti Consolidati
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* 2. GRIGLIA DOCUMENTI (3 COLONNE, QE RIMOSSO) */}
            <div className={`transition-all duration-500 ${!isDateValid() ? 'opacity-50 pointer-events-none grayscale' : 'opacity-100'}`}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <DocCard 
                        title="1. Relazione e Giustificativa" 
                        type="RELAZIONE_VARIANTE" 
                        hasDoc={!!draft.relazioneVarianteGenerata} 
                        description="Relazione tecnica completa del DL. Include le motivazioni, l'analisi tempi e il Quadro Economico Comparativo."
                        icon={BookText}
                    />
                    <DocCard 
                        title="2. Relazione del RUP" 
                        type="RELAZIONE" 
                        hasDoc={!!draft.relazioneGenerata} 
                        description="Documento istruttorio in cui il RUP esprime parere favorevole sulla perizia e ne propone l'approvazione."
                        icon={FileText}
                    />
                    <DocCard 
                        title="3. Atto di Sottomissione" 
                        type="SOTTOMISSIONE" 
                        hasDoc={!!draft.attoSottomissioneGenerato} 
                        description="Documento firmato dall'appaltatore per accettazione delle nuove condizioni e dei nuovi importi."
                        icon={FileSignature}
                    />
                </div>
            </div>

            {/* EDITOR MODAL */}
            {editorConfig && (
                <DocumentEditor 
                    title={editorConfig.title} 
                    initialContent={editorConfig.content} 
                    onClose={() => setEditorConfig(null)} 
                    onSave={(c) => handleEditorSave(c)}
                    printHeaderData={aq.stazioneAppaltante}
                />
            )}
        </div>
    );
};

export default Step2Documents;
