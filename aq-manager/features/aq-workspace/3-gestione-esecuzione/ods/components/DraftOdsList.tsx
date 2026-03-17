
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { StickyNote, Edit3, Wallet, Trash2, CalendarClock, ArrowRight, AlertCircle, Search, ArrowUpDown, XCircle, UserCircle, PenLine, AlertTriangle, Clock, Euro, Calendar, Check } from 'lucide-react';
import { OrdineDiServizio, AccordoQuadro } from '../../../../../types';
import { formatDate, formatCurrency } from '../../../../../constants';

interface DraftOdsListProps {
    draftList: OrdineDiServizio[];
    onView: (ods: OrdineDiServizio) => void;
    onDelete: (id: string) => void;
    onUpdateTitle: (id: string, newTitle: string) => void;
    aq: AccordoQuadro;
}

const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-16 bg-amber-50/30 border-2 border-dashed border-amber-100 rounded-[2rem] text-center">
        <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mb-4">
            <StickyNote size={28} className="text-amber-300"/>
        </div>
        <p className="font-bold text-sm uppercase tracking-wide text-amber-800/60">Nessuna bozza in programma</p>
        <p className="text-xs text-amber-700/40 mt-1">Usa il pulsante "Nuovo Appunto" per pianificare.</p>
    </div>
);

const DraftOdsCard = ({ ods, onView, onDelete, onUpdateTitle }: any) => {
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [editTitle, setEditTitle] = useState(ods.oggetto);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isEditingTitle && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isEditingTitle]);

    const handleCardClick = (e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        if (target.closest('button') || target.closest('input')) return;
        if (!isEditingTitle) {
            onView(ods);
        }
    };

    const handleSaveTitle = (e?: React.MouseEvent | React.KeyboardEvent) => {
        if (e) {
            e.stopPropagation();
            e.preventDefault();
        }
        if (editTitle.trim() !== '' && editTitle !== ods.oggetto) {
            onUpdateTitle(ods.id, editTitle.trim());
        } else {
            setEditTitle(ods.oggetto);
        }
        setIsEditingTitle(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSaveTitle(e);
        } else if (e.key === 'Escape') {
            setEditTitle(ods.oggetto);
            setIsEditingTitle(false);
        }
    };

    // CALCOLO STATO TEMPORALE
    const today = new Date();
    today.setHours(0,0,0,0);
    const plannedDate = new Date(ods.dataEmissione);
    const diffTime = plannedDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let statusBadge = null;
    let borderColor = "hover:border-amber-300";
    
    if (diffDays < 0) {
        statusBadge = (
            <span className="bg-red-100 text-red-700 text-[9px] font-black px-2 py-1 rounded-lg border border-red-200 uppercase tracking-wide flex items-center gap-1">
                <AlertTriangle size={10}/> Scaduto
            </span>
        );
        borderColor = "border-red-200 hover:border-red-400 bg-red-50/30";
    } else if (diffDays <= 7) {
        statusBadge = (
            <span className="bg-amber-100 text-amber-800 text-[9px] font-black px-2 py-1 rounded-lg border border-amber-200 uppercase tracking-wide flex items-center gap-1">
                <Clock size={10}/> In Scadenza
            </span>
        );
        borderColor = "border-amber-200 hover:border-amber-400 bg-amber-50/30";
    } else {
        statusBadge = (
            <span className="bg-slate-100 text-slate-600 text-[9px] font-black px-2 py-1 rounded-lg border border-slate-200 uppercase tracking-wide flex items-center gap-1">
                <CalendarClock size={10}/> Programmato
            </span>
        );
        borderColor = "border-slate-200 hover:border-indigo-300 bg-white";
    }

    return (
        <div 
            className={`group relative flex flex-col justify-between p-5 rounded-[1.5rem] border transition-all cursor-pointer h-full overflow-hidden hover:shadow-xl ${borderColor}`}
            onClick={handleCardClick}
        >
            <div className="relative z-10 flex-1">
                <div className="flex justify-between items-start mb-4 mt-2">
                    <div className="flex items-center gap-2">
                        {statusBadge}
                    </div>
                    <button 
                        type="button"
                        onClick={(e) => { 
                            e.stopPropagation(); 
                            e.nativeEvent.stopImmediatePropagation();
                            onDelete(ods.id); 
                        }} 
                        className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100 cursor-pointer relative z-50"
                        title="Elimina Bozza"
                    >
                        <Trash2 size={16}/>
                    </button>
                </div>

                {isEditingTitle ? (
                    <div className="flex items-center gap-2 w-full mb-2">
                        <input 
                            ref={inputRef}
                            type="text" 
                            value={editTitle} 
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={handleKeyDown}
                            onBlur={() => handleSaveTitle()}
                            className="flex-1 text-sm font-bold border border-blue-300 rounded px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-200"
                        />
                        <button 
                            type="button" 
                            onMouseDown={(e) => handleSaveTitle(e)} 
                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                            <Check size={14} />
                        </button>
                        <button 
                            type="button" 
                            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setEditTitle(ods.oggetto); setIsEditingTitle(false); }} 
                            className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                        >
                            <XCircle size={14} />
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 group/title mb-2">
                        <h4 className="font-bold text-base text-slate-800 leading-snug group-hover:text-indigo-900 transition-colors line-clamp-2">
                            {ods.oggetto}
                        </h4>
                        <button 
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setIsEditingTitle(true); }}
                            className="opacity-0 group-hover/title:opacity-100 p-1 text-slate-400 hover:text-blue-600 transition-opacity"
                            title="Modifica Titolo"
                        >
                            <Edit3 size={14} />
                        </button>
                    </div>
                )}
                
                <p className="text-xs text-slate-500 line-clamp-2 mb-4 font-medium leading-relaxed">
                    {ods.descrizione || <span className="italic opacity-50">Nessuna nota aggiuntiva...</span>}
                </p>
            </div>

            <div>
                <div className="pt-4 border-t border-slate-100/50 flex items-end justify-between relative z-10">
                    <div>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Previsto per
                        </p>
                        <p className={`text-xs font-bold font-mono ${diffDays < 0 ? 'text-red-600' : 'text-slate-700'}`}>
                            {formatDate(ods.dataEmissione)}
                        </p>
                    </div>

                    {ods.importoStimato > 0 && (
                        <div className="text-right">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Stima</p>
                            <p className="text-sm font-black font-mono text-slate-700 group-hover:text-amber-600 transition-colors">
                                {formatCurrency(ods.importoStimato)}
                            </p>
                        </div>
                    )}
                </div>
            </div>
            
            <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300 text-indigo-400 pointer-events-none z-0">
                <ArrowRight size={24}/>
            </div>
        </div>
    );
};

const BudgetBar = ({ planned, spent, total }: { planned: number, spent: number, total: number }) => {
    const spentPercent = Math.min(100, (spent / total) * 100);
    const plannedPercent = Math.min(100 - spentPercent, (planned / total) * 100);
    const overflowAmount = Math.max(0, (spent + planned) - total);
    
    const barSpent = (spent / total) * 100;
    const barPlanned = (planned / total) * 100;
    const totalUsage = barSpent + barPlanned;
    const isOverflow = totalUsage > 100;
    
    const visibleSpent = Math.min(100, barSpent);
    const visiblePlanned = Math.min(100 - visibleSpent, barPlanned);
    const visibleOverflow = Math.max(0, totalUsage - 100);

    return (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm mb-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-400 to-orange-600"></div>
            
            <div className="flex justify-between items-end mb-3">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 text-amber-600 rounded-xl"><StickyNote size={20}/></div>
                    <div>
                        <h4 className="text-lg font-black text-slate-800 uppercase tracking-tight">Programmazione</h4>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Budget & Appunti</p>
                    </div>
                </div>
                
                <div className="flex items-center gap-4 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                    <div className="text-center px-2">
                        <p className="text-[9px] uppercase font-bold text-slate-400">Pianificato</p>
                        <p className="text-sm font-black text-amber-600">{formatCurrency(planned)}</p>
                    </div>
                    <div className="w-px h-6 bg-slate-200"></div>
                    <div className="text-center px-2">
                        <p className="text-[9px] uppercase font-bold text-slate-400">Plafond</p>
                        <p className="text-sm font-black text-slate-800">{formatCurrency(total)}</p>
                    </div>
                </div>
            </div>

            <div className="h-4 bg-slate-100 rounded-full overflow-hidden flex w-full relative">
                <div className="h-full bg-blue-500 group relative" style={{ width: `${visibleSpent}%` }} title={`Speso: ${formatCurrency(spent)}`}></div>
                <div className="h-full bg-amber-400 group relative" style={{ width: `${visiblePlanned}%` }} title={`Pianificato: ${formatCurrency(planned)}`}></div>
                {isOverflow && (
                    <div className="h-full bg-[repeating-linear-gradient(45deg,_#ef4444_0,_#ef4444_5px,_#dc2626_5px,_#dc2626_10px)] relative group w-full" style={{ width: `${Math.min(visibleOverflow, 100)}%` }} title={`Eccesso: ${formatCurrency(overflowAmount)}`}></div>
                )}
            </div>

            <div className="flex justify-between items-start mt-3">
                <div className="flex gap-4">
                    <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        <span className="text-[10px] font-bold text-slate-500">Emesso</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-amber-400"></div>
                        <span className="text-[10px] font-bold text-slate-500">Pianificato</span>
                    </div>
                </div>
                {isOverflow ? (
                    <div className="flex items-center gap-1.5 text-red-600">
                        <AlertCircle size={12}/>
                        <span className="text-[10px] font-black uppercase">Eccesso: {formatCurrency(overflowAmount)}</span>
                    </div>
                ) : (
                    <span className="text-[10px] font-bold text-emerald-600">Residuo: {formatCurrency(total - spent - planned)}</span>
                )}
            </div>
        </div>
    );
};

const DraftOdsList: React.FC<DraftOdsListProps> = ({ draftList, onView, onDelete, onUpdateTitle, aq }) => {
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'DATE' | 'AMOUNT'>('DATE');
    const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('ASC');

    const totalContract = aq.quadroEconomico.importoContrattuale;
    const spentAmount = aq.ods.filter(o => o.numero > 0).reduce((acc, o) => acc + (o.importoNetto || 0), 0);
    const plannedAmount = draftList.reduce((acc, o) => acc + (o.importoStimato || 0), 0);

    const filteredAndSortedList = useMemo(() => {
        let result = [...draftList];
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(o => o.oggetto.toLowerCase().includes(q) || o.descrizione?.toLowerCase().includes(q));
        }
        
        result.sort((a, b) => {
            let valA, valB;
            
            if (sortBy === 'AMOUNT') {
                valA = a.importoStimato || 0;
                valB = b.importoStimato || 0;
            } else {
                valA = new Date(a.dataEmissione).getTime();
                valB = new Date(b.dataEmissione).getTime();
            }
            
            return sortDir === 'ASC' ? valA - valB : valB - valA;
        });
        return result;
    }, [draftList, search, sortBy, sortDir]);

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
            <BudgetBar total={totalContract} spent={spentAmount} planned={plannedAmount} />
            
            {/* TOOLBAR */}
            {draftList.length > 0 && (
                <div className="flex flex-col md:flex-row gap-3 mb-6 p-1">
                    <div className="flex-1 relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-amber-500 transition-colors" size={18}/>
                        <input 
                            type="text" 
                            placeholder="Cerca negli appunti..." 
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-amber-100 focus:border-amber-300 transition-all shadow-sm"
                        />
                        {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><XCircle size={16}/></button>}
                    </div>
                    
                    <div className="flex gap-2">
                        <button 
                            onClick={() => {
                                if (sortBy === 'AMOUNT') setSortDir(sortDir === 'ASC' ? 'DESC' : 'ASC');
                                else { setSortBy('AMOUNT'); setSortDir('DESC'); }
                            }}
                            className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all shadow-sm whitespace-nowrap ${sortBy === 'AMOUNT' ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                        >
                            <ArrowUpDown size={14}/> Importo
                        </button>
                        
                        <button 
                            onClick={() => {
                                if (sortBy === 'DATE') setSortDir(sortDir === 'ASC' ? 'DESC' : 'ASC');
                                else { setSortBy('DATE'); setSortDir('ASC'); }
                            }}
                            className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all shadow-sm whitespace-nowrap ${sortBy === 'DATE' ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                        >
                            <ArrowUpDown size={14}/> Data Prevista
                        </button>
                    </div>
                </div>
            )}

            {filteredAndSortedList.length === 0 ? (
                search ? <div className="text-center py-10 text-slate-400 text-sm italic">Nessun appunto trovato.</div> : <EmptyState />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredAndSortedList.map(ods => (
                        <DraftOdsCard 
                            key={ods.id} 
                            ods={ods} 
                            onView={onView} 
                            onDelete={onDelete} 
                            onUpdateTitle={onUpdateTitle}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default DraftOdsList;
