
import React from 'react';
import { createPortal } from 'react-dom';
import { Calendar, X, Clock, CheckCircle2, AlertTriangle, ArrowDown, AlertCircle, Save } from 'lucide-react';
import { formatDate } from '../../../../../constants';

interface OdsTimeMachineModalProps {
    correctionOdS: any;
    analysis: any;
    correctionDate: string;
    onClose: () => void;
    onDateChange: (date: string) => void;
    onConfirm: () => void;
    sameDatePreference?: string;
    setSameDatePreference?: (pref: string) => void;
}

const OdsTimeMachineModal: React.FC<OdsTimeMachineModalProps> = ({ correctionOdS, analysis, correctionDate, onClose, onDateChange, onConfirm, sameDatePreference, setSameDatePreference }) => {
    if (!correctionOdS || !analysis) return null;

    return createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-2xl rounded-[3rem] p-8 md:p-12 shadow-2xl relative overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[95vh]">
                
                <div className="flex items-center justify-between mb-8 shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200"><Calendar size={28}/></div>
                        <div>
                            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tighter">Time Machine</h3>
                            <p className="text-sm text-slate-500 font-medium">Rettifica Data Ordine di Servizio</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-3 bg-slate-50 hover:bg-slate-100 rounded-full transition-colors"><X size={24} className="text-slate-400"/></button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar px-2 relative space-y-0">
                    <div className="absolute left-[27px] top-8 bottom-8 w-1 bg-slate-100 rounded-full -z-10"></div>
                    
                    {/* 1. NODO PRECEDENTE */}
                    <div className="flex gap-6 pb-8 relative group opacity-60">
                        <div className="w-14 h-14 rounded-full border-4 border-slate-100 bg-white flex items-center justify-center shrink-0 z-10">
                            <Clock size={20} className="text-slate-400"/>
                        </div>
                        <div className="flex-1 pt-1">
                            {analysis.prevConstraint ? (
                                <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{analysis.prevConstraint.label}</span>
                                    </div>
                                    <p className="text-sm font-bold text-slate-600">{analysis.prevConstraint.type}</p>
                                    <p className="text-xs text-slate-400 font-mono mt-1">{formatDate(analysis.prevConstraint.date)}</p>
                                </div>
                            ) : (
                                <div className="p-3 border-2 border-dashed border-slate-200 rounded-xl text-center text-xs font-bold text-slate-300 uppercase tracking-widest">Inizio Lavori</div>
                            )}
                        </div>
                    </div>

                    <div className={`absolute left-[29px] top-[50px] w-0.5 h-16 z-0 transition-colors ${!analysis.isValid ? 'bg-red-300' : 'bg-blue-300'}`}></div>

                    {/* 2. NODO CORRENTE */}
                    <div className="flex gap-6 pb-8 relative z-20">
                        <div className={`w-14 h-14 rounded-full border-4 flex items-center justify-center shrink-0 shadow-xl transition-all ${!analysis.isValid ? 'border-red-100 bg-red-500 text-white' : 'border-blue-100 bg-blue-600 text-white'}`}>
                            {analysis.isValid ? <CheckCircle2 size={24}/> : <AlertTriangle size={24}/>}
                        </div>
                        <div className="flex-1">
                            <div className={`p-6 rounded-3xl border-2 transition-all shadow-lg ${!analysis.isValid ? 'bg-red-50 border-red-200 ring-4 ring-red-50' : 'bg-white border-blue-200 ring-4 ring-blue-50'}`}>
                                <div className="flex justify-between items-center mb-4">
                                    <span className={`text-xs font-black uppercase tracking-widest ${!analysis.isValid ? 'text-red-600' : 'text-blue-600'}`}>OdS in Modifica</span>
                                    
                                    {/* NUMERAZIONE DINAMICA */}
                                    <span className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-all ${analysis.renumberingImpact ? 'bg-amber-100 text-amber-700 ring-2 ring-amber-200 animate-pulse' : 'bg-slate-900 text-white'}`}>
                                        N. {analysis.renumberingImpact ? analysis.renumberingImpact.newNumber : correctionOdS.numero}
                                    </span>
                                </div>
                                
                                <input 
                                    type="date" 
                                    value={correctionDate.split('T')[0]} 
                                    onChange={(e) => onDateChange(e.target.value)} 
                                    className={`w-full text-3xl font-black bg-transparent border-b-2 p-2 outline-none transition-colors ${!analysis.isValid ? 'text-red-900 border-red-300' : 'text-slate-800 border-slate-200 focus:border-blue-500'}`} 
                                />

                                {analysis.sameDateOrders && analysis.sameDateOrders.length > 0 && setSameDatePreference && (
                                    <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                                        <label className="block text-xs font-bold text-blue-800 mb-2 uppercase tracking-wide">
                                            Conflitto di data: scegli la posizione
                                        </label>
                                        <select 
                                            value={sameDatePreference}
                                            onChange={(e) => setSameDatePreference(e.target.value)}
                                            className="w-full p-2 rounded-lg border border-blue-300 bg-white text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="BEFORE_ALL">Prima di tutti</option>
                                            {analysis.sameDateOrders.map((o: any) => (
                                                <option key={o.id} value={`AFTER_${o.id}`}>
                                                    Dopo OdS n. {o.numero}
                                                </option>
                                            ))}
                                            <option value="AFTER_ALL">Dopo tutti (ultimo)</option>
                                        </select>
                                    </div>
                                )}

                                {analysis.renumberingImpact && (
                                    <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-amber-800">
                                        <div className="p-2 bg-white rounded-lg border border-amber-100 shadow-sm">
                                            <ArrowDown size={14}/>
                                        </div>
                                        <div className="text-xs font-bold leading-tight">
                                            Cambio numerazione rilevato:<br/>
                                            <span className="text-slate-500 line-through mr-2">N. {analysis.renumberingImpact.oldNumber}</span>
                                            <span className="text-lg text-amber-600 font-black">N. {analysis.renumberingImpact.newNumber}</span>
                                        </div>
                                    </div>
                                )}

                                {!analysis.isValid && (
                                    <div className="mt-4 p-3 bg-red-100/50 rounded-xl border border-red-200 text-red-700 text-xs font-bold flex items-start gap-2">
                                        <AlertCircle size={16} className="shrink-0 mt-0.5"/>
                                        {analysis.errorMsg}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className={`absolute left-[29px] bottom-[80px] w-0.5 h-16 z-0 transition-colors ${!analysis.isValid ? 'bg-red-300' : 'bg-slate-200'}`}></div>

                    {/* 3. NODO SUCCESSIVO */}
                    <div className="flex gap-6 relative group opacity-60">
                        <div className="w-14 h-14 rounded-full border-4 border-slate-100 bg-white flex items-center justify-center shrink-0 z-10">
                            <Clock size={20} className="text-slate-400"/>
                        </div>
                        <div className="flex-1 pt-1">
                            {analysis.nextConstraint ? (
                                <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{analysis.nextConstraint.label}</span>
                                    </div>
                                    <p className="text-sm font-bold text-slate-600">{analysis.nextConstraint.type}</p>
                                    <p className="text-xs text-slate-400 font-mono mt-1">{formatDate(analysis.nextConstraint.date)}</p>
                                </div>
                            ) : (
                                <div className="p-3 border-2 border-dashed border-slate-200 rounded-xl text-center text-xs font-bold text-slate-300 uppercase tracking-widest">Oggi</div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex gap-4 mt-8 pt-6 border-t border-slate-100 shrink-0">
                    <button onClick={onClose} className="flex-1 py-4 bg-slate-50 hover:bg-slate-100 font-bold rounded-2xl text-slate-500 text-xs uppercase tracking-widest transition-colors">Annulla</button>
                    <button onClick={onConfirm} disabled={!analysis?.isValid} className="flex-[2] py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black rounded-2xl text-xs uppercase tracking-widest shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all flex items-center justify-center gap-2">
                        <Save size={18}/> Conferma Rettifica
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default OdsTimeMachineModal;
