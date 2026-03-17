
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { StickyNote, X, Wallet, Save, Calendar, AlertTriangle, Ban, Clock, CalendarDays, Hourglass, ListPlus, Trash2, Plus, GripVertical, CheckCircle2, MapPin, ChevronDown } from 'lucide-react';
import { AccordoQuadro } from '../../../../../types';
import { formatDate, formatCurrency } from '../../../../../constants';

interface DraftCreationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (draftInput: any) => void;
    aq: AccordoQuadro;
}

type TimeHorizon = 'ASAP' | 'WEEK' | 'MONTH' | 'CUSTOM';

const DraftCreationModal: React.FC<DraftCreationModalProps> = ({ isOpen, onClose, onSave, aq }) => {
    // STATE BASIC
    const [title, setTitle] = useState('');
    const [location, setLocation] = useState(''); // NUOVO STATO LUOGO
    const [budget, setBudget] = useState<number>(0);
    
    // LIST BUILDER STATE
    const [listItems, setListItems] = useState<string[]>([]);
    const [currentListItem, setCurrentListItem] = useState('');

    // TIMING STATE AVANZATO
    const [timeHorizon, setTimeHorizon] = useState<TimeHorizon>('ASAP');
    const [customDate, setCustomDate] = useState(new Date().toISOString().split('T')[0]);
    
    // Sub-selezioni per Week/Month
    const [selectedWeekIdx, setSelectedWeekIdx] = useState<number>(0); // 0-3 (Week 1-4)
    const [selectedMonthStr, setSelectedMonthStr] = useState<string>(''); // YYYY-MM

    // Reset on Open
    useEffect(() => {
        if(isOpen) {
            setTitle('');
            setLocation('');
            setBudget(0);
            setListItems([]);
            setCurrentListItem('');
            setTimeHorizon('ASAP');
            setCustomDate(new Date().toISOString().split('T')[0]);
            setSelectedWeekIdx(getCurrentWeekIndex());
            setSelectedMonthStr(new Date().toISOString().slice(0, 7));
        }
    }, [isOpen]);

    const getCurrentWeekIndex = () => {
        const d = new Date();
        const date = d.getDate();
        // Semplificazione: Settimana 1 (1-7), 2 (8-14), 3 (15-21), 4 (22+)
        if (date <= 7) return 0;
        if (date <= 14) return 1;
        if (date <= 21) return 2;
        return 3;
    };

    // GENERATORE OPZIONI MESI (Limitato alla scadenza contratto)
    const availableMonths = useMemo(() => {
        const options = [];
        const start = new Date();
        start.setDate(1); // Primo del mese corrente
        
        // Determina la data di fine basata sui dati dell'AQ
        const endStr = aq.dataUltimazioneLavori || aq.dataScadenzaRicalcolata || aq.dataScadenzaTeorica;
        let end = endStr ? new Date(endStr) : new Date(new Date().setFullYear(new Date().getFullYear() + 1)); // Fallback 1 anno se nullo

        // Se la data calcolata non è valida, fallback 1 anno
        if (isNaN(end.getTime())) {
             end = new Date(new Date().setFullYear(new Date().getFullYear() + 1));
        }

        // Se il contratto è già scaduto, mostriamo comunque il mese corrente per permettere operazioni
        if (end < start) {
            end = new Date(start);
        }
        
        let current = new Date(start);
        while (current <= end) {
            const val = current.toISOString().slice(0, 7); // YYYY-MM
            let label = current.toLocaleString('it-IT', { month: 'long', year: 'numeric' });
            label = label.charAt(0).toUpperCase() + label.slice(1);
            
            options.push({ val, label });
            current.setMonth(current.getMonth() + 1);
        }
        return options;
    }, [aq]);

    // HANDLERS LISTA
    const addListItem = () => {
        if (currentListItem.trim()) {
            setListItems([...listItems, currentListItem.trim()]);
            setCurrentListItem('');
        }
    };

    const removeListItem = (index: number) => {
        setListItems(listItems.filter((_, i) => i !== index));
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addListItem();
        }
    };

    // CALCOLO DATA FINALE PRECISA
    const calculateFinalDate = () => {
        const today = new Date();
        
        if (timeHorizon === 'ASAP') {
            today.setDate(today.getDate() + 2); 
            return today.toISOString().split('T')[0];
        }
        
        if (timeHorizon === 'WEEK') {
            // Calcola il Lunedì della settimana selezionata nel mese corrente
            const currentYear = today.getFullYear();
            const currentMonth = today.getMonth();
            
            // Trova il primo lunedì o usa il 1° del mese se week 1
            // Semplificazione UX: Week 1 = 1° del mese + offset
            const targetDay = (selectedWeekIdx * 7) + 1; 
            const targetDate = new Date(currentYear, currentMonth, targetDay);
            
            // Se la data calcolata è già passata oggi, usiamo oggi
            if (targetDate < today) return today.toISOString().split('T')[0];
            return targetDate.toISOString().split('T')[0];
        }
        
        if (timeHorizon === 'MONTH') {
            if (!selectedMonthStr) return today.toISOString().split('T')[0];
            // Ritorna il 1° del mese selezionato
            return `${selectedMonthStr}-01`;
        }
        
        return customDate;
    };

    const handleSave = () => {
        // Uniamo la lista in una stringa formattata
        const itemsText = listItems.length > 0 
            ? listItems.map(item => `• ${item}`).join('\n')
            : '';
            
        // Se c'è un luogo, lo mettiamo in testa alla descrizione
        const locationText = location ? `📍 Luogo: ${location}\n\n` : '';
        const formattedDescription = locationText + itemsText;

        const finalData = {
            data: calculateFinalDate(), // Questa data verrà usata per ordinamento e alert
            oggetto: title,
            descrizione: formattedDescription,
            importoStimato: budget,
            // Salviamo anche i metadata per visualizzazione se necessario in futuro
            meta_orizzonte: timeHorizon
        };
        
        onSave(finalData);
    };

    // --- CONTROLLO BUDGET ---
    const authorized = aq.quadroEconomico.importoContrattuale;
    const tolerance = authorized * 1.05;
    const existingCommitted = aq.ods.reduce((acc, o) => acc + (o.importoNetto || o.importoStimato || 0), 0);
    const projectedTotal = existingCommitted + budget;
    
    const isOverAuthorized = projectedTotal > authorized;
    const isCritical = projectedTotal > tolerance;

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            {/* MAX WIDTH 6XL per layout panoramico */}
            <div className={`bg-white w-full max-w-6xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 border-4 max-h-[95vh] transition-colors ${isCritical ? 'border-red-500' : 'border-white'}`}>
                
                {/* HEADER WIDESCREEN */}
                <div className="relative bg-gradient-to-r from-amber-50 via-white to-amber-50 p-8 pb-6 border-b border-amber-100 flex justify-between items-center shrink-0">
                    <div className="absolute top-0 right-0 p-6 opacity-10 text-amber-600 pointer-events-none"><StickyNote size={180}/></div>
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-2">
                            <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-amber-200 shadow-sm flex items-center gap-2">
                                <StickyNote size={12}/> Programmazione Lavori
                            </span>
                        </div>
                        <h3 className="text-3xl font-black text-slate-800 tracking-tight leading-none">Nuovo Appunto Operativo</h3>
                        <p className="text-sm text-slate-500 font-medium mt-1">Pianifica interventi e impegni di spesa futuri.</p>
                    </div>
                    <button onClick={onClose} className="bg-white hover:bg-slate-50 rounded-full p-3 text-slate-400 hover:text-slate-600 transition-colors shadow-sm relative z-20"><X size={28}/></button>
                </div>
                
                {/* LAYOUT A 2 COLONNE SCROLLABILE */}
                {/* NOTA: pb-32 aggiunto per evitare che i dropdown in fondo vengano tagliati */}
                <div className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/50 pb-32">
                    <div className="p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                        
                        {/* COLONNA SX: DATI PRINCIPALI (7 cols) */}
                        <div className="lg:col-span-7 space-y-8">
                            
                            {/* TITOLO */}
                            <div>
                                <label className="block text-xs font-black text-slate-500 uppercase mb-3 ml-1 tracking-wide">Oggetto dell'Intervento</label>
                                <input 
                                    type="text" 
                                    placeholder="Es. Ripristino intonaci facciata nord..." 
                                    value={title} 
                                    onChange={e => setTitle(e.target.value)} 
                                    autoFocus
                                    className="w-full bg-white border-2 border-slate-200 rounded-2xl p-5 text-xl font-bold text-slate-800 outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 transition-all placeholder:text-slate-300 shadow-sm"
                                />
                            </div>

                            {/* NUOVO CAMPO: LUOGO ESATTO */}
                            <div>
                                <label className="block text-xs font-black text-slate-500 uppercase mb-3 ml-1 tracking-wide flex items-center gap-2">
                                    <MapPin size={16}/> Luogo Esatto Intervento
                                </label>
                                <input 
                                    type="text" 
                                    placeholder="Es. Piano 2, Aula Magna, Via Roma 42..." 
                                    value={location} 
                                    onChange={e => setLocation(e.target.value)} 
                                    className="w-full bg-white border-2 border-slate-200 rounded-2xl p-4 text-sm font-bold text-slate-700 outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 transition-all placeholder:text-slate-300 shadow-sm"
                                />
                            </div>

                            {/* LISTA LAVORAZIONI */}
                            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
                                <label className="block text-xs font-black text-slate-500 uppercase mb-4 flex items-center gap-2 tracking-wide">
                                    <ListPlus size={16} className="text-amber-500"/> Dettagli e Lavorazioni
                                </label>
                                
                                {/* Input Builder */}
                                <div className="flex gap-2 mb-6">
                                    <input 
                                        type="text" 
                                        placeholder="Scrivi una voce e premi invio..." 
                                        value={currentListItem} 
                                        onChange={e => setCurrentListItem(e.target.value)} 
                                        onKeyDown={handleKeyDown}
                                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium outline-none focus:border-amber-400 focus:bg-white transition-all"
                                    />
                                    <button 
                                        onClick={addListItem}
                                        disabled={!currentListItem.trim()}
                                        className="bg-slate-900 text-white p-3 rounded-xl hover:bg-amber-500 disabled:opacity-50 disabled:bg-slate-200 transition-all shadow-md"
                                    >
                                        <Plus size={20}/>
                                    </button>
                                </div>

                                {/* Render Lista */}
                                <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-2">
                                    {listItems.length === 0 && (
                                        <div className="text-center py-8 text-slate-300 text-xs font-medium italic border-2 border-dashed border-slate-100 rounded-2xl">
                                            Nessun dettaglio inserito.
                                        </div>
                                    )}
                                    {listItems.map((item, idx) => (
                                        <div key={idx} className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100 group hover:border-amber-200 transition-colors animate-in slide-in-from-left-2 duration-200">
                                            <div className="mt-1 text-amber-400"><GripVertical size={14}/></div>
                                            <p className="flex-1 text-sm text-slate-700 font-medium leading-snug">{item}</p>
                                            <button onClick={() => removeListItem(idx)} className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                                                <Trash2 size={16}/>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* COLONNA DX: PARAMETRI (5 cols) */}
                        <div className="lg:col-span-5 space-y-6">
                            
                            {/* BOX TEMPORALE */}
                            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm relative z-20">
                                <label className="block text-xs font-black text-slate-500 uppercase mb-4 tracking-wide">Orizzonte Temporale</label>
                                
                                <div className="grid grid-cols-2 gap-3 mb-6">
                                    <button onClick={() => setTimeHorizon('ASAP')} className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${timeHorizon === 'ASAP' ? 'bg-red-50 border-red-400 text-red-700 shadow-md ring-2 ring-red-100' : 'bg-slate-50 border-slate-100 text-slate-400 hover:bg-white'}`}>
                                        <Hourglass size={24}/>
                                        <span className="text-[10px] font-black uppercase">Urgente</span>
                                    </button>
                                    <button onClick={() => setTimeHorizon('WEEK')} className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${timeHorizon === 'WEEK' ? 'bg-amber-50 border-amber-400 text-amber-700 shadow-md ring-2 ring-amber-100' : 'bg-slate-50 border-slate-100 text-slate-400 hover:bg-white'}`}>
                                        <CalendarDays size={24}/>
                                        <span className="text-[10px] font-black uppercase">Settimana</span>
                                    </button>
                                    <button onClick={() => setTimeHorizon('MONTH')} className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${timeHorizon === 'MONTH' ? 'bg-blue-50 border-blue-400 text-blue-700 shadow-md ring-2 ring-blue-100' : 'bg-slate-50 border-slate-100 text-slate-400 hover:bg-white'}`}>
                                        <Clock size={24}/>
                                        <span className="text-[10px] font-black uppercase">Mese</span>
                                    </button>
                                    <button onClick={() => setTimeHorizon('CUSTOM')} className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${timeHorizon === 'CUSTOM' ? 'bg-slate-800 border-slate-600 text-white shadow-md' : 'bg-slate-50 border-slate-100 text-slate-400 hover:bg-white'}`}>
                                        <Calendar size={24}/>
                                        <span className="text-[10px] font-black uppercase">Data</span>
                                    </button>
                                </div>

                                {/* SELEZIONI SPECIFICHE */}
                                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
                                    {timeHorizon === 'ASAP' && (
                                        <div className="flex items-center gap-3 text-red-600 animate-in fade-in">
                                            <AlertTriangle size={18}/>
                                            <span className="text-xs font-bold">Priorità Alta: Da eseguire al più presto.</span>
                                        </div>
                                    )}

                                    {timeHorizon === 'WEEK' && (
                                        <div className="animate-in fade-in space-y-3">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Seleziona Settimana (Mese Corrente)</p>
                                            <div className="flex gap-2">
                                                {[0, 1, 2, 3].map((weekIdx) => (
                                                    <button 
                                                        key={weekIdx}
                                                        onClick={() => setSelectedWeekIdx(weekIdx)}
                                                        className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all ${selectedWeekIdx === weekIdx ? 'bg-amber-500 text-white border-amber-600 shadow-md' : 'bg-white border-slate-200 text-slate-500 hover:border-amber-300'}`}
                                                    >
                                                        {weekIdx + 1}ª Set.
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {timeHorizon === 'MONTH' && (
                                        <div className="animate-in fade-in space-y-3">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Seleziona Mese</p>
                                            <div className="relative">
                                                <select 
                                                    value={selectedMonthStr} 
                                                    onChange={(e) => setSelectedMonthStr(e.target.value)}
                                                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-700 outline-none focus:border-blue-400 cursor-pointer appearance-none"
                                                >
                                                    {availableMonths.map(m => (
                                                        <option key={m.val} value={m.val}>{m.label}</option>
                                                    ))}
                                                </select>
                                                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <ChevronDown size={16}/>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {timeHorizon === 'CUSTOM' && (
                                        <div className="animate-in fade-in space-y-3">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Seleziona Data Specifica</p>
                                            <input 
                                                type="date" 
                                                value={customDate} 
                                                onChange={e => setCustomDate(e.target.value)} 
                                                className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-700 outline-none focus:border-slate-400"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* BOX BUDGET */}
                            <div className={`p-6 rounded-3xl border-2 transition-colors ${isCritical ? 'bg-red-50 border-red-200' : (isOverAuthorized ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200')}`}>
                                <div className="flex justify-between items-start mb-4">
                                    <label className={`block text-xs font-black uppercase tracking-wide flex items-center gap-2 ${isCritical ? 'text-red-700' : (isOverAuthorized ? 'text-amber-700' : 'text-slate-500')}`}>
                                        <Wallet size={16}/> Stima Costi
                                    </label>
                                    {isCritical && <span className="bg-red-100 text-red-600 text-[9px] font-black px-2 py-1 rounded uppercase animate-pulse">Budget KO</span>}
                                </div>
                                
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="number" step="0.01" placeholder="0" 
                                        value={budget === 0 ? '' : budget} 
                                        onChange={e => setBudget(parseFloat(e.target.value) || 0)} 
                                        className={`w-full bg-white/50 border-b-2 rounded-none p-2 font-black text-3xl outline-none text-right transition-all ${isCritical ? 'border-red-300 text-red-900 placeholder:text-red-200' : (isOverAuthorized ? 'border-amber-300 text-amber-900 placeholder:text-amber-200' : 'border-slate-200 text-slate-800 placeholder:text-slate-200 focus:border-slate-400')}`}
                                    />
                                    <span className={`text-2xl font-black ${isCritical ? 'text-red-400' : 'text-slate-300'}`}>€</span>
                                </div>
                                
                                {isOverAuthorized && !isCritical && (
                                    <p className="text-[10px] text-amber-600 font-bold mt-2 text-right">Rientra nel Quinto d'Obbligo</p>
                                )}
                            </div>

                        </div>
                    </div>
                </div>

                {/* FOOTER ACTIONS */}
                <div className="p-6 bg-white border-t border-slate-100 flex gap-4 shrink-0">
                    <button onClick={onClose} className="px-8 py-4 bg-slate-50 text-slate-500 font-bold rounded-2xl hover:bg-slate-100 transition-colors text-xs uppercase tracking-wide border border-slate-200">
                        Annulla
                    </button>
                    <button 
                        onClick={handleSave} 
                        disabled={!title || isCritical} 
                        className={`flex-1 py-4 text-white font-black rounded-2xl shadow-xl transition-all flex items-center justify-center gap-3 uppercase tracking-widest text-sm disabled:opacity-50 hover:scale-[1.01] active:scale-95 ${isCritical ? 'bg-slate-400 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-600 shadow-amber-200'}`}
                    >
                        {isCritical ? <Ban size={20}/> : <Save size={20}/>} 
                        {isCritical ? 'Budget Superato' : 'Salva Programmazione'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default DraftCreationModal;
