
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Wand2, X, FileSearch, Check, AlertCircle, PlusCircle, Clock, Calendar, Siren, ArrowRight, Ban, MapPin, Trash2, Info, AlertTriangle } from 'lucide-react';
import { formatDate } from '../../../../../constants';

interface OfficialOdsWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onGenerate: (odsInput: any) => void;
    isGenerating: boolean;
    initialData: any;
    minDate: string;
    maxDate: string;
}

type TimingMode = 'STANDARD' | 'TIMED' | 'URGENT';

const OfficialOdsWizard: React.FC<OfficialOdsWizardProps> = ({ isOpen, onClose, onGenerate, isGenerating, initialData, minDate, maxDate }) => {
    const [odsInput, setOdsInput] = useState(initialData);
    
    // TIMING STATE
    const [timingMode, setTimingMode] = useState<TimingMode>('STANDARD');
    const [execStartDate, setExecStartDate] = useState('');
    const [durationDays, setDurationDays] = useState(15);

    // LOCATION STATE
    const [locations, setLocations] = useState<string[]>([]);
    const [currentLocation, setCurrentLocation] = useState('');

    useEffect(() => {
        if (isOpen) {
            setOdsInput(initialData);
            setExecStartDate(initialData.data); // Default start date = OdS date
            setTimingMode('STANDARD');
            setDurationDays(15);
            setLocations([]);
            setCurrentLocation('');
        }
    }, [isOpen, initialData]);

    // Sync execution start date if it wasn't manually changed and OdS date changes
    useEffect(() => {
        if (timingMode === 'STANDARD') {
            setExecStartDate(odsInput.data);
        }
    }, [odsInput.data, timingMode]);

    const updateInput = (field: string, value: any) => {
        // CONFLITTO PREVENTIVO: Se attivo preventivo, resetto ad horas
        if (field === 'isPreventivo' && value === true && timingMode === 'URGENT') {
            setTimingMode('STANDARD');
        }
        setOdsInput((prev: any) => ({ ...prev, [field]: value }));
    };

    const handleTimingModeChange = (mode: TimingMode) => {
        if (mode === 'URGENT' && odsInput.isPreventivo) {
            alert("Non è possibile selezionare 'Ad Horas' per una Richiesta di Preventivo.\n\nLe procedure d'urgenza prevedono l'esecuzione immediata, incompatibile con la fase di preventivazione.");
            return;
        }
        setTimingMode(mode);
    };

    const addPremessa = () => { if (odsInput.currentPremessa.trim()) { setOdsInput((prev: any) => ({ ...prev, premesse: [...prev.premesse, prev.currentPremessa], currentPremessa: '' })); } };
    const addDisposizione = () => { if (odsInput.currentDisposizione.trim()) { setOdsInput((prev: any) => ({ ...prev, disposizioni: [...prev.disposizioni, prev.currentDisposizione], currentDisposizione: '' })); } };
    const removePremessa = (index: number) => { setOdsInput((prev: any) => ({ ...prev, premesse: prev.premesse.filter((_: any, i: number) => i !== index) })); };
    const removeDisposizione = (index: number) => { setOdsInput((prev: any) => ({ ...prev, disposizioni: prev.disposizioni.filter((_: any, i: number) => i !== index) })); };

    // LOCATION HANDLERS
    const addLocation = () => { if (currentLocation.trim()) { setLocations([...locations, currentLocation.trim()]); setCurrentLocation(''); } };
    const removeLocation = (index: number) => { setLocations(locations.filter((_, i) => i !== index)); };

    const isDateAfterMax = odsInput.data > maxDate;
    const isDateBeforeMin = odsInput.data < minDate;
    
    // VALIDAZIONE DISPOSIZIONI: Deve essercene almeno una salvata o una in input corrente
    const hasDisposizioni = odsInput.disposizioni.length > 0 || odsInput.currentDisposizione.trim().length > 0;
    
    // VALIDAZIONE TEMPORALE DEFINITA
    let isExecStartBeforeOds = false;
    let isExecEndAfterMax = false;
    let executionEndDateStr = '';

    if (timingMode === 'TIMED') {
        const endDate = new Date(execStartDate);
        endDate.setDate(endDate.getDate() + durationDays);
        executionEndDateStr = !isNaN(endDate.getTime()) ? endDate.toISOString().split('T')[0] : '';

        isExecStartBeforeOds = execStartDate < odsInput.data;
        isExecEndAfterMax = executionEndDateStr > maxDate;
    }

    // FORM VALIDATION
    const isFormValid = odsInput.data && !isDateAfterMax && !isDateBeforeMin && hasDisposizioni && !isExecStartBeforeOds && !isExecEndAfterMax;

    // Calcolo Data Fine per visualizzazione
    const getEndDate = () => {
        if (!execStartDate) return '-';
        const d = new Date(execStartDate);
        d.setDate(d.getDate() + durationDays);
        return formatDate(d.toISOString());
    };

    const handleGenerateClick = () => {
        const finalInput = { ...odsInput };
        
        // Se c'è testo nel campo input disposizioni non aggiunto, lo aggiungiamo ora
        if (finalInput.currentDisposizione.trim()) {
            finalInput.disposizioni.push(finalInput.currentDisposizione.trim());
            finalInput.currentDisposizione = '';
        }

        // Se c'è testo nel campo input luoghi non aggiunto, lo aggiungiamo ora
        if (currentLocation.trim()) {
            locations.push(currentLocation.trim());
        }

        // Aggiungo le locations ai dati finali
        finalInput.locations = locations;

        // Inject Timing Instructions into Dispositions
        if (timingMode === 'URGENT') {
            const urgentText = "ORDINE ESECUTIVO URGENTE: Si ordina l'immediata esecuzione delle lavorazioni descritte con modalità 'AD HORAS', stante il carattere di somma urgenza/indifferibilità.";
            finalInput.disposizioni = [...finalInput.disposizioni, urgentText];
        } else if (timingMode === 'TIMED') {
            const timedText = `TEMPISTICHE: L'esecuzione delle lavorazioni dovrà avere inizio in data ${formatDate(execStartDate)} e concludersi entro n. ${durationDays} (diconsi ${durationDays}) giorni naturali e consecutivi.`;
            finalInput.disposizioni = [...finalInput.disposizioni, timedText];
        }

        try {
            onGenerate(finalInput);
        } catch(e: any) {
            alert(e.message || "Errore AI");
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95">
                <div className="bg-slate-900 p-6 flex justify-between items-center text-white shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-white/10 rounded-xl"><Wand2 className="text-purple-400" size={24}/></div>
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight">
                                Nuovo Ordine di Servizio n. {odsInput.numero} del {formatDate(odsInput.data)}
                            </h3>
                            <p className="text-xs text-purple-200 font-medium">Art. 121 D.Lgs 36/2023</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="hover:bg-white/10 rounded-full p-2 transition-colors"><X size={24}/></button>
                </div>
                
                <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar flex-1 bg-slate-50">
                    {/* FLAG PREVENTIVO */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between cursor-pointer hover:border-purple-300 transition-colors" onClick={() => updateInput('isPreventivo', !odsInput.isPreventivo)}>
                        <div className="flex items-center gap-4">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${odsInput.isPreventivo ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400'}`}>
                                <FileSearch size={20}/>
                            </div>
                            <div>
                                <h4 className="font-bold text-slate-800 text-sm">Richiesta Preventivo</h4>
                                <p className="text-xs text-slate-500">Se attivo, il documento sarà una richiesta di offerta.</p>
                            </div>
                        </div>
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${odsInput.isPreventivo ? 'bg-purple-600 border-purple-600' : 'border-slate-300'}`}>
                            {odsInput.isPreventivo && <Check size={14} className="text-white" strokeWidth={3}/>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div><label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Numero</label><input type="number" value={odsInput.numero} readOnly className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 font-black text-slate-500 cursor-not-allowed"/></div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Data OdS (Max: {formatDate(maxDate)})</label>
                            <input type="date" value={odsInput.data} min={minDate} max={maxDate} onChange={e => updateInput('data', e.target.value)} className={`w-full bg-white border-2 rounded-xl p-3 font-bold text-slate-800 outline-none focus:ring-4 focus:ring-purple-100 ${(isDateAfterMax || isDateBeforeMin) ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-200 focus:border-purple-300'}`}/>
                            {isDateAfterMax && (
                                <p className="text-[10px] text-red-500 font-bold mt-1">
                                    Data successiva alla scadenza contrattuale ({formatDate(maxDate)})
                                </p>
                            )}
                        </div>
                    </div>

                    {/* SEZIONE TEMPISTICHE */}
                    <div>
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <Clock size={14} className="text-blue-500"/> Tempistiche di Esecuzione
                        </h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                            <button 
                                onClick={() => handleTimingModeChange('STANDARD')}
                                className={`p-4 rounded-xl border-2 flex flex-col gap-2 transition-all text-left ${timingMode === 'STANDARD' ? 'bg-white border-blue-500 ring-4 ring-blue-50 shadow-md' : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-blue-200'}`}
                            >
                                <div className={`p-2 rounded-lg w-fit ${timingMode === 'STANDARD' ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-400'}`}><Calendar size={18}/></div>
                                <div><p className="text-xs font-black uppercase">Ordinaria</p><p className="text-[10px] opacity-70">Nessun vincolo specifico</p></div>
                            </button>

                            <button 
                                onClick={() => handleTimingModeChange('TIMED')}
                                className={`p-4 rounded-xl border-2 flex flex-col gap-2 transition-all text-left ${timingMode === 'TIMED' ? 'bg-white border-indigo-500 ring-4 ring-indigo-50 shadow-md' : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-indigo-200'}`}
                            >
                                <div className={`p-2 rounded-lg w-fit ${timingMode === 'TIMED' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200 text-slate-400'}`}><Clock size={18}/></div>
                                <div><p className="text-xs font-black uppercase">Definita</p><p className="text-[10px] opacity-70">Data inizio e durata</p></div>
                            </button>

                            <button 
                                onClick={() => handleTimingModeChange('URGENT')}
                                disabled={odsInput.isPreventivo}
                                className={`p-4 rounded-xl border-2 flex flex-col gap-2 transition-all text-left ${timingMode === 'URGENT' ? 'bg-white border-red-500 ring-4 ring-red-50 shadow-md' : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-red-200'} ${odsInput.isPreventivo ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                <div className={`p-2 rounded-lg w-fit ${timingMode === 'URGENT' ? 'bg-red-100 text-red-600' : 'bg-slate-200 text-slate-400'}`}><Siren size={18}/></div>
                                <div><p className="text-xs font-black uppercase">Ad Horas</p><p className="text-[10px] opacity-70">Intervento urgente</p></div>
                            </button>
                        </div>

                        {/* DETAIL PANELS */}
                        {timingMode === 'TIMED' && (
                            <div className={`bg-indigo-50/50 border rounded-2xl p-5 animate-in fade-in slide-in-from-top-2 ${isExecStartBeforeOds || isExecEndAfterMax ? 'border-red-200 ring-4 ring-red-50' : 'border-indigo-100'}`}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
                                    <div>
                                        <label className={`block text-[10px] font-bold uppercase mb-1 ${isExecStartBeforeOds ? 'text-red-500' : 'text-indigo-400'}`}>Data Inizio Esecuzione</label>
                                        <input type="date" value={execStartDate} onChange={e => setExecStartDate(e.target.value)} className={`w-full bg-white border-2 rounded-xl p-3 font-bold outline-none ${isExecStartBeforeOds ? 'border-red-300 text-red-700' : 'border-indigo-100 text-slate-800 focus:border-indigo-400'}`}/>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-indigo-400 uppercase mb-1">Durata (Giorni)</label>
                                        <div className="flex items-center gap-2">
                                            <input type="number" min="1" value={durationDays} onChange={e => setDurationDays(parseInt(e.target.value) || 1)} className="w-24 bg-white border-2 border-indigo-100 rounded-xl p-3 font-black text-center text-slate-800 outline-none focus:border-indigo-400"/>
                                            <input type="range" min="1" max="60" value={durationDays} onChange={e => setDurationDays(parseInt(e.target.value))} className="flex-1 accent-indigo-600 h-2 bg-indigo-200 rounded-lg"/>
                                        </div>
                                    </div>
                                </div>
                                
                                {(isExecStartBeforeOds || isExecEndAfterMax) && (
                                    <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl space-y-2 animate-in fade-in">
                                        {isExecStartBeforeOds && (
                                            <p className="text-[10px] text-red-600 font-bold flex items-center gap-2">
                                                <AlertTriangle size={12}/> La data inizio esecuzione non può essere antecedente alla data dell'OdS ({formatDate(odsInput.data)}).
                                            </p>
                                        )}
                                        {isExecEndAfterMax && (
                                            <p className="text-[10px] text-red-600 font-bold flex items-center gap-2">
                                                <AlertTriangle size={12}/> La fine prevista ({formatDate(executionEndDateStr)}) supera la scadenza contrattuale ({formatDate(maxDate)}).
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="mt-4 pt-4 border-t border-indigo-100 flex items-center gap-2 text-indigo-800">
                                    <ArrowRight size={16}/>
                                    <span className="text-xs font-medium">Scadenza prevista: <strong>{getEndDate()}</strong></span>
                                </div>
                            </div>
                        )}

                        {timingMode === 'URGENT' && (
                            <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                                <AlertCircle size={20} className="text-red-500 shrink-0 mt-0.5"/>
                                <div>
                                    <p className="text-xs font-black text-red-800 uppercase mb-1">Procedura d'Urgenza</p>
                                    <p className="text-xs text-red-700 leading-relaxed">
                                        L'Ordine di Servizio includerà la dicitura per l'esecuzione <strong>immediata (ad horas)</strong>. 
                                        L'Impresa dovrà mobilitarsi istantaneamente alla ricezione del documento.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* SEZIONI LUOGHI DI INTERVENTO (NEW) */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2"><MapPin size={14} className="text-emerald-500"/> Luoghi di Intervento</h4>
                        <div className="space-y-3 mb-4">
                            {locations.map((loc: string, idx: number) => (
                                <div key={idx} className="flex gap-2 items-start bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <MapPin size={14} className="mt-0.5 text-slate-400"/>
                                    <p className="text-sm text-slate-700 flex-1 font-medium">{loc}</p>
                                    <button onClick={() => removeLocation(idx)} className="text-red-300 hover:text-red-500"><X size={14}/></button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input type="text" placeholder="Specifica il luogo esatto (es. Piano 2, Aula Magna, Via Roma 42...)" value={currentLocation} onChange={e => setCurrentLocation(e.target.value)} onKeyDown={e => e.key === 'Enter' && addLocation()} className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-200 outline-none"/>
                            <button onClick={addLocation} className="bg-emerald-100 text-emerald-700 p-3 rounded-xl hover:bg-emerald-200 transition-colors"><PlusCircle size={20}/></button>
                        </div>
                    </div>

                    {/* SEZIONI PREMESSE & DISPOSIZIONI */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2"><AlertCircle size={14} className="text-amber-500"/> Premesse (Fatti accertati)</h4>
                        <div className="space-y-3 mb-4">
                            {odsInput.premesse.map((p: string, idx: number) => (
                                <div key={idx} className="flex gap-2 items-start bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-black text-slate-400 mt-1">{idx + 1}.</span>
                                    <p className="text-sm text-slate-700 flex-1">{p}</p>
                                    <button onClick={() => removePremessa(idx)} className="text-red-300 hover:text-red-500"><X size={14}/></button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input type="text" placeholder="Es. Considerato il ritardo accumulato..." value={odsInput.currentPremessa} onChange={e => updateInput('currentPremessa', e.target.value)} onKeyDown={e => e.key === 'Enter' && addPremessa()} className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-amber-200 outline-none"/>
                            <button onClick={addPremessa} className="bg-amber-100 text-amber-700 p-3 rounded-xl hover:bg-amber-200 transition-colors"><PlusCircle size={20}/></button>
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border border-purple-200 shadow-sm ring-4 ring-purple-50/50">
                        <div className="flex items-center justify-between mb-4">
                            <h4 className="text-xs font-black text-purple-800 uppercase tracking-widest flex items-center gap-2"><Check size={14} strokeWidth={3}/> Ordina (Disposizioni)</h4>
                            {!hasDisposizioni && <span className="text-[9px] text-red-500 font-bold uppercase animate-pulse flex items-center gap-1"><Ban size={10}/> Obbligatorio</span>}
                        </div>
                        
                        <div className="space-y-3 mb-4">
                            {odsInput.disposizioni.map((d: string, idx: number) => (
                                <div key={idx} className="flex gap-2 items-start bg-purple-50 p-3 rounded-xl border border-purple-100">
                                    <span className="text-[10px] font-black text-purple-400 mt-1">{idx + 1}.</span>
                                    <p className="text-sm text-purple-900 font-bold flex-1">{d}</p>
                                    <button onClick={() => removeDisposizione(idx)} className="text-red-300 hover:text-red-500"><X size={14}/></button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input type="text" placeholder="Es. Di procedere entro 5gg alla rimozione..." value={odsInput.currentDisposizione} onChange={e => updateInput('currentDisposizione', e.target.value)} onKeyDown={e => e.key === 'Enter' && addDisposizione()} className="flex-1 bg-white border border-purple-200 rounded-xl p-3 text-sm font-bold focus:ring-2 focus:ring-purple-500 outline-none"/>
                            <button onClick={addDisposizione} className="bg-purple-600 text-white p-3 rounded-xl hover:bg-purple-700 shadow-lg transition-colors"><PlusCircle size={20}/></button>
                        </div>
                    </div>
                </div>

                {/* INFO FOOTER CONTABILITA */}
                <div className="bg-blue-50 border-t border-blue-100 p-4 text-center">
                    <p className="text-xs text-blue-800 font-medium flex items-center justify-center gap-2">
                        <Info size={16}/> 
                        Nota: In questa fase definisci solo le disposizioni tecniche.
                        <span className="font-bold">La valorizzazione economica (prezzi) potrà essere inserita nella sezione "Contabilità" dopo l'emissione.</span>
                    </p>
                </div>

                <div className="p-6 bg-white border-t border-slate-200 flex gap-3 shrink-0">
                    <button onClick={onClose} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-500 hover:bg-slate-200 transition-colors text-xs uppercase tracking-wide">Annulla</button>
                    <button 
                        onClick={handleGenerateClick} 
                        disabled={isGenerating || !isFormValid} 
                        className="flex-[2] py-4 bg-slate-900 text-white font-black rounded-2xl shadow-xl hover:bg-black transition-all flex items-center justify-center gap-2 uppercase tracking-widest text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                        title={!hasDisposizioni ? "Inserisci almeno una disposizione" : ""}
                    >
                        {isGenerating ? <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"/> : <Wand2 size={16}/>} Genera Ordine di Servizio n. {odsInput.numero}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default OfficialOdsWizard;
