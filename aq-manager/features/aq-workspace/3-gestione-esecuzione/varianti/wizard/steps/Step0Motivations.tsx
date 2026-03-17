
import React from 'react';
import { PeriziaVariante, AccordoQuadro, ScenarioVariante, StatoOdS } from '../../../../../../types';
import { formatCurrency } from '../../../../../../constants';
import { ListChecks, FileText, ArrowRight, Calendar } from 'lucide-react';

interface Step0Props {
    draft: PeriziaVariante;
    aq: AccordoQuadro;
    onUpdate: (updatedDraft: PeriziaVariante) => void;
    readOnly?: boolean;
}

const Step0Motivations: React.FC<Step0Props> = ({ draft, aq, onUpdate, readOnly = false }) => {
    // Filtri OdS
    const issuedOds = aq.ods.filter(o => o.stato !== StatoOdS.BOZZA);
    const draftOds = aq.ods.filter(o => o.stato === StatoOdS.BOZZA);

    const toggleOdsLink = (id: string) => {
        if (readOnly) return;
        const currentIds = draft.odsCollegatiIds || [];
        const newIds = currentIds.includes(id) ? currentIds.filter(i => i !== id) : [...currentIds, id];
        onUpdate({ ...draft, odsCollegatiIds: newIds });
    };

    const handleScenarioChange = (scenario: ScenarioVariante) => {
        if (readOnly) return;
        onUpdate({ ...draft, scenario, odsCollegatiIds: [] });
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* COLONNA SX: SCENARIO */}
                <div className="space-y-6">
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">1. Inquadramento Generale</h3>
                    
                    {/* SCENARIO SELECTOR */}
                    <div className="space-y-3">
                        <label className="block text-xs font-bold text-slate-500 uppercase">Motivazione Specifica (Scenario) <span className="text-red-500">*</span></label>
                        <div className="grid grid-cols-1 gap-3">
                            <button 
                                onClick={() => handleScenarioChange('COMPLETAMENTO_ODS')}
                                className={`p-4 rounded-xl border-2 text-left transition-all ${draft.scenario === 'COMPLETAMENTO_ODS' ? 'bg-blue-50 border-blue-500 text-blue-800' : 'bg-white border-slate-200 hover:border-blue-300 text-slate-600'} ${readOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                <div className="text-xs font-black uppercase mb-1 flex items-center gap-2"><ListChecks size={16}/> Completamento OdS</div>
                                <div className="text-sm leading-snug opacity-80">Variazione per coprire finanziariamente OdS già emessi.</div>
                            </button>
                            <button 
                                onClick={() => handleScenarioChange('COPERTURA_BOZZE')}
                                className={`p-4 rounded-xl border-2 text-left transition-all ${draft.scenario === 'COPERTURA_BOZZE' ? 'bg-amber-50 border-amber-500 text-amber-800' : 'bg-white border-slate-200 hover:border-amber-300 text-slate-600'} ${readOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                <div className="text-xs font-black uppercase mb-1 flex items-center gap-2"><FileText size={16}/> Copertura Nuovi Lavori</div>
                                <div className="text-sm leading-snug opacity-80">Variazione per nuove lavorazioni (anche da OdS in bozza).</div>
                            </button>
                            <button 
                                onClick={() => handleScenarioChange('PLAFOND_PONTE')}
                                className={`p-4 rounded-xl border-2 text-left transition-all ${draft.scenario === 'PLAFOND_PONTE' ? 'bg-purple-50 border-purple-500 text-purple-800' : 'bg-white border-slate-200 hover:border-purple-300 text-slate-600'} ${readOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                <div className="text-xs font-black uppercase mb-1 flex items-center gap-2"><ArrowRight size={16}/> Ponte Plafond / Proroga Tecnica</div>
                                <div className="text-sm leading-snug opacity-80">Estensione temporale per nuovo affidamento (Art. 120).</div>
                            </button>
                        </div>
                    </div>
                </div>

                {/* COLONNA DX: ODS E DESCRIZIONE */}
                <div className="space-y-6">
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">2. Dettagli Tecnici</h3>

                    {/* DYNAMIC ODS LIST */}
                    {draft.scenario === 'COMPLETAMENTO_ODS' && (
                        <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 animate-in fade-in slide-in-from-top-2">
                            <label className="block text-[10px] font-bold text-blue-700 uppercase mb-2">Seleziona OdS Emessi da Includere</label>
                            <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-2">
                                {issuedOds.length === 0 && <p className="text-xs text-slate-400 italic p-2">Nessun OdS emesso trovato.</p>}
                                {issuedOds.map(ods => (
                                    <label key={ods.id} className={`flex items-center gap-3 p-3 bg-white border rounded-xl cursor-pointer transition-all ${draft.odsCollegatiIds?.includes(ods.id) ? 'border-blue-500 shadow-sm' : 'border-slate-200 hover:border-blue-300'}`}>
                                        <input type="checkbox" checked={draft.odsCollegatiIds?.includes(ods.id) || false} onChange={() => toggleOdsLink(ods.id)} disabled={readOnly} className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500" />
                                        <div className="flex-1">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-bold text-slate-800">OdS n. {ods.numero}</span>
                                                <span className="text-xs font-mono text-slate-500">{formatCurrency(ods.importoNetto)}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 truncate">{ods.oggetto}</p>
                                        </div>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}

                    {draft.scenario === 'COPERTURA_BOZZE' && (
                        <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-100 animate-in fade-in slide-in-from-top-2">
                            <label className="block text-[10px] font-bold text-amber-700 uppercase mb-2">Seleziona Bozze di Lavorazione</label>
                            <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-2">
                                {draftOds.length === 0 && <p className="text-xs text-slate-400 italic p-2">Nessuna bozza trovata.</p>}
                                {draftOds.map(ods => (
                                    <label key={ods.id} className={`flex items-center gap-3 p-3 bg-white border rounded-xl cursor-pointer transition-all ${draft.odsCollegatiIds?.includes(ods.id) ? 'border-amber-500 shadow-sm' : 'border-slate-200 hover:border-amber-300'}`}>
                                        <input type="checkbox" checked={draft.odsCollegatiIds?.includes(ods.id) || false} onChange={() => toggleOdsLink(ods.id)} disabled={readOnly} className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500" />
                                        <div className="flex-1">
                                            <div className="flex justify-between">
                                                <span className="text-xs font-bold text-slate-800">{ods.oggetto || 'Bozza senza titolo'}</span>
                                                <span className="text-xs font-mono text-slate-500">{ods.importoStimato > 0 ? `Stima: ${formatCurrency(ods.importoStimato)}` : 'Da stimare'}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 truncate">{ods.descrizione || 'Nessuna descrizione'}</p>
                                        </div>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* DESCRIZIONE TECNICA - NO INPUT AI */}
                    <div className="space-y-3">
                        <label className="block text-xs font-bold text-slate-500 uppercase">Descrizione Tecnica Sintetica <span className="text-red-500">*</span></label>
                        <textarea 
                            rows={8} 
                            placeholder="Descrivi sinteticamente le motivazioni (es: rinvenimento archeologico, errore progettuale quote fondazioni) e le nuove lavorazioni. Questo testo sarà usato nella Relazione." 
                            value={draft.descrizioneTecnica}
                            readOnly={readOnly}
                            onChange={e => onUpdate({...draft, descrizioneTecnica: e.target.value})}
                            className={`w-full bg-white border-2 border-slate-200 rounded-xl p-4 text-sm outline-none resize-none shadow-sm transition-all ${readOnly ? 'bg-slate-50 text-slate-500' : 'focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 placeholder:text-slate-400'}`}
                        />
                        {!readOnly && (
                            <div className="text-right">
                                <span className={`text-[10px] font-bold ${draft.descrizioneTecnica?.length >= 20 ? 'text-emerald-500' : 'text-slate-400'}`}>
                                    {draft.descrizioneTecnica?.length || 0} / 20 caratteri minimi
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Step0Motivations;
