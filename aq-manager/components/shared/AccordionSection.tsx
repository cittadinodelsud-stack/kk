
import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Edit3, AlertCircle, CheckCircle2 } from 'lucide-react';

interface SummaryItem { label: string; value: string | number | undefined | null; }
interface AccordionSectionProps { 
    title: string; 
    icon: React.ElementType; 
    children: React.ReactNode; 
    summaryValues: SummaryItem[]; 
    initiallyOpen?: boolean; 
    colorClass?: string; 
    missingCount?: number;
    isStatic?: boolean; // Nuova prop per disabilitare accordion
}

const AccordionSection: React.FC<AccordionSectionProps> = ({ title, icon: Icon, children, summaryValues, initiallyOpen = false, colorClass = "slate", missingCount = 0, isStatic = false }) => {
  const [isOpen, setIsOpen] = useState(initiallyOpen || isStatic);
  const colors: Record<string, string> = { slate: 'border-slate-200 text-slate-600 bg-slate-50', blue: 'border-blue-200 text-blue-600 bg-blue-50', indigo: 'border-indigo-200 text-indigo-600 bg-indigo-50', emerald: 'border-emerald-200 text-emerald-600 bg-emerald-50', purple: 'border-purple-200 text-purple-600 bg-purple-50', orange: 'border-orange-200 text-orange-600 bg-orange-50' };
  const activeColor = colors[colorClass] || colors.slate;

  // Se è statico, non permettiamo l'interazione e mostriamo sempre il contenuto
  const handleToggle = () => {
      if (!isStatic) setIsOpen(!isOpen);
  };

  return (
    <div className={`bg-white rounded-2xl border transition-all duration-300 overflow-hidden shadow-sm ${isOpen ? 'border-slate-300 ring-1 ring-slate-200' : 'border-slate-200'} ${isStatic ? 'h-full' : ''}`}>
      <div onClick={handleToggle} className={`${isStatic ? 'cursor-default' : 'cursor-pointer'}`}>
        <div className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${activeColor}`}><Icon size={20} /></div>
                <div>
                    <div className="flex items-center gap-3">
                        <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">{title}</h3>
                        {missingCount > 0 ? (<span className="flex items-center gap-1 bg-red-100 text-red-600 border border-red-200 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide animate-pulse"><AlertCircle size={10} className="stroke-[3px]"/> {missingCount} Mancanti</span>) : (<span className="flex items-center gap-1 bg-emerald-50 text-emerald-600 border border-emerald-100 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide"><CheckCircle2 size={10} className="stroke-[3px]"/> Completo</span>)}
                    </div>
                    {!isOpen && !isStatic && (<p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Clicca per modificare</p>)}
                </div>
            </div>
            {!isStatic && (
                <button className={`p-2 rounded-full transition-colors ${isOpen ? 'bg-slate-100 text-slate-600' : 'text-slate-400 hover:bg-slate-50'}`}>{isOpen ? <ChevronUp size={20}/> : <Edit3 size={18}/>}</button>
            )}
        </div>
        
        {/* Mostra il riepilogo SOLO se NON è statico e NON è aperto */}
        {!isOpen && !isStatic && (<div className="px-5 pb-6 pt-0 animate-in fade-in slide-in-from-top-1 duration-200"><div className="h-px w-full bg-slate-100 mb-4"></div><div className="grid grid-cols-2 md:grid-cols-4 gap-4">{summaryValues.map((item, idx) => (<div key={idx} className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{item.label}</p><p className="text-sm font-bold text-slate-700 truncate" title={item.value?.toString()}>{item.value || <span className="text-slate-300 italic">-</span>}</p></div>))}</div></div>)}
      </div>
      
      {/* Contenuto principale: Sempre visibile se isStatic o isOpen */}
      {(isOpen || isStatic) && (<div className="px-6 pb-8 pt-2 border-t border-slate-100 bg-slate-50/30 animate-in fade-in duration-200 origin-top">{children}</div>)}
    </div>
  );
};

export default AccordionSection;
