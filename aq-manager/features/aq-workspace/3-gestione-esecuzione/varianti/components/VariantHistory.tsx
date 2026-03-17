
import React from 'react';
import { PeriziaVariante, StatoVariante } from '../../../../../types';
import { formatCurrency, formatDate } from '../../../../../constants';
import { Trash2, TrendingUp, TrendingDown, Edit3 } from 'lucide-react';

interface VariantHistoryProps {
    varianti: PeriziaVariante[];
    onRequestDelete: (variantId: string) => void;
}

const VariantHistory: React.FC<VariantHistoryProps> = ({ varianti, onRequestDelete }) => {
    
    // Sort chronological (descending)
    const sorted = [...varianti].sort((a, b) => b.numero - a.numero);

    return (
        <div className="grid gap-6">
            {sorted.map((v) => {
                const isDraft = v.stato === StatoVariante.BOZZA;
                const deltaTotal = (v.deltaLavori || 0) + (v.deltaSicurezza || 0);
                const isIncrease = deltaTotal >= 0;

                // STILI DIFFERENZIATI
                const bgClass = isDraft ? "bg-amber-50/50 border-amber-200 border-dashed" : "bg-white border-slate-200";
                const borderClass = isDraft ? "border-amber-300" : (isIncrease ? "border-indigo-500" : "border-emerald-500");
                const textClass = isDraft ? "text-amber-900" : "text-slate-800";

                return (
                    <div key={v.id} className={`rounded-[2rem] border p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden group ${bgClass}`}>
                        
                        <div className={`absolute top-0 left-0 bottom-0 w-2 ${isDraft ? 'bg-amber-400' : (isIncrease ? 'bg-indigo-500' : 'bg-emerald-500')}`}></div>
                        
                        <div className="flex flex-col md:flex-row justify-between gap-6 pl-4">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    {isDraft ? (
                                        <span className="bg-amber-400 text-white px-3 py-1 rounded-lg text-xs font-black uppercase flex items-center gap-1">
                                            <Edit3 size={12}/> Bozza in Lavorazione
                                        </span>
                                    ) : (
                                        <span className="bg-slate-900 text-white px-3 py-1 rounded-lg text-xs font-black uppercase">
                                            Perizia n. {v.numero}
                                        </span>
                                    )}
                                    <span className="text-xs font-bold text-slate-400">
                                        {isDraft ? "Ultima modifica: " : "Approvata il: "}{formatDate(v.dataApprovazione)}
                                    </span>
                                </div>
                                <h3 className={`text-lg font-black ${textClass} mb-1`}>{v.causale}</h3>
                                <p className="text-sm text-slate-500 leading-relaxed line-clamp-2">
                                    {v.descrizioneTecnica || "Nessuna descrizione inserita"}
                                </p>
                            </div>

                            <div className="flex items-center gap-8">
                                <div className="text-right">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Impatto Economico</p>
                                    <div className={`flex items-center justify-end gap-2 text-xl font-black ${isDraft ? 'text-amber-600' : (isIncrease ? 'text-indigo-600' : 'text-emerald-600')}`}>
                                        {isIncrease ? <TrendingUp size={20}/> : <TrendingDown size={20}/>}
                                        {formatCurrency(Math.abs(deltaTotal))}
                                    </div>
                                </div>

                                <div className={`p-4 rounded-xl border min-w-[140px] ${isDraft ? 'bg-amber-100 border-amber-200' : 'bg-slate-50 border-slate-100'}`}>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Nuovo Contratto</p>
                                    <p className={`text-base font-black ${isDraft ? 'text-amber-900' : 'text-slate-800'}`}>
                                        {formatCurrency(v.quadroEconomicoPost?.importoContrattuale || 0)}
                                    </p>
                                </div>

                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRequestDelete(v.id);
                                    }}
                                    className={`p-3 rounded-xl transition-all z-10 
                                        ${isDraft 
                                            ? 'bg-amber-200 text-amber-700 hover:bg-red-500 hover:text-white' 
                                            : 'text-slate-300 hover:text-red-500 hover:bg-red-50'
                                        }`}
                                    title="Elimina Variante"
                                >
                                    <Trash2 size={20}/>
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default VariantHistory;
