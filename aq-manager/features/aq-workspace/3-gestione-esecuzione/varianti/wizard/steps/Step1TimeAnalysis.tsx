
import React, { useMemo } from 'react';
import { PeriziaVariante, AccordoQuadro, StatoOdS, TipoVerbale, StatoVariante } from '../../../../../../types';
import { formatDate } from '../../../../../../constants';
import { Scale, ArrowRight, Info, BookOpen, CalendarClock, Infinity as InfinityIcon, Clock, History, Plus } from 'lucide-react';

interface Step1TimeProps {
    draft: PeriziaVariante;
    aq: AccordoQuadro;
    onUpdate: (updatedDraft: PeriziaVariante) => void;
    readOnly?: boolean;
}

const Step1TimeAnalysis: React.FC<Step1TimeProps> = ({ draft, aq, onUpdate, readOnly = false }) => {
    
    // --- LOGICA DI CALCOLO TEMPORALE AVANZATA ---
    
    // 1. Durata Contrattuale Originaria (Base di calcolo per la percentuale)
    const originalDurationDays = (aq.durataGiorni || 0) + ((aq.durataMesi || 0) * 30);
    
    // 2. Analisi Storico Eventi (Per CASO 2)
    const historyFactors = useMemo(() => {
        const factors: { label: string, days: number, date: string, type: 'SUSPENSION' | 'EXTENSION' | 'VARIANT' }[] = [];
        
        // A. Varianti Precedenti Approvate
        aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA && v.id !== draft.id).forEach(v => {
            if (v.impattoTempi > 0) {
                factors.push({
                    label: `Variante n. ${v.numero}`,
                    days: v.impattoTempi,
                    date: v.dataApprovazione,
                    type: 'VARIANT'
                });
            }
        });

        // B. Proroghe (Verbali)
        aq.eventi?.filter(e => e.tipo === TipoVerbale.PROROGA && e.statoDocumento === 'Emesso').forEach(e => {
            if (e.giorniProroga && e.giorniProroga > 0) {
                factors.push({
                    label: `Verbale di Proroga`,
                    days: e.giorniProroga,
                    date: e.data,
                    type: 'EXTENSION'
                });
            }
        });

        // C. Sospensioni (Calcolo delta Sospensione -> Ripresa)
        if (aq.giorniSospensioneTotali > 0) {
            factors.push({
                label: 'Sospensioni Lavori',
                days: aq.giorniSospensioneTotali,
                date: aq.dataUltimaSospensione || '-',
                type: 'SUSPENSION'
            });
        }

        return factors;
    }, [aq, draft.id]);

    const totalHistoryDays = historyFactors.reduce((acc, f) => acc + f.days, 0);
    const hasHistory = totalHistoryDays > 0; // Determina se siamo nel CASO 2

    // 3. Calcolo Incremento Attuale
    const handlePercentageClick = (percent: number) => {
        if (readOnly) return;
        // La percentuale si applica SEMPRE sulla durata contrattuale originaria
        const daysToAdd = Math.round(originalDurationDays * (percent / 100));
        onUpdate({ ...draft, impattoTempi: daysToAdd });
    };

    // 4. Proiezione Date
    const currentExpiryDateStr = aq.dataScadenzaRicalcolata || aq.dataScadenzaTeorica;
    
    let projectedDateStr = '-';
    if (currentExpiryDateStr && draft.impattoTempi > 0) {
        const d = new Date(currentExpiryDateStr);
        d.setDate(d.getDate() + draft.impattoTempi);
        projectedDateStr = formatDate(d.toISOString());
    }

    const percentages = [10, 20, 30, 40, 50];

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 max-w-4xl mx-auto">
            
            {/* INTESTAZIONE */}
            <div className="text-center mb-8">
                <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Analisi Temporale</h3>
                <p className="text-slate-500 font-medium">Definisci l'estensione temporale in base alla durata originaria e agli eventi intercorsi.</p>
            </div>

            {/* CASO 3: PROROGA TECNICA */}
            {draft.scenario === 'PLAFOND_PONTE' ? (
                <div className="bg-purple-50 border-2 border-purple-200 rounded-[2.5rem] p-8 relative overflow-hidden animate-in fade-in zoom-in-95 shadow-lg">
                    <div className="absolute top-0 right-0 p-8 opacity-5 text-purple-600"><InfinityIcon size={180}/></div>
                    <div className="relative z-10 flex flex-col items-center text-center">
                        <div className="p-4 bg-purple-100 rounded-2xl text-purple-700 mb-4"><BookOpen size={32}/></div>
                        <h4 className="text-2xl font-black uppercase tracking-wide text-purple-900 mb-2">Proroga Tecnica (Art. 120)</h4>
                        
                        <p className="text-sm text-purple-800/80 leading-relaxed font-medium mb-6 max-w-lg">
                            La data di scadenza è limitata al tempo strettamente necessario alla conclusione delle procedure per il nuovo affidamento.
                        </p>
                        
                        <div className="bg-white/80 p-6 rounded-2xl border border-purple-100 flex items-start gap-4 text-left max-w-xl shadow-sm">
                            <Info size={24} className="text-purple-600 shrink-0 mt-0.5"/>
                            <div>
                                <p className="text-sm text-purple-900 font-bold">
                                    L'accordo quadro rimarrà attivo presso <strong>{aq.luogoEsecuzione || "la sede contrattuale"}</strong> fino alla stipula del nuovo contratto.
                                </p>
                                <span className="text-[10px] uppercase font-black text-purple-400 mt-2 block tracking-widest">Timeline Indeterminata</span>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                /* CASO 1 & 2: CALCOLO TEMPORALE */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    
                    {/* COLONNA SX: CONTROLLI */}
                    <div className="space-y-6">
                        <div className="bg-white border-2 border-slate-100 rounded-3xl p-6 shadow-sm">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-4 flex items-center gap-2">
                                <Scale size={14}/> Estensione su Durata Originaria ({originalDurationDays} gg)
                            </label>
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                {percentages.map(pct => {
                                    const expectedDays = Math.round(originalDurationDays * (pct / 100));
                                    const isActive = Math.abs(draft.impattoTempi - expectedDays) < 2 && draft.impattoTempi > 0;
                                    return (
                                        <button
                                            key={pct}
                                            onClick={() => handlePercentageClick(pct)}
                                            disabled={readOnly}
                                            className={`flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all ${isActive ? 'bg-indigo-600 text-white border-indigo-600 shadow-md transform scale-105' : 'bg-slate-50 text-slate-500 border-slate-100 hover:border-indigo-200 hover:text-indigo-600'}`}
                                        >
                                            <span className="text-sm font-black">{pct}%</span>
                                            <span className={`text-xs font-medium ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}>+{expectedDays}gg</span>
                                        </button>
                                    );
                                })}
                            </div>
                            
                            <div className="pt-4 border-t border-slate-100">
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Input Manuale Giorni</label>
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="number" 
                                        value={draft.impattoTempi === 0 ? '' : draft.impattoTempi}
                                        onChange={(e) => onUpdate({...draft, impattoTempi: parseInt(e.target.value) || 0})}
                                        className="flex-1 bg-slate-50 border-2 border-slate-200 rounded-xl p-3 font-bold text-slate-800 outline-none focus:border-indigo-400"
                                        placeholder="0"
                                        readOnly={readOnly}
                                    />
                                    <span className="text-xs font-bold text-slate-400 uppercase">Giorni</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* COLONNA DX: SCONTRINO ANALISI */}
                    <div className="bg-slate-50 rounded-3xl border border-slate-200 overflow-hidden shadow-inner flex flex-col">
                        <div className="p-4 bg-slate-100 border-b border-slate-200 flex items-center gap-2">
                            <Clock size={16} className="text-slate-500"/>
                            <span className="text-xs font-black uppercase text-slate-600 tracking-wider">Analisi Scadenza</span>
                        </div>
                        
                        <div className="p-6 space-y-4 flex-1">
                            {/* Riga Base */}
                            <div className="flex justify-between text-sm items-center border-b border-slate-200 pb-3 border-dashed">
                                <span className="text-slate-500 font-medium">Inizio Lavori (Consegna)</span>
                                <span className="font-mono font-bold text-slate-700">{formatDate(aq.dataConsegna)}</span>
                            </div>
                            
                            <div className="flex justify-between text-sm items-center">
                                <span className="text-slate-500 font-medium">Durata Contrattuale</span>
                                <span className="font-mono font-bold text-slate-700">{originalDurationDays} gg</span>
                            </div>

                            {/* CASO 2: STORICO EVENTI */}
                            {hasHistory && (
                                <div className="py-3 px-4 bg-amber-50 rounded-xl border border-amber-100 space-y-2">
                                    <div className="flex items-center gap-2 text-[10px] font-bold text-amber-700 uppercase mb-1">
                                        <History size={12}/> Eventi Intercorsi
                                    </div>
                                    {historyFactors.map((factor, idx) => (
                                        <div key={idx} className="flex justify-between text-xs border-l-2 border-amber-300 pl-3">
                                            <span className="text-slate-600">{factor.label} <span className="text-[9px] opacity-60">({formatDate(factor.date)})</span></span>
                                            <span className="font-mono font-bold text-amber-700">+{factor.days} gg</span>
                                        </div>
                                    ))}
                                    <div className="flex justify-between text-xs font-black pt-2 border-t border-amber-200 text-amber-800">
                                        <span>Totale Storico</span>
                                        <span>+{totalHistoryDays} gg</span>
                                    </div>
                                </div>
                            )}

                            {/* Scadenza Attuale (Prima della variante) */}
                            <div className="flex justify-between text-sm items-center pt-2">
                                <span className="text-slate-500 font-bold">Scadenza Attuale</span>
                                <span className="font-mono font-bold text-slate-800 bg-white px-3 py-1 rounded border border-slate-200 shadow-sm">
                                    {formatDate(currentExpiryDateStr)}
                                </span>
                            </div>

                            {/* PROIEZIONE NUOVA VARIANTE - SOLO SE C'È IMPATTO TEMPI */}
                            {draft.impattoTempi > 0 && (
                                <>
                                    <div className="flex items-center justify-center py-2">
                                        <ArrowRight size={16} className="text-slate-300 rotate-90"/>
                                    </div>

                                    <div className="flex justify-between items-center p-4 rounded-2xl border-2 bg-indigo-50 border-indigo-100 animate-in fade-in">
                                        <div className="flex items-center gap-2">
                                            <Plus size={16} className="text-indigo-600"/>
                                            <span className="text-xs font-bold uppercase text-indigo-900">Proroga Variante</span>
                                        </div>
                                        <span className="font-mono font-black text-lg text-indigo-600">
                                            +{draft.impattoTempi} gg
                                        </span>
                                    </div>

                                    {/* RISULTATO FINALE */}
                                    <div className="flex justify-between items-center pt-4 border-t-2 border-slate-200 animate-in fade-in">
                                        <div className="flex items-center gap-2">
                                            <CalendarClock size={20} className="text-emerald-600"/>
                                            <span className="text-sm font-black uppercase text-emerald-800">Nuova Scadenza</span>
                                        </div>
                                        <span className="font-mono font-black text-xl text-emerald-600">{projectedDateStr}</span>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Step1TimeAnalysis;
