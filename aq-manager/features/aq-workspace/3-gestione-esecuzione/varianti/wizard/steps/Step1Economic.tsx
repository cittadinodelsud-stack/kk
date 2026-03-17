
import React, { useEffect, useState } from 'react';
import { PeriziaVariante, AccordoQuadro } from '../../../../../../types';
import { formatCurrency } from '../../../../../../constants';
import { Lock, Calculator, AlertTriangle, BookOpen, Ban } from 'lucide-react';

// --- HELPER COMPONENTS ---

interface InputCellProps {
    val: number;
    onChange: (v: number) => void;
    locked?: boolean;
    autoFocus?: boolean;
    suffix?: string;
    step?: number;
    width?: string;
    textColor?: string;
    cleanView?: boolean;
}

const InputCell = ({ val, onChange, locked = false, autoFocus = false, suffix = '€', step = 0.01, width = 'w-28', textColor = 'text-indigo-900', cleanView = false }: InputCellProps) => {
    const [localVal, setLocalVal] = useState(val === 0 ? '' : val.toString());

    useEffect(() => {
        if (Math.abs(parseFloat(localVal || '0') - val) > 0.001) {
            setLocalVal(val === 0 ? '' : val.toString());
        }
    }, [val]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newVal = e.target.value;
        setLocalVal(newVal);
        if (newVal === '' || newVal === '-') {
            onChange(0);
            return;
        }
        const parsed = parseFloat(newVal);
        if (!isNaN(parsed)) {
            onChange(parsed);
        }
    };

    if (cleanView) {
        return <span className={`text-sm font-bold ${textColor} text-right w-full block`}>{formatCurrency(val)}</span>;
    }

    return (
        <div className={`flex items-center justify-end gap-1 ${locked ? 'opacity-60 cursor-not-allowed' : 'bg-white border-2 border-indigo-100 rounded-lg px-2 py-1 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-50 transition-all shadow-sm'}`}>
            <input 
                type="number" 
                step={step} 
                value={localVal} 
                onChange={handleChange}
                readOnly={locked}
                autoFocus={autoFocus}
                placeholder="0"
                className={`${width} text-right text-sm font-bold ${textColor} outline-none bg-transparent placeholder:text-slate-300 py-0`}
            />
            {!locked && <span className="text-[10px] text-slate-400 font-bold select-none w-3">{suffix}</span>}
            {locked && <Lock size={10} className="text-slate-400 ml-1"/>}
        </div>
    );
};

const Row = ({ label, pre, delta, post, onChangeDelta, isMain = false, isHeader = false, isIndent = false, readOnlyDelta = false, note = '', cleanView = false }: any) => {
    if (isHeader) return (
        <tr className="bg-slate-50/80 border-b border-slate-200">
            <td className="py-1.5 px-4 font-black text-slate-700 uppercase text-[10px] tracking-wider" colSpan={4}>
                {label}
            </td>
        </tr>
    );

    const deltaValue = delta || 0;
    const isPositive = deltaValue > 0.001;
    const isNegative = deltaValue < -0.001;
    
    // In cleanView/readOnly (Historico), usiamo il post passato come prop (che viene dal DB), 
    // altrimenti lo calcoliamo al volo per l'interattività dell'editor.
    const displayPost = post !== undefined ? post : (pre || 0) + deltaValue;

    // Compact Styling
    const paddingY = cleanView ? 'py-1' : 'py-1.5';
    const bgMain = cleanView ? 'bg-slate-100' : 'bg-indigo-50/40 border-t border-indigo-100';
    const bgRow = cleanView ? 'border-b border-slate-100' : 'border-b border-slate-50 hover:bg-indigo-50/10';

    return (
        <tr className={`transition-colors ${isMain ? bgMain : bgRow}`}>
            <td className={`${paddingY} px-4 align-middle ${isMain ? 'font-black text-indigo-900 uppercase text-xs pl-6' : (isIndent ? 'pl-10 text-slate-500 font-medium text-[11px]' : 'pl-6 text-slate-700 font-bold text-xs')}`}>
                <div className="flex items-center gap-2">
                    {label}
                    {note && <span className="text-[9px] text-slate-400 font-normal italic bg-slate-100 px-1.5 rounded">{note}</span>}
                </div>
            </td>
            <td className={`${paddingY} px-4 text-right align-middle text-xs ${isMain ? 'font-black' : 'font-medium'} text-slate-500`}>
                {formatCurrency(pre || 0)}
            </td>
            <td className={`${paddingY} px-4 text-right align-middle`}>
                <div className="flex items-center justify-end gap-2">
                    {!readOnlyDelta && onChangeDelta && !cleanView ? (
                        <InputCell val={deltaValue} onChange={onChangeDelta} locked={false} width="w-24" />
                    ) : (
                        cleanView ? (
                            <span className={`text-xs font-bold text-right w-full block ${isPositive ? 'text-emerald-600' : (isNegative ? 'text-red-500' : 'text-slate-400')}`}>
                                {deltaValue !== 0 ? (isPositive ? '+' : '') + formatCurrency(deltaValue) : '-'}
                            </span>
                        ) : (
                            <span className={`text-xs font-bold py-0.5 px-2 rounded min-w-[70px] text-right ${isPositive ? 'text-emerald-600 bg-emerald-50' : (isNegative ? 'text-red-500 bg-red-50' : 'text-slate-300 bg-slate-50/50')}`}>
                                {isPositive && '+'}{deltaValue !== 0 ? formatCurrency(deltaValue) : '-'}
                            </span>
                        )
                    )}
                </div>
            </td>
            <td className={`${paddingY} px-4 text-right align-middle font-bold text-xs ${isMain ? 'text-indigo-900' : 'text-slate-800'}`}>
                {formatCurrency(displayPost)}
            </td>
        </tr>
    );
};

// --- COMPONENTE PRINCIPALE ---

interface Step1Props {
    draft: PeriziaVariante;
    aq: AccordoQuadro;
    onUpdate: (updatedDraft: PeriziaVariante) => void;
    readOnly?: boolean;
    originalContractAmount?: number;
    cumulativeApprovedDeltas?: number;
}

const Step1Economic: React.FC<Step1Props> = ({ 
    draft, aq, onUpdate, readOnly = false,
    originalContractAmount = 0, cumulativeApprovedDeltas = 0
}) => {
    // 1. Pre (Vigente)
    const qePre = draft.quadroEconomicoPre;
    
    // Se readOnly (es. visualizzazione storico), usiamo il post salvato nel DB come sorgente di verità
    // per evitare ricalcoli che potrebbero differire dallo storico.
    const qePostStored = readOnly ? draft.quadroEconomicoPost : null;

    // Helper per ottenere valore Post: Se c'è lo storico (readOnly), usa quello, altrimenti calcola.
    const getPostVal = (key: keyof typeof qePre, calculatedValue: number) => {
        if (qePostStored && qePostStored[key] !== undefined) {
            return qePostStored[key] as number;
        }
        return calculatedValue;
    };

    // 2. Deltas (Input)
    const deltaLavori = draft.deltaLavori || 0;
    const deltaManodopera = draft.deltaManodopera || 0;
    const deltaSicurezza = draft.deltaSicurezza || 0;
    const deltaImprevisti = draft.deltaImprevisti || 0;
    const deltaDuvri = draft.deltaDuvri || 0;
    const deltaDiscarica = draft.deltaDiscarica || 0;
    
    // 3. Calcoli Automatici (usati solo se !readOnly)
    const calcDeltaTotaleA = deltaLavori + deltaSicurezza;
    const calcDeltaIncentivi = calcDeltaTotaleA * 0.02;
    
    // Se readOnly, usiamo il delta salvato, altrimenti quello calcolato al volo
    const deltaIncentivi = readOnly ? (draft.deltaIncentivi || 0) : calcDeltaIncentivi;

    // 4. Post Calculations (Dynamic for Editing)
    const calcPostBaseGara = (qePre.importoBaseGara || 0) + deltaLavori;
    const calcPostManodopera = (qePre.importoManodopera || 0) + deltaManodopera;
    const calcPostSicurezza = (qePre.importoSicurezza || 0) + deltaSicurezza;
    const calcPostAnac = qePre.contributoAnac || 0;
    const calcPostSoggettiRibasso = Math.max(0, calcPostBaseGara - calcPostManodopera);
    const calcPostTotaleA = calcPostBaseGara + calcPostSicurezza; 
    const calcPostDuvri = (qePre.importoDuvri || 0) + deltaDuvri;
    const calcPostDiscarica = (qePre.speseDiscarica || 0) + deltaDiscarica;
    const calcPostImprevisti = (qePre.imprevisti || 0) + deltaImprevisti;
    const calcPostIncentivi = (qePre.incentiviFunzioniTecniche || 0) + deltaIncentivi;
    const currentIvaRate = qePre.aliquotaIva || 22;
    const calcPostIva = calcPostTotaleA * (currentIvaRate / 100);
    const calcPostTotaleB = calcPostDuvri + calcPostDiscarica + calcPostImprevisti + calcPostIncentivi + calcPostIva + calcPostAnac;
    const calcPostTotaleComplessivo = calcPostTotaleA + calcPostTotaleB;

    // 5. Final Values (Switch Logic)
    const postBaseGara = getPostVal('importoBaseGara', calcPostBaseGara);
    const postManodopera = getPostVal('importoManodopera', calcPostManodopera);
    const postSicurezza = getPostVal('importoSicurezza', calcPostSicurezza);
    const postTotaleA = getPostVal('importoContrattuale', calcPostTotaleA);
    
    const postDuvri = getPostVal('importoDuvri', calcPostDuvri);
    const postDiscarica = getPostVal('speseDiscarica', calcPostDiscarica);
    const postImprevisti = getPostVal('imprevisti', calcPostImprevisti);
    const postIncentivi = getPostVal('incentiviFunzioniTecniche', calcPostIncentivi);
    const postIva = getPostVal('calcoloIva', calcPostIva);
    const postAnac = getPostVal('contributoAnac', calcPostAnac);
    const postTotaleB = getPostVal('sommeDisposizioneTotale', calcPostTotaleB);
    const postTotaleComplessivo = getPostVal('totaleComplessivo', calcPostTotaleComplessivo);

    // Delta IVA (Visual Only)
    const deltaIva = postIva - (qePre.calcoloIva || 0);

    // --- ANALISI NORMATIVA (PERCENTUALI) ---
    // Totale Varianti (Storico + Attuale)
    const currentDraftTotalDelta = deltaLavori + deltaSicurezza; // Delta netto lavori (A)
    const totalVariationAmount = cumulativeApprovedDeltas + currentDraftTotalDelta;
    
    // Percentuale rispetto all'originario
    const totalVariationPercent = originalContractAmount > 0 ? (totalVariationAmount / originalContractAmount) * 100 : 0;
    const historyPercent = originalContractAmount > 0 ? (cumulativeApprovedDeltas / originalContractAmount) * 100 : 0;
    
    // Stato Normativo
    let normativeStatus = { label: "Quinto d'Obbligo (Art. 120 c.9)", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200", icon: BookOpen };
    if (totalVariationPercent > 20 && totalVariationPercent <= 50) {
        normativeStatus = { label: "Variante in Corso d'Opera (Art. 120 c.2)", color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200", icon: AlertTriangle };
    } else if (totalVariationPercent > 50) {
        normativeStatus = { label: "NON POSSIBILE (Nuova Gara)", color: "text-red-600", bg: "bg-red-50", border: "border-red-200", icon: Ban };
    }

    // Input Percentuale Gestione
    const [percentInput, setPercentInput] = useState<string>('');
    const [isPercentFocused, setIsPercentFocused] = useState(false);

    // Sync Percent Input when Deltas change
    useEffect(() => {
        if (originalContractAmount > 0 && !isPercentFocused && !readOnly) {
            const currentTotalDelta = (draft.deltaLavori || 0) + (draft.deltaSicurezza || 0);
            const calculatedPercent = (currentTotalDelta / originalContractAmount) * 100;
            
            const currentInputVal = parseFloat(percentInput || '0');
            if (Math.abs(calculatedPercent - currentInputVal) > 0.005) {
                setPercentInput(parseFloat(calculatedPercent.toFixed(2)).toString());
            }
        }
    }, [draft.deltaLavori, draft.deltaSicurezza, originalContractAmount, isPercentFocused, readOnly]);

    // Update effect for QE Post (ONLY IF NOT READONLY)
    useEffect(() => {
        if (readOnly) return; // BLOCCA AGGIORNAMENTI SE IN SOLA LETTURA

        const newQePost = {
            ...qePre,
            importoBaseGara: postBaseGara,
            importoManodopera: postManodopera,
            importoLavoriSoggettiRibasso: calcPostSoggettiRibasso, // Use calculated here
            importoSicurezza: postSicurezza,
            importoContrattuale: postTotaleA,
            importoDuvri: postDuvri,
            speseDiscarica: postDiscarica,
            imprevisti: postImprevisti,
            incentiviFunzioniTecniche: postIncentivi,
            calcoloIva: postIva,
            contributoAnac: postAnac,
            sommeDisposizioneTotale: postTotaleB,
            totaleComplessivo: postTotaleComplessivo
        };

        const draftNeedsUpdate = 
            JSON.stringify(newQePost) !== JSON.stringify(draft.quadroEconomicoPost) ||
            Math.abs(draft.deltaIncentivi - deltaIncentivi) > 0.001;

        if (draftNeedsUpdate) {
            onUpdate({
                ...draft,
                deltaIncentivi: deltaIncentivi,
                quadroEconomicoPost: newQePost
            });
        }
    }, [
        readOnly, 
        deltaLavori, deltaManodopera, deltaSicurezza, deltaImprevisti, deltaDuvri, deltaDiscarica, deltaIncentivi,
        postBaseGara, postManodopera, postSicurezza, postTotaleA, postDuvri, postDiscarica, postImprevisti, postIncentivi, postIva, postAnac, postTotaleB, postTotaleComplessivo,
        qePre
    ]); 

    // Handler per applicazione percentuale
    const applyPercentageToDeltas = (percent: number) => {
        if (readOnly || originalContractAmount <= 0) return;
        
        // 1. Calcola l'importo totale della variazione basato sulla % dell'originario
        const targetDeltaTotal = originalContractAmount * (percent / 100);
        
        // 2. Recupera i valori PRE per stabilire le proporzioni
        const preLavori = qePre.importoBaseGara || 0;
        const preSicurezza = qePre.importoSicurezza || 0;
        const preTotaleA = preLavori + preSicurezza || 1;
        
        // 3. Distribuisci il delta proporzionalmente tra Lavori e Sicurezza
        const newDeltaLavori = targetDeltaTotal * (preLavori / preTotaleA);
        const newDeltaSicurezza = targetDeltaTotal * (preSicurezza / preTotaleA);
        
        // 4. Calcola il Delta Manodopera
        const preManodopera = qePre.importoManodopera || 0;
        const ratioMano = preLavori > 0 ? preManodopera / preLavori : 0;
        const newDeltaManodopera = newDeltaLavori * ratioMano;

        onUpdate({
            ...draft,
            deltaLavori: parseFloat(newDeltaLavori.toFixed(2)),
            deltaSicurezza: parseFloat(newDeltaSicurezza.toFixed(2)),
            deltaManodopera: parseFloat(newDeltaManodopera.toFixed(2))
        });
    };

    const handlePercentInputChange = (val: string) => {
        setPercentInput(val);
        const num = parseFloat(val);
        if (!isNaN(num)) {
            applyPercentageToDeltas(num);
        } else if (val === '') {
            applyPercentageToDeltas(0);
        }
    };

    return (
        <div className="space-y-6">
            
            {/* --- SEZIONE ANALISI NORMATIVA --- */}
            {!readOnly && (
                <div className={`rounded-2xl border-2 p-5 ${normativeStatus.bg} ${normativeStatus.border} transition-all duration-300`}>
                    <div className="flex flex-col md:flex-row gap-6 items-center">
                        
                        {/* INPUT CALCOLATORE RAPIDO */}
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3 shrink-0">
                            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Calculator size={20}/></div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Variazione Percentuale</label>
                                <div className="flex items-center gap-2">
                                    <input 
                                        type="number" 
                                        value={percentInput}
                                        onFocus={() => setIsPercentFocused(true)}
                                        onBlur={() => setIsPercentFocused(false)}
                                        onChange={(e) => handlePercentInputChange(e.target.value)}
                                        placeholder="0"
                                        className="w-16 text-xl font-black text-indigo-900 border-b-2 border-indigo-100 focus:border-indigo-500 outline-none text-center bg-transparent"
                                    />
                                    <span className="text-lg font-bold text-slate-400">%</span>
                                </div>
                            </div>
                        </div>

                        {/* PROGRESS BAR & INFO */}
                        <div className="flex-1 w-full space-y-3">
                            <div className="flex justify-between items-end">
                                <div className={`flex items-center gap-2 text-sm font-black uppercase ${normativeStatus.color}`}>
                                    <normativeStatus.icon size={18}/>
                                    {normativeStatus.label}
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] text-slate-500 font-bold uppercase mr-2">Cumulativo</span>
                                    <span className={`text-lg font-black ${normativeStatus.color}`}>{totalVariationPercent.toFixed(2)}%</span>
                                </div>
                            </div>

                            {/* BARRA VISIVA */}
                            <div className="h-4 bg-slate-200 rounded-full overflow-hidden flex relative border border-slate-300">
                                {/* Markers Soglie */}
                                <div className="absolute top-0 bottom-0 w-0.5 bg-white z-20 opacity-50" style={{ left: '40%' }} title="20% Quinto d'Obbligo"></div> {/* 20% su scala 50% = 40% width */}
                                
                                {/* Storico (Grigio) */}
                                <div 
                                    className="h-full bg-slate-500 relative z-10" 
                                    style={{ 
                                        width: `${Math.min(100, (historyPercent / 50) * 100)}%`,
                                        backgroundImage: 'linear-gradient(45deg,rgba(255,255,255,.15) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.15) 50%,rgba(255,255,255,.15) 75%,transparent 75%,transparent)',
                                        backgroundSize: '1rem 1rem'
                                    }}
                                    title={`Storico: ${historyPercent.toFixed(2)}%`}
                                ></div>
                                
                                {/* Attuale (Colorato) */}
                                <div 
                                    className={`h-full transition-all duration-500 relative z-10 ${totalVariationPercent > 50 ? 'bg-red-500' : (totalVariationPercent > 20 ? 'bg-amber-500' : 'bg-emerald-500')}`} 
                                    style={{ width: `${Math.min(100, Math.max(0, ((totalVariationPercent - historyPercent) / 50) * 100))}%` }}
                                    title={`Attuale: ${(totalVariationPercent - historyPercent).toFixed(2)}%`}
                                ></div>
                            </div>
                            
                            <div className="flex justify-between text-[9px] text-slate-400 font-bold uppercase px-1">
                                <span>0%</span>
                                <span className="translate-x-[-15%]">20% (Quinto)</span>
                                <span>50% (Max)</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest border-b border-slate-200">
                            <th className="py-3 px-4 text-left pl-6 w-1/3">Voce di Spesa</th>
                            <th className="py-3 px-4 text-right">Pre-Variante</th>
                            <th className="py-3 px-4 text-right w-32">Delta (+/-)</th>
                            <th className="py-3 px-4 text-right">Post-Variante</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                        {/* SEZIONE A */}
                        <Row label="A. LAVORI" isHeader />
                        
                        <Row 
                            label="a.1 Lavori a misura (Base Gara)" 
                            pre={qePre.importoBaseGara} 
                            delta={deltaLavori} 
                            post={postBaseGara}
                            onChangeDelta={(v: number) => onUpdate({...draft, deltaLavori: v})}
                            readOnlyDelta={readOnly}
                            cleanView={readOnly}
                        />
                        
                        <Row 
                            label="a.1.1 Manodopera (non soggetta)" 
                            pre={qePre.importoManodopera} 
                            delta={deltaManodopera} 
                            post={postManodopera}
                            onChangeDelta={(v: number) => onUpdate({...draft, deltaManodopera: v})} // Now Editable
                            readOnlyDelta={readOnly}
                            cleanView={readOnly}
                            isIndent
                        />
                        
                        <Row 
                            label="a.2 Oneri Sicurezza" 
                            pre={qePre.importoSicurezza} 
                            delta={deltaSicurezza} 
                            post={postSicurezza}
                            onChangeDelta={(v: number) => onUpdate({...draft, deltaSicurezza: v})}
                            readOnlyDelta={readOnly}
                            cleanView={readOnly}
                        />
                        
                        <Row 
                            label="TOTALE A (Contratto)" 
                            pre={qePre.importoContrattuale} 
                            delta={deltaLavori + deltaSicurezza} 
                            post={postTotaleA}
                            isMain 
                            readOnlyDelta={true}
                            cleanView={readOnly}
                        />

                        {/* SEZIONE B */}
                        <Row label="B. SOMME A DISPOSIZIONE" isHeader />
                        
                        <Row 
                            label="b.1 Oneri DUVRI" 
                            pre={qePre.importoDuvri} 
                            delta={deltaDuvri} 
                            post={postDuvri}
                            onChangeDelta={(v: number) => onUpdate({...draft, deltaDuvri: v})}
                            readOnlyDelta={readOnly}
                            cleanView={readOnly}
                        />

                        <Row 
                            label="b.2 Spese Discarica / Accessori" 
                            pre={qePre.speseDiscarica} 
                            delta={deltaDiscarica} 
                            post={postDiscarica}
                            onChangeDelta={(v: number) => onUpdate({...draft, deltaDiscarica: v})} // Now Editable
                            readOnlyDelta={readOnly}
                            cleanView={readOnly}
                        />

                        <Row 
                            label="b.3 Imprevisti" 
                            pre={qePre.imprevisti} 
                            delta={deltaImprevisti} 
                            post={postImprevisti}
                            onChangeDelta={(v: number) => onUpdate({...draft, deltaImprevisti: v})}
                            readOnlyDelta={readOnly}
                            cleanView={readOnly}
                        />
                        
                        <Row 
                            label="b.4 Incentivi Tecnici (2% su Delta A)" 
                            pre={qePre.incentiviFunzioniTecniche} 
                            delta={deltaIncentivi} 
                            post={postIncentivi}
                            onChangeDelta={() => {}} // Read Only, Calculated
                            readOnlyDelta={true}
                            cleanView={readOnly}
                            note="2% Auto"
                        />
                        
                        <Row 
                            label={`b.5 IVA (${currentIvaRate}%)`} 
                            pre={qePre.calcoloIva} 
                            delta={deltaIva} 
                            post={postIva}
                            readOnlyDelta={true}
                            cleanView={readOnly}
                        />

                        <Row 
                            label="b.6 Contributo ANAC" 
                            pre={qePre.contributoAnac} 
                            delta={0} 
                            post={postAnac}
                            onChangeDelta={() => {}}
                            readOnlyDelta={true}
                            cleanView={readOnly}
                        />
                        
                        <Row 
                            label="TOTALE B" 
                            pre={qePre.sommeDisposizioneTotale} 
                            delta={postTotaleB - (qePre.sommeDisposizioneTotale || 0)} 
                            post={postTotaleB}
                            isMain 
                            readOnlyDelta={true}
                            cleanView={readOnly}
                        />
                    </tbody>
                    <tfoot>
                        <tr className="bg-slate-900 text-white">
                            <td className="py-4 px-6 font-bold text-sm uppercase">TOTALE GENERALE</td>
                            <td className="py-4 px-4 text-right text-slate-400 font-medium text-sm">{formatCurrency(qePre.totaleComplessivo)}</td>
                            <td className="py-4 px-4 text-right text-slate-300 font-medium text-sm">
                                {(postTotaleComplessivo - (qePre.totaleComplessivo||0)) > 0 ? '+' : ''}
                                {formatCurrency(postTotaleComplessivo - (qePre.totaleComplessivo||0))}
                            </td>
                            <td className="py-4 px-4 text-right font-black text-lg">{formatCurrency(postTotaleComplessivo)}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
};

export default Step1Economic;
