
import React from 'react';
import { UserCheck, HardHat, AlertTriangle, UserPlus, Info, ShieldAlert, Users, Shield, Glasses, User, Briefcase } from 'lucide-react';
import { AccordoQuadro } from '../../../types';

// --- COMPONENTI UI BASE ---

const IconInput = ({ icon: Icon, value, onChange, required, placeholder, readOnly = false }: any) => {
    const baseClass = "w-full rounded-2xl p-4 pl-12 text-lg text-slate-900 transition-all outline-none shadow-sm";
    const statusClass = (required && (!value || value.toString().trim() === ''))
      ? "border-red-300 bg-red-50 focus:ring-4 focus:ring-red-100 placeholder:text-red-300 border-2" 
      : (readOnly 
          ? "border-slate-200 bg-slate-50 opacity-70 cursor-not-allowed border-2" 
          : "border-purple-200 bg-white focus:ring-4 focus:ring-purple-100 focus:border-purple-400 border-2 hover:border-purple-300");

    return (
        <div className="relative group">
            <div className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${readOnly ? 'text-slate-400' : 'text-purple-300 group-focus-within:text-purple-500'}`}>
                <Icon size={24} />
            </div>
            <input 
                type="text" 
                value={value || ''} 
                onChange={onChange}
                readOnly={readOnly}
                className={`${baseClass} ${statusClass}`}
                placeholder={placeholder}
            />
        </div>
    );
};

interface TabSoggettiProps {
  formData: Partial<AccordoQuadro>;
  updateNested: (section: keyof AccordoQuadro, field: string, value: any) => void;
  updateHeaderConfig: (field: string, value: any) => void;
}

const TabSoggetti: React.FC<TabSoggettiProps> = ({ formData, updateNested }) => {
  const isLocked = !!formData.isConfigLocked;

  // --- RENDER VIEW UNIFICATA (EDIT & LOCKED) ---

  const EditableLabel = ({ label, required = false }: { label: string, required?: boolean }) => (
      <label className={`block text-xs font-bold uppercase mb-2 flex items-center gap-1.5 ${isLocked ? 'text-slate-400' : 'text-purple-400'}`}>
          {label} {required && <span className="text-red-500 text-xl leading-none">*</span>}
      </label>
  );

  const renderDynamicFields = (
    roleTitle: string, 
    fieldPrefix: 'direttoreOperativo' | 'ispettoreCantiere', 
    count: number,
    toggleField: string
  ) => {
    const fields = [];
    let activeFields = 1;
    for(let i=1; i<=5; i++) {
        if (formData.ufficioDL?.[`${fieldPrefix}${i}` as keyof typeof formData.ufficioDL]) activeFields = i;
    }
    const visibleCount = Math.min(activeFields + (activeFields < 5 && formData.ufficioDL?.[`${fieldPrefix}${activeFields}` as keyof typeof formData.ufficioDL] ? 1 : 0), 5);

    // Se bloccato, mostra solo i campi che hanno un valore
    const limit = isLocked ? activeFields : visibleCount;

    for (let i = 1; i <= limit; i++) {
        const fieldName = `${fieldPrefix}${i}`;
        const value = formData.ufficioDL?.[fieldName as keyof typeof formData.ufficioDL];

        // Se bloccato e vuoto, salta (caso limite)
        if (isLocked && !value) continue;

        fields.push(
            <div key={i} className="flex gap-4 animate-in fade-in mb-4">
                <div className="flex-1">
                     <label className={`block text-xs font-bold uppercase mb-2 ${isLocked ? 'text-slate-400' : 'text-purple-400'}`}>{roleTitle} {i}</label>
                     <div className="relative">
                        <input 
                            type="text" 
                            placeholder="Nome e Cognome" 
                            value={value as string || ''} 
                            onChange={e => updateNested('ufficioDL', fieldName, e.target.value)} 
                            readOnly={isLocked}
                            className={`w-full bg-white border-2 rounded-xl p-3 pl-10 text-base outline-none shadow-sm ${isLocked ? 'border-slate-200 bg-slate-50 cursor-not-allowed opacity-70' : 'border-purple-200 focus:ring-4 focus:ring-purple-100'}`}
                        />
                        <User size={18} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isLocked ? 'text-slate-300' : 'text-purple-300'}`}/>
                     </div>
                </div>
                {!isLocked && i === visibleCount && i < 5 && value && (
                    <div className="flex items-end pb-1.5">
                        <span className="text-purple-400 text-xs font-bold flex items-center gap-1 cursor-pointer hover:underline"><UserPlus size={16}/> Aggiungi</span>
                    </div>
                )}
            </div>
        );
    }
    return fields;
  };

  const importoContrattuale = formData.quadroEconomico?.importoContrattuale || 0;
  const isOverThreshold = importoContrattuale >= 1000000;
  const isComplex = formData.datiAmministrativi?.isLavoriComplessi;
  const isCulture = formData.datiAmministrativi?.isBeniCulturali;
  const isBim = formData.datiAmministrativi?.isBimRequired;
  const isCoincidenceForbidden = isOverThreshold || isComplex || isCulture || isBim;
  
  let forbiddenReason = "";
  if (isOverThreshold) forbiddenReason = "Importo AQ superiore a 1 Milione di Euro";
  else if (isComplex) forbiddenReason = "Lavori di particolare complessità";
  else if (isCulture) forbiddenReason = "Lavori su Beni Culturali";
  else if (isBim) forbiddenReason = "Intervento gestito in BIM";

  return (
    <div className="animate-in fade-in duration-300 pb-16">
        <div className="space-y-10">
            {/* A. Stazione Appaltante */}
            <div className={`bg-indigo-50/30 p-8 rounded-[2.5rem] border border-indigo-100 shadow-sm`}>
                <div className="flex items-center gap-3 mb-6 text-indigo-800">
                    <Briefcase size={24}/>
                    <h3 className="text-2xl font-black uppercase tracking-tight">Stazione Appaltante</h3>
                </div>
                <EditableLabel label="Denominazione Ente" required/>
                <IconInput 
                    icon={Briefcase}
                    required 
                    readOnly={isLocked}
                    value={formData.stazioneAppaltante?.ente} 
                    onChange={(e: any) => updateNested('stazioneAppaltante', 'ente', e.target.value)} 
                    placeholder="Es. Comune di..."
                />
            </div>

            {/* B. Responsabile Unico (RUP) */}
            <div className={`bg-purple-50/30 p-8 rounded-[2.5rem] border border-purple-100 shadow-sm`}>
                <div className="flex items-center gap-3 mb-6 text-purple-800">
                    <UserCheck size={24}/>
                    <h3 className="text-2xl font-black uppercase tracking-tight">Responsabile Unico (RUP)</h3>
                </div>
                <EditableLabel label="Nome e Cognome RUP" required/>
                <IconInput 
                    icon={UserCheck}
                    required 
                    readOnly={isLocked}
                    value={formData.stazioneAppaltante?.rup} 
                    onChange={(e: any) => updateNested('stazioneAppaltante', 'rup', e.target.value)} 
                />
                <p className="text-xs text-purple-400 mt-2 font-medium ml-1">Figura obbligatoria ex Art. 15 D.Lgs 36/2023</p>
            </div>

            {/* C. Ufficio Direzione Lavori */}
            <div className={`bg-purple-50/50 p-8 rounded-[2.5rem] border border-purple-100 shadow-sm space-y-8`}>
                <div className="flex items-center gap-3 mb-2 text-purple-800">
                    <HardHat size={24}/>
                    <h3 className="text-2xl font-black uppercase tracking-tight">Ufficio Direzione Lavori</h3>
                </div>

                <div>
                    <EditableLabel label="Direttore dei Lavori (DL) (Facoltativo)"/>
                    <IconInput 
                        icon={HardHat}
                        readOnly={isLocked}
                        value={formData.ufficioDL?.direttoreLavori} 
                        onChange={(e: any) => updateNested('ufficioDL', 'direttoreLavori', e.target.value)} 
                        placeholder={isCoincidenceForbidden ? "Nomina Obbligatoria (Incompatibilità RUP)" : "Se vuoto, coincide con il RUP"}
                    />
                    
                    {!formData.ufficioDL?.direttoreLavori && (
                        <div className={`mt-4 bg-white p-5 rounded-2xl border border-purple-200 shadow-sm animate-in fade-in slide-in-from-top-2 ${isLocked ? 'opacity-70' : ''}`}>
                            <p className="text-xs font-black text-purple-800 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <AlertTriangle size={14}/> Verifica Incompatibilità RUP
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <label className="flex items-center gap-3 cursor-pointer group">
                                    <input 
                                        type="checkbox" 
                                        disabled={isLocked}
                                        checked={formData.datiAmministrativi?.isLavoriComplessi} 
                                        onChange={e => updateNested('datiAmministrativi', 'isLavoriComplessi', e.target.checked)}
                                        className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500 border-purple-300 disabled:opacity-50"
                                    />
                                    <span className="text-xs font-bold text-slate-600 group-hover:text-purple-700">Lavori Complessi (All. I.1)</span>
                                </label>
                                <label className="flex items-center gap-3 cursor-pointer group">
                                    <input 
                                        type="checkbox" 
                                        disabled={isLocked}
                                        checked={formData.datiAmministrativi?.isBeniCulturali} 
                                        onChange={e => updateNested('datiAmministrativi', 'isBeniCulturali', e.target.checked)}
                                        className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500 border-purple-300 disabled:opacity-50"
                                    />
                                    <span className="text-xs font-bold text-slate-600 group-hover:text-purple-700">Beni Culturali (Tit. IV)</span>
                                </label>
                                <label className="flex items-center gap-3 cursor-pointer group">
                                    <input 
                                        type="checkbox" 
                                        disabled={isLocked}
                                        checked={formData.datiAmministrativi?.isBimRequired} 
                                        onChange={e => updateNested('datiAmministrativi', 'isBimRequired', e.target.checked)}
                                        className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500 border-purple-300 disabled:opacity-50"
                                    />
                                    <span className="text-xs font-bold text-slate-600 group-hover:text-purple-700">Gestione BIM</span>
                                </label>
                            </div>
                        </div>
                    )}

                    {!formData.ufficioDL?.direttoreLavori && (
                        <div className={`mt-4 p-4 rounded-2xl flex items-start gap-3 border animate-in fade-in ${isCoincidenceForbidden ? 'bg-red-50 border-red-100 text-red-800' : 'bg-purple-100/50 border-purple-200 text-purple-800'}`}>
                            {isCoincidenceForbidden ? (
                                <>
                                    <ShieldAlert size={24} className="shrink-0 mt-0.5 text-red-600"/>
                                    <div>
                                        <p className="text-xs font-black uppercase mb-1">Incompatibilità Rilevata</p>
                                        <p className="text-xs leading-relaxed font-medium">
                                            Il RUP <strong>non può</strong> assumere il ruolo di Direttore Lavori.<br/>
                                            <strong>Motivo:</strong> {forbiddenReason}.<br/>
                                            Nomina un Direttore Lavori distinto.
                                        </p>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <Info size={20} className="shrink-0 mt-0.5 text-purple-600"/>
                                    <p className="text-xs font-medium leading-relaxed">
                                        Ruolo assunto dal RUP ai sensi dell'<strong>Art. 6, co. 2, All. I.2 del D.Lgs. 36/2023</strong>.
                                    </p>
                                </>
                            )}
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-6 border-t border-purple-200">
                    <div>
                        <div className="flex items-center gap-3 mb-6 p-3 rounded-xl border border-transparent">
                            <input 
                                type="checkbox" 
                                disabled={isLocked}
                                checked={formData.ufficioDL?.hasDirettoreOperativo} 
                                onChange={e => updateNested('ufficioDL', 'hasDirettoreOperativo', e.target.checked)} 
                                className="w-6 h-6 rounded text-purple-600 focus:ring-purple-500 disabled:opacity-50"
                            />
                            <label className="text-xs font-black text-purple-800 uppercase tracking-wide">Nomina Direttori Operativi</label>
                        </div>
                        {formData.ufficioDL?.hasDirettoreOperativo && (
                            <div className="space-y-4 pl-3 border-l-2 border-purple-200">
                                {renderDynamicFields('Direttore Operativo', 'direttoreOperativo', 5, 'hasDirettoreOperativo')}
                            </div>
                        )}
                    </div>

                    <div>
                        <div className="flex items-center gap-3 mb-6 p-3 rounded-xl border border-transparent">
                            <input 
                                type="checkbox" 
                                disabled={isLocked}
                                checked={formData.ufficioDL?.hasIspettoreCantiere} 
                                onChange={e => updateNested('ufficioDL', 'hasIspettoreCantiere', e.target.checked)} 
                                className="w-6 h-6 rounded text-purple-600 focus:ring-purple-500 disabled:opacity-50"
                            />
                            <label className="text-xs font-black text-purple-800 uppercase tracking-wide">Nomina Ispettori di Cantiere</label>
                        </div>
                        {formData.ufficioDL?.hasIspettoreCantiere && (
                            <div className="space-y-4 pl-3 border-l-2 border-purple-200">
                                {renderDynamicFields('Ispettore Cantiere', 'ispettoreCantiere', 5, 'hasIspettoreCantiere')}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* D. Sicurezza */}
            <div className={`bg-orange-50/50 p-8 rounded-[2.5rem] border border-orange-100 shadow-sm`}>
                <div className="flex items-center gap-3 mb-6 text-orange-800">
                    <AlertTriangle size={24}/>
                    <h3 className="text-xl font-black uppercase tracking-tight">SICUREZZA</h3>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                    <div>
                        <div className="flex items-center gap-3 mb-4">
                            <input 
                                type="checkbox" 
                                disabled={isLocked}
                                checked={formData.sicurezza?.hasCse} 
                                onChange={e => updateNested('sicurezza', 'hasCse', e.target.checked)} 
                                className="w-5 h-5 rounded text-orange-600 bg-white disabled:opacity-50"
                            />
                            <label className="text-xs font-bold text-orange-700 uppercase">Nomina Coord. Esecuzione (CSE)</label>
                        </div>

                        {formData.sicurezza?.hasCse && (
                            <div className="animate-in fade-in relative">
                                <EditableLabel label="Nome e Cognome CSE"/>
                                <div className="relative">
                                    <input 
                                        type="text" 
                                        readOnly={isLocked}
                                        value={formData.sicurezza?.cse} 
                                        onChange={e => updateNested('sicurezza', 'cse', e.target.value)} 
                                        className={`w-full bg-white border-2 rounded-2xl p-4 pl-12 text-base font-bold outline-none shadow-sm ${isLocked ? 'border-slate-200 bg-slate-50 cursor-not-allowed opacity-70' : 'border-orange-200 focus:ring-4 focus:ring-orange-100'}`}
                                    />
                                    <Shield size={20} className={`absolute left-4 top-1/2 -translate-y-1/2 ${isLocked ? 'text-slate-300' : 'text-orange-300'}`}/>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};

export default TabSoggetti;
