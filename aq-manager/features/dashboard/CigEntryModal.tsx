
import React, { useState } from 'react';
import { Key, ArrowRight, X, Check, RotateCcw, Fingerprint, Lock } from 'lucide-react';

interface CigEntryModalProps { onClose: () => void; onConfirm: (cig: string) => void; }

const CigEntryModal: React.FC<CigEntryModalProps> = ({ onClose, onConfirm }) => {
  const [cig, setCig] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState<'INPUT' | 'CONFIRM'>('INPUT');
  const isValidCig = /^[a-zA-Z0-9]{10}$/.test(cig.trim());

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); if (!isValidCig) { setError('Il CIG deve essere composto da esattamente 10 caratteri alfanumerici.'); return; } setStep('CONFIRM'); };
  const handleFinalConfirm = () => { onConfirm(cig.trim().toUpperCase()); };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl p-2 relative overflow-hidden animate-in zoom-in-95 duration-300 ring-1 ring-white/20">
        <div className={`absolute top-0 left-0 w-full h-40 bg-gradient-to-br rounded-t-[3rem] transition-colors duration-700 ${step === 'INPUT' ? 'from-slate-800 to-slate-900' : 'from-indigo-600 to-blue-600'}`}></div>
        <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none text-white"><Fingerprint size={180} /></div>
        <div className="relative bg-white rounded-[2.5rem] mt-28 mx-1 mb-1 p-8 pt-12 text-center shadow-lg min-h-[380px] flex flex-col justify-between">
            <div className="absolute -top-12 left-1/2 -translate-x-1/2"><div className={`w-24 h-24 bg-white rounded-[2rem] p-2 shadow-2xl flex items-center justify-center rotate-3 transition-transform duration-500 hover:rotate-0`}><div className={`w-full h-full rounded-[1.5rem] flex items-center justify-center border-[3px] border-dashed transition-colors duration-500 ${step === 'INPUT' ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-indigo-50 border-indigo-200 text-indigo-600'}`}>{step === 'INPUT' ? <Key size={32}/> : <Check size={36} strokeWidth={4}/>}</div></div></div>
            <button onClick={onClose} className="absolute top-4 right-4 p-2 text-slate-300 hover:text-slate-500 hover:bg-slate-50 rounded-full transition-colors"><X size={24}/></button>
            {step === 'INPUT' ? (
                <div className="animate-in fade-in slide-in-from-right-8 duration-500 flex-1 flex flex-col justify-center">
                    <div><h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">Nuovo Accordo Quadro</h2><p className="text-slate-400 text-sm font-medium leading-relaxed px-4">Inserisci il codice identificativo univoco (CIG) per inizializzare l'Accordo Quadro.</p></div>
                    <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                        <div className="relative group"><input autoFocus type="text" maxLength={10} value={cig} onChange={(e) => { const val = e.target.value.replace(/[^a-zA-Z0-9]/g, ''); setCig(val.toUpperCase()); setError(''); }} className={`w-full bg-slate-50 border-2 text-center text-3xl font-black text-slate-800 rounded-2xl py-6 px-4 focus:outline-none focus:bg-white transition-all uppercase placeholder:text-slate-200 tracking-[0.15em] ${isValidCig ? 'border-indigo-100 focus:border-indigo-300' : 'border-slate-100 focus:border-slate-300'}`} placeholder="A1B2C3..."/><span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-white px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border border-slate-100 rounded-full shadow-sm">Codice CIG</span><div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"><span className={`text-[10px] font-bold ${isValidCig ? 'text-indigo-500' : 'text-slate-300'}`}>{cig.length}/10</span></div></div>
                        {error && (<p className="text-red-500 text-xs font-bold animate-pulse bg-red-50 py-2 rounded-lg">{error}</p>)}
                        <button type="submit" disabled={!isValidCig} className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest shadow-xl flex items-center justify-center gap-3 group mt-4 transition-all duration-300 ${isValidCig ? 'bg-slate-900 text-white hover:bg-black hover:scale-[1.02] active:scale-95 cursor-pointer' : 'bg-slate-100 text-slate-300 cursor-not-allowed border border-slate-200 shadow-none'}`}>{isValidCig ? (<>Procedi <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform"/></>) : (<span className="flex items-center gap-2"><Lock size={14}/> Completa il CIG</span>)}</button>
                    </form>
                </div>
            ) : (
                <div className="animate-in fade-in slide-in-from-right-8 duration-500 flex-1 flex flex-col justify-between">
                    <div className="mt-4"><h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Sei sicuro del CIG?</h2><div className="py-4 overflow-x-auto no-scrollbar"><p className="text-4xl md:text-5xl font-black text-indigo-950 tracking-[0.1em] uppercase whitespace-nowrap leading-none drop-shadow-sm select-all">{cig}</p></div><div className="mt-4 mx-4"><div className="relative bg-white rounded-2xl p-4 shadow-[0_4px_20px_-5px_rgba(0,0,0,0.05)] border border-slate-100 flex items-center gap-4"><div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center shrink-0"><Lock size={18} /></div><div className="text-left"><h4 className="text-[10px] font-black text-slate-800 uppercase tracking-wider mb-0.5">Controllo di Sicurezza</h4><p className="text-[10px] text-slate-500 font-medium leading-snug">Il codice diventerà la <strong>chiave univoca</strong> del database.</p></div></div></div></div>
                    <div className="grid grid-cols-2 gap-3 mt-4"><button onClick={() => setStep('INPUT')} className="py-4 bg-white border-2 border-slate-100 text-slate-500 rounded-2xl font-bold uppercase text-xs tracking-widest hover:bg-slate-50 hover:border-slate-200 transition-colors flex items-center justify-center gap-2"><RotateCcw size={16}/> Correggi</button><button onClick={handleFinalConfirm} className="py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"><Check size={18} strokeWidth={3}/> Crea</button></div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default CigEntryModal;
