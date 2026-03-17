
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LayoutList, Receipt, FileSearch, History, Trash2, ChevronRight, AlertCircle, Search, ArrowUpDown, XCircle, UserCircle, PenLine, Edit3, Ban, Check } from 'lucide-react';
import { OrdineDiServizio, StatoDocumento } from '../../../../../types';
import { formatDate, formatCurrency } from '../../../../../constants';

interface OfficialOdsListProps {
    odsList: OrdineDiServizio[];
    getSalNumber: (id?: string) => number | null;
    onEdit: (ods: OrdineDiServizio) => void;
    onDelete: (id: string) => void;
    onCorrectDate: (e: React.MouseEvent, ods: OrdineDiServizio) => void;
    onUpdateTitle: (id: string, newTitle: string) => void;
}

const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[2rem] border border-slate-100 shadow-sm text-center">
        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
            <LayoutList size={32} className="text-slate-300"/>
        </div>
        <h3 className="text-lg font-black text-slate-800 mb-2">Nessun Ordine Emesso</h3>
        <p className="text-slate-400 text-sm max-w-xs mx-auto">Non sono stati ancora emessi Ordini di Servizio ufficiali per questa commessa.</p>
    </div>
);

const OfficialOdsRow = ({ ods, onEdit, onDelete, onCorrectDate, onUpdateTitle, salNumber }: any) => {
    const isInSAL = !!ods.salRiferimento;
    const isDraft = ods.statoDocumento === StatoDocumento.BOZZA;
    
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
            onEdit(ods);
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

    return (
        <div 
            className={`group relative flex items-center gap-4 p-3 rounded-lg border transition-all duration-200 cursor-pointer mb-2 hover:shadow-md
                ${isDraft 
                    ? 'bg-amber-50/40 border-amber-200 border-dashed' 
                    : 'bg-white border-slate-200 hover:border-blue-300'
                }`}
            onClick={handleCardClick}
        >
            {/* Status Indicator Bar */}
            <div className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full transition-colors 
                ${isDraft ? 'bg-amber-400' : (isInSAL ? 'bg-emerald-500' : 'bg-slate-300 group-hover:bg-blue-600')}`}>
            </div>

            {/* 1. Number & Date (Compact) */}
            <div className="flex flex-col items-center justify-center min-w-[60px] pl-2 border-r border-slate-100 pr-4">
                <span className={`text-xl font-black leading-none ${isDraft ? 'text-amber-600' : 'text-slate-800 group-hover:text-blue-700'}`}>
                    {ods.numero}
                </span>
                <span className="text-[9px] font-mono text-slate-400 mt-1">{formatDate(ods.dataEmissione)}</span>
            </div>

            {/* 2. Main Content (Expanded) */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                    {isEditingTitle ? (
                        <div className="flex items-center gap-2 w-full max-w-md">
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
                        <div className="flex items-center gap-2 group/title">
                            <h4 className={`text-sm font-bold truncate ${isDraft ? 'text-amber-900' : 'text-slate-900'}`}>
                                {ods.oggetto}
                            </h4>
                            <button 
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setIsEditingTitle(true); }}
                                className="opacity-0 group-hover/title:opacity-100 p-1 text-slate-400 hover:text-blue-600 transition-opacity"
                                title="Modifica Titolo"
                            >
                                <Edit3 size={12} />
                            </button>
                        </div>
                    )}
                    
                    {/* Compact Badges */}
                    {isDraft && <span className="text-[9px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded border border-amber-200 uppercase">Bozza</span>}
                    {isInSAL && <span className="text-[9px] font-black bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-100 uppercase">SAL {salNumber}</span>}
                    {ods.isRichiestaPreventivo && <span className="text-[9px] font-bold bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded border border-purple-200 uppercase">Preventivo</span>}
                </div>
                
                <div className="flex items-center gap-3 text-[10px] text-slate-500">
                    <span className="truncate max-w-[300px] opacity-80">{ods.descrizione || 'Nessuna descrizione...'}</span>
                    {ods.createdBy && <span className="text-slate-300 flex items-center gap-1"><UserCircle size={10}/> {ods.createdBy}</span>}
                </div>
            </div>

            {/* 3. Financials (Right Aligned) */}
            <div className="text-right min-w-[100px]">
                {(ods.importoNetto > 0 || ods.importoStimato > 0) ? (
                    <p className={`text-sm font-black font-mono tracking-tight ${isInSAL ? 'text-emerald-600' : 'text-slate-700'}`}>
                        {formatCurrency(isDraft ? (ods.importoStimato || 0) : ods.importoNetto)}
                    </p>
                ) : (
                    <span className="text-[10px] text-slate-300 italic">--</span>
                )}
            </div>

            {/* 4. Actions (Hover only or sparse) */}
            <div className="flex items-center gap-1 pl-2 border-l border-slate-100">
                {!isInSAL && !isDraft && (
                    <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onCorrectDate(e, ods); }} 
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                        title="Rettifica Data"
                    >
                        <History size={14}/>
                    </button>
                )}
                <button 
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onDelete(ods.id); }} 
                    className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    title="Elimina"
                >
                    <Trash2 size={14}/>
                </button>
                <div className="p-1 text-slate-300"><ChevronRight size={16}/></div>
            </div>
        </div>
    );
};

const OfficialOdsList: React.FC<OfficialOdsListProps> = ({ odsList, getSalNumber, onEdit, onDelete, onCorrectDate, onUpdateTitle }) => {
    // STATE FOR FILTERING
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'DATE' | 'NUMBER' | 'AMOUNT'>('NUMBER');
    const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('DESC');
    const [filterStatus, setFilterStatus] = useState<'ALL' | 'IN_SAL' | 'PENDING' | 'DRAFT'>('ALL');

    const officialList = odsList.filter(o => o.numero > 0);
    const draftList = odsList.filter(o => o.numero === 0);
    
    const totalAmount = officialList.reduce((acc, o) => acc + o.importoNetto, 0);

    const filteredAndSortedList = useMemo(() => {
        let result = [...odsList];

        // 1. Filter by Search
        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(o => o.oggetto.toLowerCase().includes(q) || o.descrizione?.toLowerCase().includes(q));
        }

        // 2. Filter by Status
        if (filterStatus === 'IN_SAL') {
            result = result.filter(o => !!o.salRiferimento);
        } else if (filterStatus === 'PENDING') {
            result = result.filter(o => !o.salRiferimento && o.numero > 0);
        } else if (filterStatus === 'DRAFT') {
            result = result.filter(o => o.numero === 0);
        }

        // 3. Sort
        result.sort((a, b) => {
            const isDraftA = a.numero === 0;
            const isDraftB = b.numero === 0;

            if (sortBy === 'NUMBER') {
                if (isDraftA && !isDraftB) return sortDir === 'DESC' ? -1 : 1;
                if (!isDraftA && isDraftB) return sortDir === 'DESC' ? 1 : -1;
                if (isDraftA && isDraftB) {
                    return sortDir === 'DESC' 
                        ? new Date(b.dataEmissione).getTime() - new Date(a.dataEmissione).getTime()
                        : new Date(a.dataEmissione).getTime() - new Date(b.dataEmissione).getTime();
                }
                const valA = a.numero; 
                const valB = b.numero;
                return sortDir === 'ASC' ? valA - valB : valB - valA;
            }

            let valA, valB;
            switch(sortBy) {
                case 'AMOUNT': 
                    valA = a.importoNetto || a.importoStimato || 0; 
                    valB = b.importoNetto || b.importoStimato || 0; 
                    break;
                case 'DATE':
                    valA = new Date(a.dataEmissione).getTime(); 
                    valB = new Date(b.dataEmissione).getTime(); 
                    break;
                default: 
                    valA = 0; valB = 0;
            }
            return sortDir === 'ASC' ? valA - valB : valB - valA;
        });

        return result;
    }, [odsList, search, sortBy, sortDir, filterStatus]);

    if (odsList.length === 0) return <EmptyState />;

    return (
        <div className="animate-in fade-in slide-in-from-bottom-2">
            
            {/* HEADER CON STATS INTEGRATE */}
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white p-6 rounded-[2rem] shadow-lg mb-6 flex flex-col md:flex-row md:items-center justify-between border border-blue-400/20 gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm"><LayoutList size={24}/></div>
                    <div>
                        <h3 className="text-xl font-black uppercase tracking-tight">Registro Ordini</h3>
                        <p className="text-blue-100 text-xs font-medium opacity-80">Gestione esecutiva e contabile</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
                    <div className="text-center px-2">
                        <p className="text-[10px] uppercase font-bold text-blue-200">Totale Emessi</p>
                        <p className="text-lg font-black">{officialList.length}</p>
                    </div>
                    <div className="w-px h-8 bg-white/20"></div>
                    <div className="text-center px-2">
                        <p className="text-[10px] uppercase font-bold text-blue-200">Importo Complessivo</p>
                        <p className="text-lg font-black">{formatCurrency(totalAmount)}</p>
                    </div>
                </div>
            </div>

            {/* TOOLBAR FILTRI COMPATTA */}
            <div className="flex flex-col md:flex-row gap-3 mb-4 p-1">
                <div className="flex-1 relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={16}/>
                    <input 
                        type="text" 
                        placeholder="Cerca ordine..." 
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg py-2 pl-9 pr-4 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition-all shadow-sm"
                    />
                    {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><XCircle size={14}/></button>}
                </div>
                
                <div className="flex gap-2">
                    <button 
                        onClick={() => {
                            if (sortBy === 'NUMBER') setSortDir(sortDir === 'ASC' ? 'DESC' : 'ASC');
                            else { setSortBy('NUMBER'); setSortDir('DESC'); }
                        }}
                        className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 text-[10px] font-bold transition-all shadow-sm whitespace-nowrap ${sortBy === 'NUMBER' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                        <ArrowUpDown size={12}/> Numero
                    </button>
                    
                    <button 
                        onClick={() => {
                            if (sortBy === 'DATE') setSortDir(sortDir === 'ASC' ? 'DESC' : 'ASC');
                            else { setSortBy('DATE'); setSortDir('DESC'); }
                        }}
                        className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 text-[10px] font-bold transition-all shadow-sm whitespace-nowrap ${sortBy === 'DATE' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                        <ArrowUpDown size={12}/> Data
                    </button>
                </div>
            </div>

            {/* LISTA COMPATTA */}
            <div className="space-y-0.5">
                {filteredAndSortedList.length > 0 ? (
                    filteredAndSortedList.map(ods => (
                            <OfficialOdsRow 
                                key={ods.id} 
                                ods={ods} 
                                onEdit={onEdit} 
                                onDelete={onDelete} 
                                onCorrectDate={onCorrectDate} 
                                onUpdateTitle={onUpdateTitle}
                                salNumber={getSalNumber(ods.salRiferimento)} 
                            />
                    ))
                ) : (
                    <div className="text-center py-10 text-slate-400 text-sm italic">Nessun ordine trovato con i filtri attuali.</div>
                )}
            </div>
        </div>
    );
};

export default OfficialOdsList;
