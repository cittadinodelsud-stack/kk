
import React, { useState } from 'react';
import { Scale, BookOpen, AlertTriangle, Link, Check, Plus, Trash2, FileSignature, HardHat, Truck, FileCheck } from 'lucide-react';
import { AccordoQuadro, CertificatoRegolareEsecuzione } from '../../../../types';

// --- HELPER COMPONENT: DOCUMENT LIST BUILDER ---
interface DocItem { id: string; description: string; linkedOds: string[]; }

const DocListBuilder = ({ 
    items, setItems, availableOds, placeholder, locked = false 
}: { 
    title: string, items: DocItem[], setItems: (i: DocItem[]) => void, availableOds: any[], placeholder: string, locked?: boolean 
}) => {
    const [odsMenuOpen, setOdsMenuOpen] = useState<string | null>(null);

    // LOGICA AUTO-ADD: Se modifico l'ultimo elemento e non è vuoto, ne aggiungo uno nuovo
    const handleDescriptionChange = (id: string, val: string, index: number) => {
        const newItems = [...items];
        newItems[index].description = val;
        
        // Se sto scrivendo nell'ultima riga e questa non è vuota, aggiungo riga successiva
        if (index === newItems.length - 1 && val.trim() !== '') {
            newItems.push({ id: `doc-${Date.now()}`, description: '', linkedOds: [] });
        }
        
        setItems(newItems);
    };

    const updateItem = (id: string, field: keyof DocItem, value: any) => setItems(items.map(it => it.id === id ? { ...it, [field]: value } : it));
    
    const removeItem = (id: string) => {
        // Rimuovo elemento. Se la lista diventa vuota, ne riaggiungo uno vuoto (placeholder)
        const filtered = items.filter(it => it.id !== id);
        if (filtered.length === 0) {
            setItems([{ id: `doc-${Date.now()}`, description: '', linkedOds: [] }]);
        } else {
            setItems(filtered);
        }
    };

    const toggleOdsLink = (docId: string, odsId: string) => {
        const item = items.find(i => i.id === docId);
        if (!item) return;
        const newLinks = item.linkedOds.includes(odsId) ? item.linkedOds.filter(o => o !== odsId) : [...item.linkedOds, odsId];
        updateItem(docId, 'linkedOds', newLinks);
    };

    return (
        <div className="space-y-2 animate-in fade-in">
            {items.map((item, index) => {
                // L'ultima riga è sempre un placeholder se è vuota
                const isLast = index === items.length - 1;
                const isPlaceholder = isLast && item.description === '';

                return (
                    <div key={item.id} className="flex gap-2 items-start group">
                        <div className="flex-1 space-y-1">
                            <div className="flex gap-2">
                                <input 
                                    type="text" 
                                    disabled={locked} 
                                    value={item.description} 
                                    onChange={(e) => handleDescriptionChange(item.id, e.target.value, index)} 
                                    placeholder={placeholder} 
                                    className={`flex-1 bg-white border border-slate-200 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-100 outline-none transition-all ${locked ? 'cursor-not-allowed opacity-70 bg-slate-50' : ''}`}
                                />
                                {!locked && !isPlaceholder && (
                                    <div className="relative animate-in fade-in zoom-in duration-200">
                                        <button onClick={() => setOdsMenuOpen(odsMenuOpen === item.id ? null : item.id)} className={`p-2 rounded-lg border transition-all flex items-center gap-2 ${item.linkedOds.length > 0 ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`} title="Collega a OdS"><Link size={16}/>{item.linkedOds.length > 0 && <span className="text-xs font-bold">{item.linkedOds.length}</span>}</button>
                                        {odsMenuOpen === item.id && (
                                            <>
                                                <div className="fixed inset-0 z-10" onClick={() => setOdsMenuOpen(null)}/>
                                                <div className="absolute right-0 top-full mt-1 w-64 bg-white rounded-xl shadow-xl border border-slate-200 z-20 p-2 max-h-60 overflow-y-auto custom-scrollbar"><p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2">Collega OdS pertinenti</p>{availableOds.length === 0 ? <p className="text-xs text-slate-400 p-2 italic">Nessun OdS.</p> : availableOds.map(ods => (<div key={ods.id} onClick={() => toggleOdsLink(item.id, ods.id)} className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs ${item.linkedOds.includes(ods.id) ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-50 text-slate-600'}`}><div className={`w-4 h-4 rounded border flex items-center justify-center ${item.linkedOds.includes(ods.id) ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>{item.linkedOds.includes(ods.id) && <Check size={10} className="text-white"/>}</div><span className="font-bold">n.{ods.numero}</span><span className="truncate flex-1">{ods.oggetto}</span></div>))}</div>
                                            </>
                                        )}
                                    </div>
                                )}
                                {!locked && !isPlaceholder && (
                                    <button onClick={() => removeItem(item.id)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all animate-in fade-in zoom-in duration-200"><Trash2 size={18}/></button>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

interface Step1Props {
    formData: Partial<CertificatoRegolareEsecuzione>;
    updateForm: (field: keyof CertificatoRegolareEsecuzione, value: any) => void;
    availableOds: any[];
    asbuiltList: DocItem[]; setAsbuiltList: (i: DocItem[]) => void;
    dicoList: DocItem[]; setDicoList: (i: DocItem[]) => void;
    posaList: DocItem[]; setPosaList: (i: DocItem[]) => void;
    subappaltiList: DocItem[]; setSubappaltiList: (i: DocItem[]) => void;
    subaffidamentiList: DocItem[]; setSubaffidamentiList: (i: DocItem[]) => void;
    isLocked: boolean;
}

const Step1Preliminary: React.FC<Step1Props> = ({ 
    formData, updateForm, availableOds, 
    asbuiltList, setAsbuiltList, 
    dicoList, setDicoList, 
    posaList, setPosaList,
    subappaltiList, setSubappaltiList,
    subaffidamentiList, setSubaffidamentiList,
    isLocked 
}) => {
    
    // Funzione unificata per attivare la checkbox e inizializzare la lista se vuota
    const toggleSection = (field: keyof CertificatoRegolareEsecuzione, list: DocItem[], setList: (l: DocItem[]) => void) => {
        const newValue = !formData[field];
        updateForm(field, newValue);
        
        // Se attivo e la lista è vuota, aggiungo la prima riga vuota
        if (newValue && list.length === 0) {
            setList([{ id: `init-${field}-${Date.now()}`, description: '', linkedOds: [] }]);
        }
    };

    return (
        <div className="space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3 mb-2 pb-2 border-b border-slate-100">
                <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center"><FileSignature size={20}/></div>
                <div><h3 className="text-base font-black text-slate-900 uppercase">Dati Preliminari C.R.E.</h3><p className="text-slate-500 text-[10px] font-medium">Informazioni tecniche e amministrative per il certificato (Art. 115 D.Lgs 36/2023).</p></div>
            </div>

            {/* SEZIONE 1: AMMINISTRATIVA & SICUREZZA */}
            <section>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2"><Scale size={12}/> Eventi Significativi</h4>
                <div className="grid grid-cols-1 gap-3">
                    <div className={`p-3 rounded-xl border transition-all ${formData.infortuni ? 'bg-red-50 border-red-200' : 'bg-white border-slate-200'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1"><input type="checkbox" disabled={isLocked} checked={formData.infortuni} onChange={e => updateForm('infortuni', e.target.checked)} className="w-4 h-4 text-red-600 rounded focus:ring-red-500"/><span className="font-bold text-slate-800 text-xs">Si sono verificati infortuni durante i lavori?</span></label>
                        {formData.infortuni && (<div className="pl-7 mt-2 animate-in fade-in"><p className="text-[9px] text-red-600 font-bold uppercase mb-1 flex items-center gap-1"><AlertTriangle size={10}/> Dettagli Obbligatori</p><textarea disabled={isLocked} rows={2} placeholder="Descrivi sinteticamente l'evento..." value={formData.descrizioneInfortuni || ''} onChange={e => updateForm('descrizioneInfortuni', e.target.value)} className="w-full bg-white border border-red-200 rounded-lg p-2 text-xs outline-none text-slate-700"/></div>)}
                    </div>
                    <div className={`p-3 rounded-xl border transition-all ${formData.riserveImpresa ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1"><input type="checkbox" disabled={isLocked} checked={formData.riserveImpresa} onChange={e => updateForm('riserveImpresa', e.target.checked)} className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"/><span className="font-bold text-slate-800 text-xs">Riserve apposte sul Registro di Contabilità?</span></label>
                        {formData.riserveImpresa && (<div className="pl-7 mt-2 animate-in fade-in"><p className="text-[9px] text-amber-700 font-bold uppercase mb-1 flex items-center gap-1"><AlertTriangle size={10}/> Dettagli Riserve</p><textarea disabled={isLocked} rows={2} placeholder="Dettagliare importo e fase..." value={formData.descrizioneRiserve || ''} onChange={e => updateForm('descrizioneRiserve', e.target.value)} className="w-full bg-white border border-amber-200 rounded-lg p-2 text-xs outline-none text-slate-700"/></div>)}
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                    <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500 uppercase">Posizione INPS</label><input type="text" disabled={isLocked} value={formData.posInps || ''} onChange={e => updateForm('posInps', e.target.value)} placeholder="Matr. / Sede" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold outline-none"/></div>
                    <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500 uppercase">Posizione INAIL</label><input type="text" disabled={isLocked} value={formData.posInail || ''} onChange={e => updateForm('posInail', e.target.value)} placeholder="Matr. / Sede" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold outline-none"/></div>
                    <div className="space-y-1"><label className="text-[10px] font-bold text-slate-500 uppercase">Cassa Edile</label><input type="text" disabled={isLocked} value={formData.cassaEdile || ''} onChange={e => updateForm('cassaEdile', e.target.value)} placeholder="Iscr. / Sede" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold outline-none"/></div>
                </div>
            </section>

            <hr className="border-slate-100"/>

            {/* SEZIONE 2: TECNICA */}
            <section>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2"><BookOpen size={12}/> Documentazione Tecnica</h4>
                <div className="space-y-3">
                    <div className={`p-3 rounded-xl border transition-all ${formData.asbuilt ? 'bg-indigo-50/30 border-indigo-200' : 'bg-slate-50 border-slate-100'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1">
                            <input type="checkbox" disabled={isLocked} checked={formData.asbuilt} onChange={() => toggleSection('asbuilt', asbuiltList, setAsbuiltList)} className="w-4 h-4 text-indigo-600 rounded"/>
                            <span className="font-bold text-slate-800 text-xs">Elaborati As-Built</span>
                        </label>
                        {formData.asbuilt && (<div className="pl-7 mt-1"><DocListBuilder title="Elaborato" items={asbuiltList} setItems={setAsbuiltList} availableOds={availableOds} placeholder="Es. Tav. 01 Pianta" locked={isLocked}/></div>)}
                    </div>
                    <div className={`p-3 rounded-xl border transition-all ${formData.dico ? 'bg-indigo-50/30 border-indigo-200' : 'bg-slate-50 border-slate-100'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1">
                            <input type="checkbox" disabled={isLocked} checked={formData.dico} onChange={() => toggleSection('dico', dicoList, setDicoList)} className="w-4 h-4 text-indigo-600 rounded"/>
                            <span className="font-bold text-slate-800 text-xs">Dichiarazioni di Conformità (Di.Co.)</span>
                        </label>
                        {formData.dico && (<div className="pl-7 mt-1"><DocListBuilder title="Certificazione" items={dicoList} setItems={setDicoList} availableOds={availableOds} placeholder="Es. Impianto Elettrico" locked={isLocked}/></div>)}
                    </div>
                    <div className={`p-3 rounded-xl border transition-all ${formData.posaOpera ? 'bg-indigo-50/30 border-indigo-200' : 'bg-slate-50 border-slate-100'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1">
                            <input type="checkbox" disabled={isLocked} checked={formData.posaOpera} onChange={() => toggleSection('posaOpera', posaList, setPosaList)} className="w-4 h-4 text-indigo-600 rounded"/>
                            <span className="font-bold text-slate-800 text-xs">Certificazioni Posa / Manuali</span>
                        </label>
                        {formData.posaOpera && (<div className="pl-7 mt-1"><DocListBuilder title="Documento" items={posaList} setItems={setPosaList} availableOds={availableOds} placeholder="Es. Manuale Caldaia" locked={isLocked}/></div>)}
                    </div>
                </div>
            </section>

            <hr className="border-slate-100"/>

            {/* SEZIONE 3: SOGGETTI ESECUTORI */}
            <section>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2"><HardHat size={12}/> Soggetti Esecutori</h4>
                <div className="space-y-3">
                    <div className={`p-3 rounded-xl border transition-all ${formData.subappalti ? 'bg-blue-50/30 border-blue-200' : 'bg-slate-50 border-slate-100'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1">
                            <input type="checkbox" disabled={isLocked} checked={formData.subappalti} onChange={() => toggleSection('subappalti', subappaltiList, setSubappaltiList)} className="w-4 h-4 text-blue-600 rounded"/>
                            <div className="flex flex-col">
                                <span className="font-bold text-slate-800 text-xs">Subappaltatori</span>
                                <span className="text-[9px] text-slate-400">Rif. Art. 119 D.Lgs. 36/2023</span>
                            </div>
                        </label>
                        {formData.subappalti && (<div className="pl-7 mt-1"><DocListBuilder title="Impresa" items={subappaltiList} setItems={setSubappaltiList} availableOds={availableOds} placeholder="Es. Impresa Elettrica Srl (Cat. OG11)" locked={isLocked}/></div>)}
                    </div>
                    
                    <div className={`p-3 rounded-xl border transition-all ${formData.subaffidamenti ? 'bg-emerald-50/30 border-emerald-200' : 'bg-slate-50 border-slate-100'}`}>
                        <label className="flex items-center gap-3 cursor-pointer mb-1">
                            <input type="checkbox" disabled={isLocked} checked={formData.subaffidamenti} onChange={() => toggleSection('subaffidamenti', subaffidamentiList, setSubaffidamentiList)} className="w-4 h-4 text-emerald-600 rounded"/>
                            <div className="flex flex-col">
                                <span className="font-bold text-slate-800 text-xs">Subaffidatari (Forniture/Servizi)</span>
                                <span className="text-[9px] text-slate-400">Rif. Art. 119 D.Lgs. 36/2023 (Cottimi/Noli)</span>
                            </div>
                        </label>
                        {formData.subaffidamenti && (<div className="pl-7 mt-1"><DocListBuilder title="Fornitore" items={subaffidamentiList} setItems={setSubaffidamentiList} availableOds={availableOds} placeholder="Es. Fornitura Calcestruzzi SpA" locked={isLocked}/></div>)}
                    </div>
                </div>
            </section>

            <hr className="border-slate-100"/>

            {/* SEZIONE 4: REGOLARITÀ CONTRIBUTIVA */}
            <section>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2"><FileCheck size={12}/> Regolarità contributiva Decreto Ministeriale n. 143 del 25 giugno 2021</h4>
                <div className={`p-3 rounded-xl border transition-all ${formData.congruitaManodopera ? 'bg-teal-50 border-teal-200' : 'bg-slate-50 border-slate-100'}`}>
                    <label className="flex items-center gap-3 cursor-pointer mb-1">
                        <input type="checkbox" disabled={isLocked} checked={formData.congruitaManodopera} onChange={e => updateForm('congruitaManodopera', e.target.checked)} className="w-4 h-4 text-teal-600 rounded focus:ring-teal-500"/>
                        <span className="font-bold text-slate-800 text-xs">Attestazione Congruità Manodopera (D.M. 143/2021) - Dato Obbligatorio</span>
                    </label>
                    {formData.congruitaManodopera && (
                        <div className="pl-7 mt-2 grid grid-cols-1 md:grid-cols-2 gap-3 animate-in fade-in">
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-teal-700 uppercase">Data Presentazione</label>
                                <input type="date" disabled={isLocked} value={formData.dataCongruita || ''} onChange={e => updateForm('dataCongruita', e.target.value)} className="w-full bg-white border border-teal-200 rounded-lg p-2 text-xs font-bold outline-none text-slate-700"/>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-teal-700 uppercase">Emesso dalla Cassa Edile/Edilcassa di</label>
                                <input type="text" disabled={isLocked} placeholder="Es. Milano (Provincia)" value={formData.enteCongruita || ''} onChange={e => updateForm('enteCongruita', e.target.value)} className="w-full bg-white border border-teal-200 rounded-lg p-2 text-xs font-bold outline-none text-slate-700"/>
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

export default Step1Preliminary;
