
import React, { useState, useEffect } from 'react';
import { PlayCircle, CheckCircle2, AlertCircle, AlertTriangle, Lock, Calendar, Sparkles, Siren, BookOpen, Clock } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, TipoVerbale, EventoCantiere } from '../../../../../types';
import { formatDate } from '../../../../../constants';
import WizardModal from '../WizardModal';
import { GeminiService } from '../../../../../services/geminiService';

interface ActionConsegnaProps {
  aq: AccordoQuadro;
  onGenerate: (content: string, data: any) => void;
  onSaveDraft: (data: any) => void;
  draftEvent?: EventoCantiere | null;
}

const ActionConsegna: React.FC<ActionConsegnaProps> = ({ aq, onGenerate, onSaveDraft, draftEvent }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    
    const [date, setDate] = useState('');
    const [customInstructions, setCustomInstructions] = useState('');
    const [motivazioneUrgenza, setMotivazioneUrgenza] = useState('');
    const [giustificazioneRitardo, setGiustificazioneRitardo] = useState(''); 

    const dataContratto = aq.datiAmministrativi?.dataContratto;
    const dataAggiudicazione = aq.datiAmministrativi?.dataDeterminaAggiudicazione;
    
    // MODALITÀ SOTTO RISERVA DI LEGGE (Se c'è aggiudicazione ma non contratto)
    const isUrgenzaMode = !dataContratto && !!dataAggiudicazione;

    useEffect(() => {
        if (draftEvent) {
            setDate(draftEvent.data);
            setCustomInstructions(draftEvent.note || '');
            setIsOpen(true);
        }
    }, [draftEvent]);

    useEffect(() => {
        if (isOpen && !draftEvent) {
            const minDate = dataContratto || dataAggiudicazione;
            const today = new Date().toISOString().split('T')[0];
            setDate((minDate && today < minDate) ? minDate : today);
            setCustomInstructions('');
            setMotivazioneUrgenza('');
            setGiustificazioneRitardo('');
        }
    }, [isOpen, dataContratto, dataAggiudicazione]);

    let minDate = '';
    let maxDate = '';
    let minConstraintLabel = '';
    let maxConstraintLabel = '';
    let blockingError = null;

    if (dataContratto) {
        minDate = dataContratto;
        minConstraintLabel = "Data Contratto";
        const dC = new Date(dataContratto);
        const d45 = new Date(dC);
        d45.setDate(dC.getDate() + 45);
        maxDate = d45.toISOString().split('T')[0];
        maxConstraintLabel = "Termine Legale (45gg)";
    } else if (dataAggiudicazione) {
        minDate = dataAggiudicazione;
        minConstraintLabel = "Data Aggiudicazione";
    } else {
        blockingError = "Manca la Data Contratto o la Data Aggiudicazione nell'Anagrafica. Impossibile procedere con la consegna.";
    }

    const calculateDeadline = () => {
        if (!date) return null;
        // CORREZIONE: Priorità ai Mesi se definiti
        const days = (aq.durataMesi && aq.durataMesi > 0) 
            ? (aq.durataMesi * 30) 
            : (aq.durataGiorni || 0);
            
        const d = new Date(date);
        if (isNaN(d.getTime())) return null; 
        d.setDate(d.getDate() + days);
        return d.toISOString().split('T')[0];
    };

    const getWizardData = () => {
        // COSTRUZIONE PROMPT INTELLIGENTE
        let promptCostruito = `
        ISTRUZIONI STILISTICHE SPECIFICHE PER VERBALE DI CONSEGNA:
        1. Trattandosi dell'avvio dei lavori, è implicito che l'avanzamento sia nullo. NON INSERIRE frasi ovvie come "l'avanzamento è pari allo 0.00%" o "non sono stati emessi OdS precedenti".
        2. Concentrati sulla consegna delle aree, sull'assenza di impedimenti, sulla verifica dei luoghi e sull'avvio ufficiale del tempo contrattuale.
        `;

        if (isUrgenzaMode) {
            promptCostruito += `
            CONTESTO NORMATIVO:
            Il presente verbale è un "VERBALE DI CONSEGNA SOTTO RISERVA DI LEGGE" ai sensi dell'Art. 17 c.8 del D.Lgs 36/2023.
            Il contratto non è ancora stato stipulato.

            ISTRUZIONI OBBLIGATORIE DI SCRITTURA:
            1. RIELABORAZIONE PROFESSIONALE: Non copiare e incollare il testo della motivazione inserita dall'utente.
               Invece, trasformalo in un linguaggio tecnico-amministrativo formale ed evoluto.
               Input Utente Grezzo: "${motivazioneUrgenza}"
               Esempio Output Desiderato: "Considerata l'improrogabile necessità di avviare gli interventi manutentivi al fine di garantire la continuità del servizio e il presidio..."

            2. CLAUSOLA RISOLUTIVA ESPRESSA (Inserire nel corpo):
               "Si dà espressamente atto che la presente consegna avviene in via d'urgenza nelle more della stipula del contratto d'appalto.
               La riserva di legge si intenderà sciolta automaticamente all'atto della sottoscrizione del contratto.
               Fino a tale data, è fatto assoluto divieto di emissione di Certificati di Pagamento (SAL) o liquidazione di acconti, salvo quanto previsto per il rimborso spese in caso di mancata stipula non imputabile all'esecutore."
            `;
        }

        if (giustificazioneRitardo) {
            promptCostruito += `
            MOTIVAZIONE RITARDO CONSEGNA:
            La consegna avviene oltre il termine di 45 giorni.
            Rielabora professionalmente la seguente giustificazione: "${giustificazioneRitardo}".
            `;
        }

        if (customInstructions) {
            promptCostruito += `
            NOTE AGGIUNTIVE DIREZIONE LAVORI:
            ${customInstructions}
            `;
        }

        return {
            date, 
            subTipo: isUrgenzaMode ? 'URGENZA' : 'ORDINARIA',
            motivazioneUrgenza: isUrgenzaMode ? motivazioneUrgenza : null,
            customPrompt: promptCostruito,
            note: customInstructions, // Nota semplice per il DB
            tipoVerbale: TipoVerbale.CONSEGNA,
            // Passiamo il titolo specifico se in urgenza, altrimenti usa il default dell'Enum
            titoloDocumentoSpecifico: isUrgenzaMode ? "VERBALE DI CONSEGNA SOTTO RISERVA DI LEGGE" : undefined,
            scadenzaCalcolata: calculateDeadline()
        };
    };

    const handleGenerate = async () => {
        setIsGenerating(true);
        try {
            const wizardData = getWizardData();
            // Se siamo in urgenza, passiamo il titolo specifico, altrimenti il tipo standard
            const docTitle = wizardData.titoloDocumentoSpecifico || TipoVerbale.CONSEGNA;
            
            const content = await GeminiService.generateDocument(docTitle, aq, wizardData);
            setIsOpen(false);
            onGenerate(content, wizardData);
        } catch (e: any) { 
            alert(e.message || "Errore sconosciuto AI"); 
        }
        finally { setIsGenerating(false); }
    };

    const handleSaveDraft = () => {
        onSaveDraft(getWizardData());
        setIsOpen(false);
    };

    if (aq.stato !== StatoCantiere.NON_INIZIATO && !draftEvent) {
        return (
            <button disabled className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl flex items-center gap-4 opacity-50 cursor-not-allowed text-left">
                <div className="w-10 h-10 bg-slate-200 text-slate-400 rounded-xl flex items-center justify-center"><CheckCircle2 size={20}/></div>
                <div>
                    <span className="block font-bold text-slate-500 text-sm">Consegna Lavori</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Già effettuata il {formatDate(aq.dataConsegna)}</span>
                </div>
            </button>
        );
    }

    let isLate = false;
    if (maxDate && !isUrgenzaMode) {
        const targetD = new Date(date);
        const maxD = new Date(maxDate);
        targetD.setHours(0,0,0,0);
        maxD.setHours(0,0,0,0);
        isLate = targetD > maxD;
    }

    const isDateInvalid = minDate && date < minDate;
    const isUrgenzaValid = !isUrgenzaMode || (isUrgenzaMode && motivazioneUrgenza.trim().length > 10);
    const isRitardoValid = !isLate || (isLate && giustificazioneRitardo.trim().length > 5);

    const isFormValid = !blockingError && !isDateInvalid && isUrgenzaValid && isRitardoValid;
    const canSaveDraft = date && !isDateInvalid;

    let validationMessage = "";
    if (isDateInvalid) validationMessage = "La data è precedente al contratto/aggiudicazione.";
    else if (!isUrgenzaValid) validationMessage = "Inserisci una motivazione valida per l'urgenza (min 10 caratteri).";
    else if (!isRitardoValid) validationMessage = "Inserisci la giustificazione del ritardo (>45gg).";

    return (
        <>
            <button onClick={() => setIsOpen(true)} className={`w-full p-4 rounded-2xl flex items-center gap-4 border transition-all shadow-sm hover:shadow-md group relative overflow-hidden ${isLate ? 'bg-red-50 border-red-200 hover:bg-red-100' : 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100'}`}>
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${isLate ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                    {isLate ? <AlertCircle size={24}/> : <PlayCircle size={24}/>}
                </div>
                <div className="text-left z-10 flex-1">
                    <div className="flex justify-between items-center mb-1">
                        <span className={`block font-black text-sm uppercase tracking-tight ${isLate ? 'text-red-900' : 'text-emerald-900'}`}>
                            {isUrgenzaMode ? "Consegna Sotto Riserva" : "Consegna Lavori"}
                        </span>
                        {isLate && <span className="bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded font-bold uppercase">Ritardo (+45gg)</span>}
                        {isUrgenzaMode && <span className="bg-amber-500 text-white text-[9px] px-1.5 py-0.5 rounded font-bold uppercase flex items-center gap-1"><Siren size={10}/> Urgenza</span>}
                    </div>
                    <span className={`text-[11px] font-bold ${isLate ? 'text-red-800' : 'text-emerald-800'}`}>
                        {maxDate ? `Termine massimo: ${formatDate(maxDate)}` : 'Avvia procedura consegna'}
                    </span>
                </div>
            </button>
            <WizardModal 
                isOpen={isOpen} 
                onClose={() => setIsOpen(false)} 
                title={isUrgenzaMode ? "Consegna Sotto Riserva di Legge" : "Verbale di Consegna Lavori"}
                isGenerating={isGenerating}
                onGenerate={handleGenerate}
                onSaveDraft={canSaveDraft ? handleSaveDraft : undefined}
                isGenerateDisabled={!isFormValid}
            >
                {/* ... Contenuto Form ... */}
                {blockingError ? (
                    <div className="bg-red-50 border border-red-200 p-4 rounded-xl text-center text-red-700 font-bold text-sm">
                        <AlertCircle className="mx-auto mb-2" size={24}/>
                        {blockingError}
                    </div>
                ) : (
                    <div className="space-y-6">
                        {isUrgenzaMode && (
                            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 animate-in slide-in-from-top-2">
                                <div className="flex items-center gap-2 mb-3 text-amber-800">
                                    <Siren size={20} className="animate-pulse"/>
                                    <h4 className="text-sm font-black uppercase tracking-wide">Procedura d'Urgenza (Art. 17 c.8)</h4>
                                </div>
                                <div className="text-xs text-amber-800/90 space-y-2 leading-relaxed text-justify">
                                    <p>
                                        Il Contratto d'Appalto non risulta ancora stipulato.
                                        Stai procedendo alla consegna <strong>sotto riserva di legge</strong>.
                                    </p>
                                    <ul className="list-disc pl-4 mt-2 font-bold">
                                        <li>Il titolo del verbale sarà: "VERBALE DI CONSEGNA SOTTO RISERVA DI LEGGE".</li>
                                        <li>La riserva verrà sciolta solo alla firma del contratto.</li>
                                        <li>Non sarà possibile emettere SAL fino allo scioglimento della riserva.</li>
                                    </ul>
                                </div>
                            </div>
                        )}

                        <div className={`border rounded-3xl p-6 text-center relative overflow-hidden ${isUrgenzaMode ? 'bg-amber-50/30 border-amber-200' : 'bg-blue-50/50 border-blue-100'}`}>
                            <label className={`block text-xs font-black uppercase tracking-widest mb-4 flex items-center justify-center gap-2 ${isUrgenzaMode ? 'text-amber-900' : 'text-blue-900'}`}>
                                <Calendar size={16}/> Data Efficacia Consegna
                            </label>
                            <input type="date" value={date} min={minDate} onChange={e => setDate(e.target.value)} className={`text-3xl md:text-4xl font-black text-slate-800 bg-white border-2 rounded-2xl p-4 text-center w-full shadow-sm outline-none transition-all ${isUrgenzaMode ? 'border-amber-200 focus:ring-4 focus:ring-amber-100 focus:border-amber-400' : 'border-blue-200 focus:ring-4 focus:ring-blue-100 focus:border-blue-400'}`}/>
                            
                            <div className="flex flex-col md:flex-row justify-center gap-3 mt-6">
                                {minDate && <div className="bg-white border border-slate-200 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm"><Lock size={12} className="text-slate-400"/><div className="text-left"><p className="text-[9px] font-bold text-slate-400 uppercase">Minima ({minConstraintLabel})</p><p className="text-xs font-bold text-slate-700">{formatDate(minDate)}</p></div></div>}
                                {maxDate && !isUrgenzaMode && <div className={`bg-white border px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm ${isLate ? 'border-red-200 bg-red-50' : 'border-slate-200'}`}><AlertTriangle size={12} className={isLate ? 'text-red-500' : 'text-amber-500'}/><div className="text-left"><p className={`text-[9px] font-bold uppercase ${isLate ? 'text-red-500' : 'text-slate-400'}`}>Massima ({maxConstraintLabel})</p><p className={`text-xs font-bold ${isLate ? 'text-red-700' : 'text-slate-700'}`}>{formatDate(maxDate)}</p></div></div>}
                            </div>

                            {!isUrgenzaMode && isLate && (
                                <div className="mt-4 text-left animate-in slide-in-from-bottom-2">
                                    <div className="flex items-start gap-2 text-[10px] text-red-600 font-bold bg-red-50 p-3 rounded-t-xl border border-red-100">
                                        <Clock size={16} className="shrink-0 mt-0.5"/>
                                        <span>
                                            <strong>Ritardo Consegna:</strong> La data supera il termine di 45 giorni dalla stipula.
                                            <br/>È obbligatorio indicare le motivazioni.
                                        </span>
                                    </div>
                                    <textarea
                                        rows={3}
                                        required
                                        placeholder="Inserisci qui le motivazioni del ritardo..."
                                        value={giustificazioneRitardo}
                                        onChange={e => setGiustificazioneRitardo(e.target.value)}
                                        className="w-full bg-white border-2 border-red-200 rounded-b-xl p-3 text-sm focus:border-red-400 focus:ring-4 focus:ring-red-50 outline-none placeholder:text-red-300 text-slate-700"
                                    />
                                </div>
                            )}
                        </div>

                        {isUrgenzaMode && (
                            <div className="space-y-2 animate-in fade-in">
                                <label className="flex items-center gap-2 text-xs font-black text-amber-700 uppercase tracking-wide ml-1">
                                    <AlertTriangle size={14} className="text-amber-500"/> Motivazione d'Urgenza (Obbligatoria)
                                </label>
                                <textarea 
                                    rows={4} 
                                    required
                                    placeholder="Descrivi le ragioni (es. 'dobbiamo iniziare subito per...'). L'AI rielaborerà il testo in linguaggio tecnico." 
                                    value={motivazioneUrgenza} 
                                    onChange={e => setMotivazioneUrgenza(e.target.value)} 
                                    className="w-full bg-white border-2 border-amber-200 rounded-2xl p-4 text-sm focus:border-amber-400 focus:ring-4 focus:ring-amber-50 outline-none transition-all resize-none placeholder:text-slate-400 font-medium"
                                />
                                <p className="text-[10px] text-slate-400 px-2">
                                    <Sparkles size={10} className="inline mr-1"/>
                                    L'Intelligenza Artificiale migliorerà automaticamente la forma espositiva nel verbale.
                                </p>
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="flex items-center gap-2 text-xs font-black text-purple-900 uppercase tracking-wide ml-1"><Sparkles size={14} className="text-purple-500"/> Note & Integrazioni per l'AI</label>
                            <textarea rows={4} placeholder="Specificare stato dei luoghi, consegna parziale, presenza materiali..." value={customInstructions} onChange={e => setCustomInstructions(e.target.value)} className="w-full bg-white border-2 border-slate-200 rounded-2xl p-4 text-sm focus:border-purple-400 focus:ring-4 focus:ring-purple-50 outline-none transition-all resize-none placeholder:text-slate-400"/>
                        </div>

                        {!isFormValid && (
                            <div className="text-center">
                                <p className="text-xs font-bold text-red-500 uppercase animate-pulse">{validationMessage}</p>
                            </div>
                        )}
                    </div>
                )}
            </WizardModal>
        </>
    );
};

export default ActionConsegna;
