
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, Calculator, AlertCircle, Coins, AlertOctagon, Scale, Ban } from 'lucide-react';
import { OrdineDiServizio, AccordoQuadro } from '../../../../../types';
import { formatCurrency } from '../../../../../constants';

interface AccountingEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    ods: OrdineDiServizio;
    aq: AccordoQuadro; // Necessario per calcolo budget globale
    onSave: (updatedOds: OrdineDiServizio) => void;
}

const AccountingEditModal: React.FC<AccountingEditModalProps> = ({ isOpen, onClose, ods, aq, onSave }) => {
    const [lordo, setLordo] = useState(ods.importoLordo?.toString() || '');
    const [manodopera, setManodopera] = useState(ods.importoManodopera?.toString() || '');
    const [sicurezza, setSicurezza] = useState(ods.importoSicurezza?.toString() || '');

    // Reset state on open
    useEffect(() => {
        if (isOpen) {
            setLordo(ods.importoLordo?.toString() || '');
            setManodopera(ods.importoManodopera?.toString() || '');
            setSicurezza(ods.importoSicurezza?.toString() || '');
        }
    }, [isOpen, ods]);

    const ribassoAsta = aq.datiAmministrativi.ribassoAsta || 0;
    
    // Valori Correnti Input
    const valLordo = parseFloat(lordo) || 0;
    const valMano = parseFloat(manodopera) || 0;
    const valSic = parseFloat(sicurezza) || 0;

    // Calcolo Netto OdS Corrente
    const baseSoggetta = Math.max(0, valLordo - valMano);
    const ribassoFactor = 1 - (ribassoAsta / 100);
    const nettoLavori = baseSoggetta * ribassoFactor;
    const nettoTotale = parseFloat((nettoLavori + valMano + valSic).toFixed(2));

    // --- CONTROLLO BUDGET GLOBALE ---
    // 1. Calcolo Speso dagli ALTRI OdS (escludendo quello attuale che stiamo modificando)
    const otherOdsTotal = aq.ods
        .filter(o => o.id !== ods.id)
        .reduce((acc, o) => acc + o.importoNetto, 0);

    // 2. Proiezione Totale (Altri + Attuale)
    const projectedTotal = otherOdsTotal + nettoTotale;

    // 3. Limiti
    const authorizedAmount = aq.quadroEconomico.importoContrattuale;
    const toleranceLimit = authorizedAmount * 1.05; // +5% (Art. 120)
    
    // 4. Stati di Validazione
    const isOverAuthorized = projectedTotal > authorizedAmount;
    const isCriticalBlock = projectedTotal > toleranceLimit;
    const isInvalidMath = valMano > valLordo;

    // Calcolo Residuo (Visualizzazione)
    const residualSpace = toleranceLimit - projectedTotal;

    const handleSave = () => {
        if (isInvalidMath || isCriticalBlock) return;
        
        onSave({
            ...ods,
            importoLordo: valLordo,
            importoManodopera: valMano,
            importoSicurezza: valSic,
            importoNetto: nettoTotale
        });
        onClose();
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[300] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className={`bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 border-4 transition-colors duration-300 ${isCriticalBlock ? 'border-red-500' : (isOverAuthorized ? 'border-amber-400' : 'border-slate-100')}`}>
                
                {/* Header Dinamico */}
                <div className={`p-6 flex justify-between items-center border-b transition-colors duration-300 ${isCriticalBlock ? 'bg-red-50 border-red-100' : (isOverAuthorized ? 'bg-amber-50 border-amber-100' : 'bg-slate-50 border-slate-100')}`}>
                    <div className="flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-2xl shadow-lg transition-colors ${isCriticalBlock ? 'bg-red-500 text-white' : (isOverAuthorized ? 'bg-amber-500 text-white' : 'bg-blue-600 text-white')}`}>
                            {ods.numero}
                        </div>
                        <div>
                            <h3 className={`text-lg font-black uppercase tracking-tight ${isCriticalBlock ? 'text-red-800' : 'text-slate-800'}`}>
                                {isCriticalBlock ? 'SFORAMENTO CRITICO' : 'Contabilizzazione'}
                            </h3>
                            <p className="text-xs text-slate-500 font-bold truncate max-w-[200px]">{ods.oggetto}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><X size={24} className="text-slate-400"/></button>
                </div>

                <div className="p-8 space-y-6">
                    
                    {/* ALERT BOX DI STATO */}
                    {isCriticalBlock ? (
                        <div className="bg-red-100 border-l-4 border-red-500 p-4 rounded-r-xl animate-pulse">
                            <div className="flex items-center gap-2 mb-1 text-red-800 font-black uppercase text-xs tracking-wider">
                                <Ban size={16}/> Blocco Amministrativo
                            </div>
                            <p className="text-sm font-bold text-red-700 leading-snug">
                                L'importo inserito porta il totale commessa a {formatCurrency(projectedTotal)}, superando il limite legale del 5% di tolleranza ({formatCurrency(toleranceLimit)}).
                                <br/><span className="underline">Impossibile procedere senza Variante.</span>
                            </p>
                        </div>
                    ) : isOverAuthorized ? (
                        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl">
                            <div className="flex items-center gap-2 mb-1 text-amber-800 font-black uppercase text-xs tracking-wider">
                                <Scale size={16}/> Deroga Art. 120 (Sotto Soglia)
                            </div>
                            <p className="text-xs font-bold text-amber-700 leading-snug">
                                Attenzione: Il totale ({formatCurrency(projectedTotal)}) supera l'importo contrattuale ({formatCurrency(authorizedAmount)}).
                                <br/>L'operazione è consentita poiché rientra nel margine di tolleranza del 5%.
                                <br/>Residuo tolleranza: <strong>{formatCurrency(residualSpace)}</strong>.
                            </p>
                        </div>
                    ) : null}

                    {/* Inputs */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-black text-slate-400 uppercase mb-2 ml-1">Importo Lordo Lavori</label>
                            <div className="relative">
                                <input 
                                    type="number" step="0.01" 
                                    value={lordo} onChange={e => setLordo(e.target.value)}
                                    className={`w-full border-2 rounded-2xl p-4 text-2xl font-black text-slate-800 outline-none transition-all ${isCriticalBlock ? 'border-red-300 bg-red-50 focus:ring-red-200' : 'border-slate-200 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50'}`}
                                    placeholder="0.00"
                                    autoFocus
                                />
                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 font-bold">€</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2 ml-1">Di cui Manodopera</label>
                                <div className="relative">
                                    <input 
                                        type="number" step="0.01" 
                                        value={manodopera} onChange={e => setManodopera(e.target.value)}
                                        className={`w-full bg-slate-50 border-2 rounded-2xl p-3 text-lg font-bold text-slate-700 outline-none focus:bg-white transition-all ${isInvalidMath ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-200 focus:border-blue-400'}`}
                                        placeholder="0.00"
                                    />
                                </div>
                                {isInvalidMath && <p className="text-[10px] text-red-500 font-bold mt-1 flex items-center gap-1"><AlertCircle size={10}/> Supera il lordo</p>}
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2 ml-1">Oneri Sicurezza</label>
                                <div className="relative">
                                    <input 
                                        type="number" step="0.01" 
                                        value={sicurezza} onChange={e => setSicurezza(e.target.value)}
                                        className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl p-3 text-lg font-bold text-slate-700 focus:border-blue-400 focus:bg-white outline-none transition-all"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Calculation Preview */}
                    <div className={`rounded-3xl p-6 text-white shadow-xl relative overflow-hidden transition-colors duration-500 ${isCriticalBlock ? 'bg-red-600' : (isOverAuthorized ? 'bg-gradient-to-r from-amber-600 to-orange-600' : 'bg-gradient-to-r from-slate-900 to-slate-800')}`}>
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            {isCriticalBlock ? <AlertOctagon size={80}/> : <Calculator size={80}/>}
                        </div>
                        <div className="relative z-10">
                            <div className="flex justify-between items-end mb-2">
                                <span className="text-xs font-bold text-white/70 uppercase tracking-widest">Netto da Liquidare</span>
                                <div className="bg-black/20 px-2 py-1 rounded text-[10px] font-mono text-white/80 border border-white/10">Ribasso {ribassoAsta}%</div>
                            </div>
                            <p className="text-4xl font-black tracking-tight">{formatCurrency(nettoTotale)}</p>
                            <div className="mt-4 pt-4 border-t border-white/10 flex justify-between text-[10px] text-white/60 font-medium">
                                <span>Soggetto a ribasso: {formatCurrency(baseSoggetta)}</span>
                                <span>Sconto: -{formatCurrency(baseSoggetta * (ribassoAsta/100))}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-4">
                    <button onClick={onClose} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-200 rounded-2xl transition-colors uppercase text-xs tracking-wider">Annulla</button>
                    <button 
                        onClick={handleSave} 
                        disabled={isInvalidMath || isCriticalBlock}
                        className={`flex-[2] py-4 text-white font-black rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 uppercase text-xs tracking-widest
                            ${isCriticalBlock 
                                ? 'bg-slate-300 cursor-not-allowed opacity-50' 
                                : 'bg-blue-600 hover:bg-blue-700 hover:scale-[1.02]'}
                        `}
                    >
                        {isCriticalBlock ? <Ban size={18}/> : <Save size={18}/>} 
                        {isCriticalBlock ? 'Salvataggio Bloccato' : 'Salva Importi'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default AccountingEditModal;
