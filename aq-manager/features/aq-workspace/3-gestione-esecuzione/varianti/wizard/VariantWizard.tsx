
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowRight, CheckCircle2, GitBranch, Save } from 'lucide-react';
import { AccordoQuadro, PeriziaVariante, QuadroEconomicoData, StatoVariante } from '../../../../../types';
import Step0Motivations from './steps/Step0Motivations';
import Step1TimeAnalysis from './steps/Step1TimeAnalysis'; 
import Step1Economic from './steps/Step1Economic';
import Step2Documents from './steps/Step2Documents';
import Step3Summary from './steps/Step3Summary';

interface VariantWizardProps {
    aq: AccordoQuadro;
    onClose: () => void;
    onComplete: (updatedAQ: AccordoQuadro) => void;
}

const VariantWizard: React.FC<VariantWizardProps> = ({ aq, onClose, onComplete }) => {
    const [step, setStep] = useState(1);
    
    // Initial Draft State
    const [draft, setDraft] = useState<PeriziaVariante>({
        id: `VAR-${Date.now()}`,
        numero: (aq.varianti?.length || 0) + 1,
        stato: StatoVariante.BOZZA,
        dataApprovazione: new Date().toISOString().split('T')[0],
        causale: 'IMPREVISTO',
        descrizioneTecnica: '',
        impattoTempi: 0,
        
        // Deltas
        deltaLavori: 0,
        deltaSicurezza: 0,
        deltaImprevisti: 0,
        deltaDuvri: 0,
        deltaIncentivi: 0,
        
        // Snapshots
        quadroEconomicoPre: JSON.parse(JSON.stringify(aq.quadroEconomico)),
        quadroEconomicoPost: JSON.parse(JSON.stringify(aq.quadroEconomico)) 
    });

    const handleUpdate = (updatedDraft: PeriziaVariante) => {
        setDraft(updatedDraft);
    };

    const handleDocsUpdate = (docs: { qeComparativo?: string, relazione?: string, relazioneVariante?: string, sottomissione?: string }) => {
        setDraft(prev => ({
            ...prev,
            qeComparativoGenerato: docs.qeComparativo !== undefined ? docs.qeComparativo : prev.qeComparativoGenerato,
            relazioneVarianteGenerata: docs.relazioneVariante !== undefined ? docs.relazioneVariante : prev.relazioneVarianteGenerata,
            relazioneGenerata: docs.relazione !== undefined ? docs.relazione : prev.relazioneGenerata,
            attoSottomissioneGenerato: docs.sottomissione !== undefined ? docs.sottomissione : prev.attoSottomissioneGenerato
        }));
    };

    // Salva come bozza e chiude
    const handleSaveDraft = () => {
        const variantDraft = { ...draft, stato: StatoVariante.BOZZA };
        const updatedAQ = {
            ...aq,
            varianti: [...(aq.varianti || []).filter(v => v.id !== draft.id), variantDraft],
            // Il QE non cambia per le bozze
        };
        onComplete(updatedAQ);
    };

    const handleFinalConfirm = () => {
        const finalizedDraft = { ...draft, stato: StatoVariante.APPROVATA };
        const updatedAQ = {
            ...aq,
            // Rimuovi eventuale bozza precedente con stesso ID e aggiungi quella approvata
            varianti: [...(aq.varianti || []).filter(v => v.id !== draft.id), finalizedDraft],
            quadroEconomico: finalizedDraft.quadroEconomicoPost
        };
        onComplete(updatedAQ);
    };

    // 5 STEPS TOTALI
    const TOTAL_STEPS = 5;

    const Steps = () => (
        <div className="flex justify-center mb-8">
            <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                    <div key={s} className="flex items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-colors ${step >= s ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}>{s}</div>
                        {s < TOTAL_STEPS && <div className={`w-8 h-1 mx-1 rounded-full ${step > s ? 'bg-indigo-600' : 'bg-slate-200'}`}></div>}
                    </div>
                ))}
            </div>
        </div>
    );

    return createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-6xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] animate-in zoom-in-95 border-4 border-white">
                
                {/* HEADER */}
                <div className="bg-slate-50 p-6 border-b border-slate-100 flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center shadow-sm">
                            <GitBranch size={24}/>
                        </div>
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight text-slate-800">Perizia di Variante n. {draft.numero}</h3>
                            <p className="text-xs text-slate-500 font-medium">Procedura guidata Art. 120 D.Lgs. 36/2023</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="bg-white hover:bg-red-50 hover:text-red-500 border border-slate-200 rounded-full p-2 text-slate-400 transition-colors"><X size={24}/></button>
                </div>

                <div className="p-8 flex-1 overflow-y-auto custom-scrollbar bg-slate-50/30">
                    <Steps />

                    {step === 1 && <Step0Motivations draft={draft} aq={aq} onUpdate={handleUpdate} />}
                    {step === 2 && <Step1TimeAnalysis draft={draft} aq={aq} onUpdate={handleUpdate} />}
                    {step === 3 && <Step1Economic draft={draft} aq={aq} onUpdate={handleUpdate} />}
                    {step === 4 && <Step2Documents draft={draft} aq={aq} onUpdate={handleDocsUpdate} />}
                    {step === 5 && <Step3Summary draft={draft} />}
                </div>

                <div className="p-6 bg-white border-t border-slate-200 flex justify-between items-center shrink-0 gap-4">
                    <div className="flex gap-3">
                        <button 
                            onClick={() => step > 1 ? setStep(step - 1) : onClose()} 
                            className="px-6 py-4 text-slate-500 font-bold hover:bg-slate-100 rounded-2xl transition-colors uppercase text-xs tracking-wide"
                        >
                            {step === 1 ? 'Annulla' : 'Indietro'}
                        </button>
                        
                        <button 
                            onClick={handleSaveDraft} 
                            className="px-6 py-4 bg-amber-50 text-amber-700 font-bold hover:bg-amber-100 border border-amber-200 rounded-2xl transition-colors uppercase text-xs tracking-wide flex items-center gap-2"
                        >
                            <Save size={16}/> Salva Bozza ed Esci
                        </button>
                    </div>
                    
                    {step < TOTAL_STEPS ? (
                        <button 
                            onClick={() => setStep(step + 1)}
                            className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-indigo-700 transition-all flex items-center gap-2 hover:scale-[1.02]"
                        >
                            Prosegui <ArrowRight size={16}/>
                        </button>
                    ) : (
                        <button 
                            onClick={handleFinalConfirm}
                            className="bg-emerald-500 text-white px-10 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-emerald-600 transition-all flex items-center gap-2 hover:scale-[1.02]"
                        >
                            <CheckCircle2 size={18}/> Conferma e Approva
                        </button>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default VariantWizard;
