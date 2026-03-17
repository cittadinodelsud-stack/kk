
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Wallet, Calculator, Trophy, Save, Calendar, Lock, AlertTriangle, Scale, CheckCircle2, ArrowRight } from 'lucide-react';
import { AccordoQuadro, StatoOdS, SAL } from '../../../../../types';
import { formatCurrency, formatDate } from '../../../../../constants';

interface SalWizardModalProps {
    isOpen: boolean;
    onClose: () => void;
    aq: AccordoQuadro;
    onConfirm: (newSal: any, odsIds: string[]) => void;
}

const SalWizardModal: React.FC<SalWizardModalProps> = ({ isOpen, onClose, aq, onConfirm }) => {
    const [selectedOdsIds, setSelectedOdsIds] = useState<string[]>([]);
    const [isFinalState, setIsFinalState] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false); // NUOVO STATO CONFERMA
    
    // STATE DATA SAL
    const [salDate, setSalDate] = useState(new Date().toISOString().split('T')[0]);

    // RECUPERO SOGLIA MINIMA
    const importoMinimoSal = aq.datiAmministrativi?.importoMinimoSal || 0;

    // CALCOLO VINCOLI DATA
    const { minDate, maxDate, minLabel } = useMemo(() => {
        // 1. Min Date: Ultimo SAL o Consegna
        let min = aq.dataConsegna || '';
        let label = 'Consegna Lavori';

        if (aq.sals && aq.sals.length > 0) {
            // Trova l'ultimo SAL per data
            const lastSal = [...aq.sals].sort((a, b) => new Date(b.dataRiferimento).getTime() - new Date(a.dataRiferimento).getTime())[0];
            if (lastSal) {
                min = lastSal.dataRiferimento;
                label = `SAL n. ${lastSal.numero}`;
            }
        }

        // 2. Max Date: Oggi (non futuro) o Fine Lavori se antecedente
        const today = new Date().toISOString().split('T')[0];
        let max = today;
        
        const contractEnd = aq.dataUltimazioneLavori || aq.dataScadenzaRicalcolata || aq.dataScadenzaTeorica;
        if (contractEnd && contractEnd < today) {
            max = contractEnd;
        }

        return { minDate: min, maxDate: max, minLabel: label };
    }, [aq]);

    // Filtra OdS candidati (Emessi, non ancora in SAL, e DATA <= DATA SAL)
    const availableOds = useMemo(() => {
        return aq.ods.filter(o => 
            o.stato === StatoOdS.EMESSO && 
            !o.salRiferimento &&
            o.dataEmissione <= salDate // FILTRO TEMPORALE
        );
    }, [aq.ods, salDate]);

    // Reset e Inizializzazione
    useEffect(() => {
        if (isOpen) {
            // Imposta data default (Oggi o Max Date se oggi è oltre il termine)
            const today = new Date().toISOString().split('T')[0];
            let initialDate = today;
            
            // Rispetta i vincoli al reset
            if (minDate && initialDate < minDate) initialDate = minDate;
            if (maxDate && initialDate > maxDate) initialDate = maxDate;

            setSalDate(initialDate);
            setIsFinalState(false);
            setShowConfirmation(false);
        }
    }, [isOpen, minDate, maxDate]);

    // Effetto per gestire la selezione quando cambia la data (e quindi la lista availableOds)
    useEffect(() => {
        if (isOpen) {
            // Mantiene selezionati solo quelli ancora disponibili
            // Se appena aperto (o reset), seleziona tutti i disponibili
            setSelectedOdsIds(prev => {
                const currentAvailableIds = availableOds.map(o => o.id);
                if (prev.length === 0) return currentAvailableIds;
                return prev.filter(id => currentAvailableIds.includes(id));
            });
        }
    }, [availableOds, isOpen]);

    const handleToggleOds = (id: string) => {
        setSelectedOdsIds(prev => 
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
    };

    // --- CALCOLI CONTABILI ---
    
    // 1. Totale Lavori Selezionati (Delta SAL)
    const selectedOdsObjects = availableOds.filter(o => selectedOdsIds.includes(o.id));
    const currentSelectedTotal = selectedOdsObjects.reduce((acc, o) => acc + o.importoNetto, 0);
    const currentSelectedLordo = selectedOdsObjects.reduce((acc, o) => acc + o.importoLordo, 0);

    // 2. Storico
    const totalSpentBefore = aq.sals.reduce((acc, s) => acc + s.importoNetto, 0);
    const totalNettoProgressivo = totalSpentBefore + currentSelectedTotal;

    // 3. Ritenute (0.5%) - CORREZIONE: Su Stato Finale la ritenuta è 0
    const ritenutaGaranzia = isFinalState ? 0 : currentSelectedTotal * 0.005;
    
    const accumulatedRetentions = aq.sals.reduce((acc, s) => acc + (s.ritenutaGaranzia || 0), 0);
    
    // Restituzione Ritenute (Solo su Stato Finale) - Restituisce tutto il cumulato precedente
    const restituzioneRitenute = isFinalState ? accumulatedRetentions : 0; 

    // 4. Recupero Anticipazione (LOGICA PROPORZIONALE CORRETTA)
    const datiAmm = aq.datiAmministrativi;
    const importoAnticipazione = datiAmm?.importoAnticipazione || 0;
    const importoContrattuale = aq.quadroEconomico.importoContrattuale || 1; // Evita divisione per zero
    const alreadyRecovered = datiAmm?.recuperoTotale || 0;
    
    const recoveryRatio = importoAnticipazione / importoContrattuale;
    
    let calculatedRecovery = 0;
    
    if (importoAnticipazione > 0) {
        const remainingToRecover = Math.max(0, importoAnticipazione - alreadyRecovered);

        if (remainingToRecover > 0) {
            if (isFinalState) {
                calculatedRecovery = remainingToRecover;
            } else {
                const proportionalRecovery = currentSelectedTotal * recoveryRatio;
                calculatedRecovery = Math.min(proportionalRecovery, remainingToRecover);
            }
        }
    }

    // 5. Totale Certificato (Netto a Pagare)
    const importoCertificato = currentSelectedTotal - ritenutaGaranzia - calculatedRecovery + (isFinalState ? restituzioneRitenute : 0);

    // --- NEXT SAL NUMBER ---
    const nextSalNumber = aq.sals.length + 1;

    // Label dinamica per il box totale
    const certLabel = isFinalState 
        ? "TOTALE CERTIFICATO DI PAGAMENTO FINALE" 
        : `TOTALE CERTIFICATO DI PAGAMENTO N. ${nextSalNumber}`;

    // --- VALIDAZIONE SOGLIA ---
    const isBelowThreshold = !isFinalState && currentSelectedTotal < importoMinimoSal;
    const missingForThreshold = Math.max(0, importoMinimoSal - currentSelectedTotal);

    const handlePreSubmit = () => {
        if (selectedOdsIds.length === 0 && !isFinalState) return;
        if (isBelowThreshold) return; 
        
        // APRI ALERT CONFERMA
        setShowConfirmation(true);
    };

    const handleFinalConfirm = () => {
        const newSAL: SAL = {
            id: `SAL-${Date.now()}`,
            numero: nextSalNumber,
            dataRiferimento: salDate, 
            importoLordo: currentSelectedLordo,
            importoNetto: currentSelectedTotal,
            avanzamentoPerc: aq.quadroEconomico.importoContrattuale > 0 ? (totalNettoProgressivo / aq.quadroEconomico.importoContrattuale) * 100 : 0,
            ritenutaGaranzia,
            recuperoAnticipazione: calculatedRecovery,
            importoCertificato,
            isContoFinale: isFinalState,
            odsInclusi: selectedOdsIds,
            oneriAccessori: []
        };

        onConfirm(newSAL, selectedOdsIds);
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[200] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative">
                
                {/* ALERT OVERLAY DI CONFERMA */}
                {showConfirmation && (
                    <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-xl flex flex-col items-center justify-center p-8 animate-in fade-in zoom-in-95">
                        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-100 border-4 border-white animate-bounce">
                            <CheckCircle2 size={40} className="text-emerald-600"/>
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">Sei sicuro?</h3>
                        <p className="text-slate-500 font-medium text-center max-w-md mb-8">
                            Stai per emettere il <strong>SAL n. {nextSalNumber}</strong> per un importo certificato di <strong>{formatCurrency(importoCertificato)}</strong>.
                            <br/>Questa operazione consoliderà gli OdS selezionati e non sarà modificabile.
                        </p>
                        <div className="flex gap-4 w-full max-w-sm">
                            <button onClick={() => setShowConfirmation(false)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-500 hover:bg-slate-200 uppercase text-xs tracking-wider transition-colors">
                                Indietro
                            </button>
                            <button onClick={handleFinalConfirm} className="flex-1 py-4 bg-emerald-600 text-white font-black rounded-2xl shadow-xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 uppercase text-xs tracking-wider">
                                Conferma <ArrowRight size={16}/>
                            </button>
                        </div>
                    </div>
                )}

                {/* HEADER */}
                <div className={`p-8 pb-6 border-b shrink-0 ${isFinalState ? 'bg-amber-50 border-amber-100' : 'bg-slate-900 text-white border-slate-800'}`}>
                    <div className="flex justify-between items-start">
                        <div className="flex items-center gap-4">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg ${isFinalState ? 'bg-amber-400 text-amber-900' : 'bg-white/10 text-white'}`}>
                                {isFinalState ? <Trophy size={28}/> : <Wallet size={28}/>}
                            </div>
                            <div>
                                <div className="flex items-center gap-3 mb-1">
                                    <h3 className={`text-2xl font-black uppercase tracking-tight ${isFinalState ? 'text-amber-900' : 'text-white'}`}>
                                        {isFinalState ? 'Stato Finale' : `Nuovo SAL n. ${nextSalNumber}`}
                                    </h3>
                                    {isFinalState && <span className="bg-amber-200 text-amber-900 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide">Chiusura Contabile</span>}
                                </div>
                                <p className={`text-sm font-medium ${isFinalState ? 'text-amber-800' : 'text-slate-400'}`}>
                                    Seleziona data e Ordini di Servizio.
                                </p>
                            </div>
                        </div>
                        <button onClick={onClose} className={`p-3 rounded-full transition-colors ${isFinalState ? 'hover:bg-amber-200 text-amber-800' : 'hover:bg-white/10 text-slate-400 hover:text-white'}`}>
                            <X size={24}/>
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50 p-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        
                        {/* LEFT: DATA E SELEZIONE ODS */}
                        <div className="lg:col-span-7 space-y-6">
                            
                            {/* DATA EMISSIONE SAL */}
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <label className="block text-xs font-black text-slate-500 uppercase mb-3 flex items-center gap-2">
                                    <Calendar size={14}/> Data Emissione SAL
                                </label>
                                <input 
                                    type="date" 
                                    value={salDate}
                                    min={minDate}
                                    max={maxDate}
                                    onChange={(e) => setSalDate(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl p-3 font-bold text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all"
                                />
                                <div className="mt-3 flex gap-2">
                                    {minDate && (
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                            <Lock size={10}/> Min: {formatDate(minDate)} ({minLabel})
                                        </div>
                                    )}
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                        <Lock size={10}/> Max: {formatDate(maxDate)}
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-between items-center mt-2">
                                <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <Calculator size={14}/> Ordini Disponibili
                                </h4>
                                <div className="text-[10px] font-bold text-slate-400">
                                    Selezionati: {selectedOdsIds.length} / {availableOds.length}
                                </div>
                            </div>

                            <div className="space-y-3">
                                {availableOds.length === 0 ? (
                                    <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-2xl bg-white">
                                        <p className="text-slate-400 text-sm font-medium">Nessun OdS emesso disponibile alla data selezionata.</p>
                                    </div>
                                ) : (
                                    availableOds.map(ods => (
                                        <label 
                                            key={ods.id} 
                                            className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${selectedOdsIds.includes(ods.id) ? 'bg-white border-blue-500 shadow-md' : 'bg-white border-slate-200 hover:border-blue-200'}`}
                                        >
                                            <input 
                                                type="checkbox" 
                                                checked={selectedOdsIds.includes(ods.id)} 
                                                onChange={() => handleToggleOds(ods.id)}
                                                className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                                            />
                                            <div className="flex-1">
                                                <div className="flex justify-between items-center mb-1">
                                                    <span className="text-sm font-bold text-slate-800">OdS n. {ods.numero}</span>
                                                    <span className="text-sm font-mono font-black text-slate-700">{formatCurrency(ods.importoNetto)}</span>
                                                </div>
                                                <p className="text-xs text-slate-500 truncate max-w-[250px]">{ods.oggetto}</p>
                                                <p className="text-xs text-slate-400 mt-1 font-mono">{formatDate(ods.dataEmissione)}</p>
                                            </div>
                                        </label>
                                    ))
                                )}
                            </div>

                            {/* OPZIONE STATO FINALE */}
                            <div className="pt-6 border-t border-slate-200">
                                <label className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${isFinalState ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200 hover:bg-slate-100'}`}>
                                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${isFinalState ? 'border-amber-600 bg-amber-600' : 'border-slate-300'}`}>
                                        {isFinalState && <Trophy size={14} className="text-white"/>}
                                    </div>
                                    <input type="checkbox" checked={isFinalState} onChange={(e) => setIsFinalState(e.target.checked)} className="hidden"/>
                                    <div className="flex-1">
                                        <span className={`block font-bold text-sm ${isFinalState ? 'text-amber-900' : 'text-slate-600'}`}>Emetti come Stato Finale</span>
                                        <span className="text-xs text-slate-500">Chiude la contabilità e recupera tutto il residuo anticipazione.</span>
                                    </div>
                                </label>
                            </div>
                        </div>

                        {/* RIGHT: RIEPILOGO */}
                        <div className="lg:col-span-5">
                            <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm sticky top-0">
                                <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-6">Prospetto Contabile</h4>
                                
                                <table className="w-full text-sm mb-6">
                                    <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                                        <tr>
                                            <td className="py-3 pl-2 font-bold text-slate-800">Importo Netto Lavori</td>
                                            <td className={`py-3 pr-2 text-right font-black bg-slate-50 text-sm rounded-r-lg ${isBelowThreshold ? 'text-red-500' : 'text-slate-900'}`}>
                                                {formatCurrency(currentSelectedTotal)}
                                            </td>
                                        </tr>
                                        
                                        {!isFinalState && (
                                            <tr>
                                                <td className="py-2 pl-2 text-slate-500 font-medium">Trattenute Ritenute 0.5%</td>
                                                <td className="py-2 pr-2 text-right font-bold text-red-500">-{formatCurrency(ritenutaGaranzia)}</td>
                                            </tr>
                                        )}

                                        {isFinalState && (
                                            <tr className="bg-emerald-50/50 rounded-lg">
                                                <td className="py-2 pl-2 text-emerald-700 font-black flex items-center gap-2"><Trophy size={14}/> (+) Svincolo Ritenute Totali</td>
                                                <td className="py-2 pr-2 text-right text-emerald-600 font-black bg-emerald-50 rounded-r-lg">+{formatCurrency(restituzioneRitenute)}</td>
                                            </tr>
                                        )}
                                        
                                        {(importoAnticipazione > 0) && (
                                            <>
                                                <tr className="bg-red-50/20">
                                                    <td className="py-3 pl-2 text-slate-600 font-bold flex flex-col">
                                                        <span className="flex items-center gap-2">(-) Recup. Anticipazione</span>
                                                        <span className="text-[9px] font-normal text-slate-400 pl-6">
                                                            {isFinalState ? 'Saldo Residuo' : `Proporzionale (${(recoveryRatio * 100).toFixed(2)}%)`}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 pr-2 text-right font-bold text-red-600 bg-red-50/30 rounded-r-lg">-{formatCurrency(calculatedRecovery)}</td>
                                                </tr>
                                            </>
                                        )}
                                    </tbody>
                                </table>

                                {/* BOX SOGLIA ALERT */}
                                {isBelowThreshold && (
                                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-pulse">
                                        <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5"/>
                                        <div className="text-xs text-red-700">
                                            <p className="font-bold uppercase mb-1">Soglia Minima Non Raggiunta</p>
                                            <p>Il netto selezionato è inferiore alla soglia contrattuale di <strong>{formatCurrency(importoMinimoSal)}</strong>.</p>
                                            <p className="mt-1 font-bold">Mancano: {formatCurrency(missingForThreshold)}</p>
                                        </div>
                                    </div>
                                )}

                                <div className={`bg-slate-900 text-white p-6 rounded-2xl shadow-xl transition-opacity ${isBelowThreshold ? 'opacity-50 grayscale' : 'opacity-100'}`}>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{certLabel}</p>
                                    <p className="text-3xl font-black tracking-tight">{formatCurrency(importoCertificato)}</p>
                                </div>

                                <div className="mt-6 flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase bg-slate-50 p-3 rounded-xl">
                                    <span>Progressivo Lavori</span>
                                    <span>{formatCurrency(totalNettoProgressivo)}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-6 bg-white border-t border-slate-200 flex gap-4 shrink-0">
                    <button onClick={onClose} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl text-slate-500 hover:bg-slate-200 uppercase text-xs tracking-wider transition-colors">
                        Annulla
                    </button>
                    <button 
                        onClick={handlePreSubmit}
                        disabled={(selectedOdsIds.length === 0 && !isFinalState) || isBelowThreshold}
                        className={`flex-[2] py-4 font-black rounded-2xl shadow-xl uppercase text-xs tracking-widest flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${isFinalState ? 'bg-amber-500 text-white hover:bg-amber-600 shadow-amber-200' : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-200'}`}
                    >
                        {isBelowThreshold ? <Scale size={18}/> : <Save size={18}/>} 
                        {isBelowThreshold ? 'Soglia Insufficiente' : (isFinalState ? 'Emetti Stato Finale' : 'Emetti SAL')}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default SalWizardModal;
