
import React, { useState } from 'react';
import { FileText, CheckCircle2, AlertTriangle, Eye, ShieldCheck, PenTool, Wand2, Trash2, Ban } from 'lucide-react';
import { StatoDocumento } from '../../../../types';

interface Step3Props {
    docs: { id: string; label: string; status: StatoDocumento; content?: string; }[];
    onGenerateAll: () => void;
    onViewDoc: (id: string) => void;
    onDeleteDoc: (id: string) => void;
    isGenerating: boolean;
}

const Step3Documents: React.FC<Step3Props> = ({ docs, onGenerateAll, onViewDoc, onDeleteDoc, isGenerating }) => {
    // Si presume un solo doc (CRE Completo)
    const finalDoc = docs[0];
    const isGenerated = !!finalDoc.content;
    const isEmitted = finalDoc.status === StatoDocumento.EMESSO;

    const [showDangerModal, setShowDangerModal] = useState(false);

    const handleTrashClick = () => {
        if (!isGenerated) return;

        if (isEmitted) {
            // Super Alert se emesso
            setShowDangerModal(true);
        } else {
            // Standard confirm se bozza
            if (window.confirm("Sei sicuro di voler eliminare la bozza del CRE? Dovrai rigenerare il documento.")) {
                onDeleteDoc(finalDoc.id);
            }
        }
    };

    const confirmDangerDelete = () => {
        onDeleteDoc(finalDoc.id);
        setShowDangerModal(false);
    };

    return (
        <div className="space-y-8 animate-in fade-in h-full flex flex-col items-center justify-center py-12 relative">
            
            <div className="text-center mb-8">
                <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl border-4 border-white transition-all ${isEmitted ? 'bg-emerald-100 text-emerald-600' : 'bg-indigo-50 text-indigo-600'}`}>
                    {isEmitted ? <CheckCircle2 size={48}/> : <ShieldCheck size={48}/>}
                </div>
                <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tight mb-2">Redazione C.R.E.</h2>
                <p className="text-slate-500 font-medium text-lg max-w-lg mx-auto">
                    {isEmitted 
                        ? "Il Certificato di Regolare Esecuzione è stato emesso e l'Accordo Quadro è chiuso."
                        : "Tutti i dati sono stati consolidati. Genera il documento unico finale."}
                </p>
            </div>

            {!isGenerated ? (
                <button 
                    onClick={onGenerateAll} 
                    disabled={isGenerating}
                    className="bg-slate-900 text-white px-10 py-5 rounded-2xl font-black uppercase text-sm shadow-xl hover:bg-black transition-all disabled:opacity-50 flex items-center gap-3 hover:scale-105"
                >
                    {isGenerating ? 'Elaborazione in corso...' : <><Wand2 size={20}/> Genera Certificato Completo</>}
                </button>
            ) : (
                <div className="w-full max-w-2xl bg-white p-6 rounded-[2rem] border-2 border-slate-200 shadow-lg flex flex-col md:flex-row items-center justify-between gap-6 hover:border-indigo-300 transition-all">
                    <div className="flex items-center gap-4 w-full md:w-auto">
                        <div className={`p-4 rounded-2xl shrink-0 ${isEmitted ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                            <FileText size={28}/>
                        </div>
                        <div>
                            <h4 className="font-black text-slate-900 text-base uppercase">Certificato Regolare Esecuzione</h4>
                            <p className="text-xs font-bold uppercase text-slate-400 mt-1">{isEmitted ? 'Documento Ufficiale Emesso' : 'Bozza pronta per revisione'}</p>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-3 w-full md:w-auto">
                        <button 
                            onClick={handleTrashClick}
                            className={`p-3 rounded-xl border-2 transition-all ${isEmitted ? 'border-red-100 text-red-400 hover:bg-red-50 hover:text-red-600 hover:border-red-300' : 'border-slate-100 text-slate-400 hover:bg-slate-50 hover:text-red-500'}`}
                            title="Elimina e Rigenera"
                        >
                            <Trash2 size={20}/>
                        </button>

                        <button 
                            onClick={() => onViewDoc(finalDoc.id)}
                            className={`flex-1 md:flex-none px-6 py-3 rounded-xl font-black uppercase text-xs flex items-center justify-center gap-2 transition-all shadow-md ${isEmitted ? 'bg-emerald-500 text-white hover:bg-emerald-600' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                        >
                            {isEmitted ? <Eye size={16}/> : <PenTool size={16}/>} {isEmitted ? 'Visualizza' : 'Apri ed Emetti'}
                        </button>
                    </div>
                </div>
            )}

            {isGenerated && !isEmitted && (
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 flex items-start gap-3 mt-4 max-w-lg">
                    <AlertTriangle size={20} className="text-amber-500 shrink-0 mt-0.5"/>
                    <p className="text-xs text-amber-800 font-medium leading-relaxed text-left">
                        <strong>Attenzione:</strong> L'emissione del CRE è un atto definitivo che chiude formalmente l'Accordo Quadro. Assicurati di aver revisionato tutti i contenuti.
                    </p>
                </div>
            )}

            {/* SUPER ALERT MODAL (EMITTED DELETION) */}
            {showDangerModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
                    <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl border-4 border-red-500 animate-in zoom-in-95 relative overflow-hidden">
                        <div className="absolute top-0 left-0 right-0 h-2 bg-red-500"></div>
                        
                        <div className="flex flex-col items-center text-center">
                            <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-red-100 ring-4 ring-red-50">
                                <Ban size={40}/>
                            </div>
                            
                            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">
                                Riapertura Contabile
                            </h3>
                            
                            <div className="bg-red-50 border border-red-100 p-4 rounded-xl w-full mb-6 text-left">
                                <p className="text-xs font-bold text-red-800 mb-2 uppercase flex items-center gap-2">
                                    <AlertTriangle size={14}/> Azione Distruttiva
                                </p>
                                <p className="text-sm text-red-700 font-medium leading-relaxed">
                                    Stai per annullare un CRE già emesso.
                                    <br/><br/>
                                    1. L'Accordo Quadro verrà <strong>RIAPERTO</strong> (stato Ultimato).<br/>
                                    2. Il documento ufficiale verrà <strong>ELIMINATO</strong>.<br/>
                                    3. Dovrai rigenerare ed emettere nuovamente il certificato.
                                </p>
                            </div>

                            <div className="flex gap-3 w-full">
                                <button 
                                    onClick={() => setShowDangerModal(false)} 
                                    className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-600 hover:bg-slate-200 uppercase text-xs tracking-wider"
                                >
                                    Annulla
                                </button>
                                <button 
                                    onClick={confirmDangerDelete} 
                                    className="flex-[1.5] py-4 bg-red-600 text-white font-black rounded-2xl hover:bg-red-700 uppercase text-xs tracking-wider shadow-lg shadow-red-200"
                                >
                                    Conferma Riapertura
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Step3Documents;
