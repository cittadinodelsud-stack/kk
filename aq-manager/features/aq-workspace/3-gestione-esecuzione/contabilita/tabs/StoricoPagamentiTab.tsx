
import React, { useState } from 'react';
import { formatCurrency, formatDate } from '../../../../../constants';
import { ChevronDown, ChevronUp, FileText, Trash2, Unlink, Lock, Trophy, Flag, Coins, Percent, AlertCircle } from 'lucide-react';
import { SAL, OrdineDiServizio, DatiAmministrativi } from '../../../../../types';

interface StoricoPagamentiTabProps {
    sals: SAL[];
    allOds: OrdineDiServizio[];
    isEditing?: boolean;
    onRemoveSal?: (salId: string) => void;
    onRemoveOds?: (salId: string, odsId: string) => void;
    datiAmministrativi?: DatiAmministrativi; 
}

const SalAccordionItem: React.FC<{ 
    sal: SAL, 
    allOds: OrdineDiServizio[], 
    isEditing?: boolean,
    isDeletable?: boolean, 
    onRemoveSal?: (id: string) => void,
    onRemoveOds?: (salId: string, odsId: string) => void 
}> = ({ sal, allOds, isEditing, isDeletable, onRemoveSal, onRemoveOds }) => {
    const [isOpen, setIsOpen] = useState(false);
    const isFinal = sal.isContoFinale;
    
    // Trova gli OdS inclusi in questo SAL
    const includedOds = allOds.filter(o => sal.odsInclusi.includes(o.id));

    // Dati Contabili
    const nettoLavori = sal.importoNetto;
    const ritenuta = sal.ritenutaGaranzia || 0;
    const recupero = sal.recuperoAnticipazione || 0;
    const totalTrattenute = ritenuta + recupero;
    
    // Calcolo % Recupero su questo SAL (Se c'è recupero)
    const recoveryPerc = nettoLavori > 0 && recupero > 0 ? (recupero / nettoLavori) * 100 : 0;

    // Calcolo Sicurezza interna al SAL
    const sicurezzaSal = includedOds.reduce((acc, o) => acc + (o.importoSicurezza || 0), 0);
    const manodoperaSal = includedOds.reduce((acc, o) => acc + (o.importoManodopera || 0), 0);

    // STILI DINAMICI
    const containerClasses = isEditing 
        ? 'border-red-200 ring-2 ring-red-50 bg-white' 
        : isFinal
            ? 'border-amber-400 ring-4 ring-amber-50 shadow-xl bg-gradient-to-r from-amber-50/50 to-white'
            : 'border-slate-200 hover:border-blue-200 bg-white shadow-sm';

    const iconBoxClasses = isFinal
        ? 'bg-amber-400 text-slate-900 shadow-lg shadow-amber-200'
        : (isEditing ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100');

    return (
        <div className={`rounded-2xl border overflow-hidden transition-all relative ${containerClasses}`}>
            
            {/* DELETE OVERLAY BUTTON (HEADER) */}
            {isEditing && (
                <div className="absolute top-4 right-16 z-20">
                    {isDeletable ? (
                        <button 
                            onClick={(e) => { e.stopPropagation(); onRemoveSal && onRemoveSal(sal.id); }}
                            className="bg-red-50 text-red-600 border border-red-200 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-2 hover:bg-red-600 hover:text-white transition-all shadow-sm"
                        >
                            <Trash2 size={12}/> {isFinal ? 'Annulla Stato Finale' : 'Elimina SAL'}
                        </button>
                    ) : (
                        <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg text-[10px] font-bold text-slate-400 cursor-not-allowed opacity-80" title="Devi eliminare prima i SAL successivi">
                            <Lock size={10}/> Sequenza Bloccata
                        </div>
                    )}
                </div>
            )}

            {/* DECORAZIONE "FINAL STATE" */}
            {isFinal && !isEditing && (
                <div className="absolute top-0 right-0 p-3 opacity-10 pointer-events-none">
                    <Flag size={100} className="text-amber-500 transform rotate-12"/>
                </div>
            )}

            <div 
                className="p-6 cursor-pointer flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6 relative z-10"
                onClick={() => setIsOpen(!isOpen)}
            >
                <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg shrink-0 border ${iconBoxClasses}`}>
                        {isFinal ? <Trophy size={24} strokeWidth={2.5}/> : `#${sal.numero}`}
                    </div>
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            {isFinal ? (
                                <>
                                    <span className="text-lg font-black text-slate-900 uppercase tracking-tight">Stato Finale</span>
                                    {!isEditing && <span className="bg-amber-100 text-amber-800 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide border border-amber-200">Chiusura Lavori</span>}
                                </>
                            ) : (
                                <>
                                    <span className="text-sm font-black text-slate-800">SAL N. {sal.numero}</span>
                                    {!isEditing && <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide border border-emerald-200">Emesso</span>}
                                </>
                            )}
                            
                            {isEditing && (
                                <span className="bg-red-100 text-red-800 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide border border-red-200 animate-pulse">In Modifica</span>
                            )}
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                            <FileText size={10}/> Del {formatDate(sal.dataRiferimento)}
                        </p>
                    </div>
                </div>

                {/* FINANCIAL DETAILS IN HEADER */}
                <div className={`flex flex-col md:flex-row w-full xl:w-auto items-start md:items-center gap-4 md:gap-8 xl:mr-4 pl-16 xl:pl-0 border-t xl:border-0 pt-4 xl:pt-0 ${isFinal ? 'border-amber-200' : 'border-slate-100'}`}>
                    
                    {/* IMPORTO SAL (NETTO LAVORI) */}
                    <div className="flex items-center justify-between w-full md:w-auto md:block text-right">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 md:block hidden">Totale Netto</p>
                        <span className="md:hidden text-xs font-bold text-slate-500 uppercase">Totale Netto:</span>
                        <div className="text-right">
                            <p className="text-sm font-bold text-slate-700">{formatCurrency(nettoLavori)}</p>
                        </div>
                    </div>

                    {/* TRATTENUTE AGGREGATE */}
                    <div className="flex items-center justify-between w-full md:w-auto md:block text-right">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 md:block hidden">Trattenute Tot.</p>
                        <span className="md:hidden text-xs font-bold text-slate-500 uppercase">Trattenute:</span>
                        <div className="text-right">
                            <p className="text-sm font-bold text-red-500">-{formatCurrency(totalTrattenute)}</p>
                            {recupero > 0 && <span className="text-[9px] text-red-400 font-medium block">(-{formatCurrency(recupero)} Rec.)</span>}
                        </div>
                    </div>

                    {/* CERTIFICATO */}
                    <div className={`flex items-center justify-between w-full md:w-auto md:block text-right p-2 md:p-0 rounded-lg ${isFinal ? 'bg-amber-100 md:bg-transparent text-amber-900' : 'bg-emerald-50/50 md:bg-transparent'}`}>
                        <p className={`text-[9px] font-bold uppercase tracking-wider mb-0.5 md:block hidden ${isFinal ? 'text-amber-600' : 'text-emerald-600/70'}`}>Certificato</p>
                        <span className={`md:hidden text-xs font-bold uppercase ${isFinal ? 'text-amber-800' : 'text-emerald-600'}`}>Certificato:</span>
                        <p className={`text-lg font-black ${isEditing ? 'text-slate-400 decoration-slate-300 line-through' : (isFinal ? 'text-amber-600' : 'text-emerald-600')}`}>
                            {formatCurrency(sal.importoCertificato)}
                        </p>
                    </div>

                    <button className={`hidden md:block p-2 rounded-full transition-colors ml-2 ${isOpen ? 'bg-slate-100 text-slate-600' : 'text-slate-300 hover:bg-slate-50'}`}>
                        {isOpen ? <ChevronUp size={20}/> : <ChevronDown size={20}/>}
                    </button>
                </div>
            </div>

            {isOpen && (
                <div className={`border-t p-6 animate-in slide-in-from-top-2 ${isEditing ? 'bg-red-50/10 border-red-100' : (isFinal ? 'bg-amber-50/30 border-amber-100' : 'bg-slate-50/50 border-slate-100')}`}>
                    
                    {/* RIEPILOGO DETTAGLIATO CONTABILE */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
                        {/* Sinistra: Composizione Lavori */}
                        <div className="bg-white p-4 rounded-xl border border-slate-200">
                            <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-100 pb-2">Composizione Netto</h5>
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Lavori a Misura</span>
                                    <span className="font-medium text-slate-800">{formatCurrency(nettoLavori - manodoperaSal - sicurezzaSal)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Manodopera</span>
                                    <span className="font-medium text-slate-800">{formatCurrency(manodoperaSal)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Oneri Sicurezza</span>
                                    <span className="font-medium text-slate-800">{formatCurrency(sicurezzaSal)}</span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-slate-100 font-bold">
                                    <span className="text-slate-900">Totale Netto</span>
                                    <span className="text-slate-900">{formatCurrency(nettoLavori)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Destra: Detrazioni */}
                        <div className="bg-white p-4 rounded-xl border border-slate-200">
                            <h5 className="text-[10px] font-bold text-red-400 uppercase tracking-widest mb-3 border-b border-slate-100 pb-2">Detrazioni Applicate</h5>
                            <div className="space-y-2 text-xs">
                                {!isFinal && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-600">Ritenuta Garanzia (0.5%)</span>
                                        <span className="font-bold text-red-500">-{formatCurrency(ritenuta)}</span>
                                    </div>
                                )}
                                {recupero > 0 ? (
                                    <div className="flex justify-between items-center bg-red-50 p-2 rounded-lg border border-red-100">
                                        <div className="flex flex-col">
                                            <span className="text-red-700 font-bold">Recupero Anticipazione</span>
                                            <span className="text-[9px] text-red-500">
                                                {isFinal ? 'Saldo Finale' : `Proporzionale (${recoveryPerc.toFixed(2)}%)`}
                                            </span>
                                        </div>
                                        <span className="font-black text-red-600">-{formatCurrency(recupero)}</span>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center text-slate-400 italic">
                                        <span>Recupero Anticipazione</span>
                                        <span>-</span>
                                    </div>
                                )}
                                <div className="flex justify-between pt-2 border-t border-slate-100 font-bold">
                                    <span className="text-slate-900">Totale Detrazioni</span>
                                    <span className="text-red-600">-{formatCurrency(totalTrattenute)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Elenco OdS */}
                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Dettaglio Ordini di Servizio</h5>
                    {includedOds.length > 0 ? (
                        <div className="space-y-2">
                            {includedOds.map(ods => (
                                <div key={ods.id} className="bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-center shadow-sm group">
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs font-black text-slate-400 bg-slate-100 px-2 py-1 rounded">OdS {ods.numero}</span>
                                        <span className="text-sm font-bold text-slate-700">{ods.oggetto}</span>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="text-right">
                                            <span className="font-mono font-bold text-slate-800 text-sm block">{formatCurrency(ods.importoNetto)}</span>
                                        </div>
                                        {isEditing && isDeletable && (
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); onRemoveOds && onRemoveOds(sal.id, ods.id); }}
                                                className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100 hover:text-red-700 transition-colors"
                                                title="Sgancia OdS dal SAL"
                                            >
                                                <Unlink size={16}/>
                                            </button>
                                        )}
                                        {isEditing && !isDeletable && (
                                            <div className="p-2 text-slate-300 cursor-not-allowed"><Lock size={14}/></div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs italic text-slate-400 bg-white p-4 rounded-xl border border-dashed border-slate-200">
                            Nessun OdS presente.
                        </p>
                    )}

                    {Array.isArray(sal.oneriAccessori) && sal.oneriAccessori.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-200">
                            <p className="text-[9px] font-bold text-slate-400 uppercase mb-2">Oneri Accessori</p>
                            <ul className="space-y-1">
                                {sal.oneriAccessori.map((oa, idx) => (
                                    <li key={idx} className="flex justify-between text-xs text-slate-600">
                                        <span>{oa.descrizione}</span>
                                        <span className="font-mono font-bold">{formatCurrency(oa.importo)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const StoricoPagamentiTab: React.FC<StoricoPagamentiTabProps> = ({ sals, allOds, isEditing, onRemoveSal, onRemoveOds, datiAmministrativi }) => {
    // Calcolo Residuo Recupero Anticipazione (Se attiva)
    const isAnticipazioneAttiva = !!datiAmministrativi?.anticipazioneErogata;
    const totaleRecuperatoFinora = sals.reduce((acc, s) => acc + (s.recuperoAnticipazione || 0), 0);
    const importoAnticipazione = datiAmministrativi?.importoAnticipazione || 0;
    const residuoDaRecuperare = Math.max(0, importoAnticipazione - totaleRecuperatoFinora);
    
    // ORDINAMENTO
    const sortedSals = [...sals].sort((a, b) => b.numero - a.numero);

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
            
            {/* BANNER INFORMATIVO RECUPERO ANTICIPAZIONE (SE ATTIVA) - Solo se NON in edit mode */}
            {isAnticipazioneAttiva && !isEditing && (
                <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-3 flex items-start gap-3 text-sm animate-in fade-in">
                    <div className="p-1.5 bg-indigo-100 rounded-lg text-indigo-600 mt-0.5">
                        <Coins size={16}/>
                    </div>
                    <div className="flex-1">
                        <p className="font-bold text-indigo-900 uppercase text-[11px] tracking-wide mb-0.5">Recupero Anticipazione</p>
                        <div className="text-indigo-700 text-xs leading-relaxed flex justify-between items-center">
                            <span>Residuo da trattenere: <strong>{formatCurrency(residuoDaRecuperare)}</strong></span>
                            <span className="font-mono font-black">{((totaleRecuperatoFinora / importoAnticipazione) * 100).toFixed(1)}% Rec.</span>
                        </div>
                        <div className="w-full h-1 bg-indigo-200 rounded-full mt-2 overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all duration-1000" style={{ width: `${(totaleRecuperatoFinora / importoAnticipazione) * 100}%` }}></div>
                        </div>
                    </div>
                </div>
            )}

            {sals.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[2rem] border border-slate-200 border-dashed text-center">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                        <FileText size={32} className="text-slate-300"/>
                    </div>
                    <h3 className="text-lg font-black text-slate-800 mb-2">Nessun Pagamento Emesso</h3>
                    <p className="text-slate-400 text-sm max-w-xs mx-auto">Non sono ancora stati emessi Certificati di Pagamento per questa commessa.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {sortedSals.map((sal, index) => (
                        <SalAccordionItem 
                            key={sal.id} 
                            sal={sal} 
                            allOds={allOds} 
                            isEditing={isEditing}
                            isDeletable={index === 0} // SOLO IL PRIMO (PIÙ RECENTE) È CANCELLABILE
                            onRemoveSal={onRemoveSal}
                            onRemoveOds={onRemoveOds}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default StoricoPagamentiTab;
