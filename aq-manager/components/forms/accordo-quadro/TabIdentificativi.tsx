
import React, { useState } from 'react';
import { AccordoQuadro } from '../../../types';
import { FileText, Lock, AlertTriangle, Clock, MapPin, Hash, Building2, ScrollText, BookOpen, Coins, FileSignature, CalendarDays, Percent, ShieldAlert, Scale, CheckCircle2, Calendar } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../constants';

// --- COMPONENTI UI BASE ---

const ModernInput = ({ label, value, onChange, type = "text", icon: Icon, required = false, readOnly = false, error = false, min, max, placeholder, step }: any) => {
    return (
        <div className="relative group w-full mb-6">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2 ml-1 flex items-center gap-2 tracking-wide">
                {label} {required && <span className="text-red-500">*</span>}
            </label>
            <div className={`
                flex items-center bg-white border-2 rounded-2xl overflow-hidden transition-all shadow-sm
                ${error ? 'border-red-300 bg-red-50/50' : 'border-slate-200 group-hover:border-blue-300'}
                ${readOnly ? 'opacity-70 cursor-not-allowed bg-slate-50' : 'focus-within:ring-4 focus-within:ring-blue-50 focus-within:border-blue-400'}
            `}>
                {Icon && (
                    <div className="pl-4 pr-2 text-slate-400 group-focus-within:text-blue-500 transition-colors">
                        <Icon size={20} />
                    </div>
                )}
                <input 
                    type={type} 
                    value={value !== undefined && value !== null ? value : ''} 
                    onChange={onChange} 
                    readOnly={readOnly}
                    min={min} max={max}
                    step={step}
                    placeholder={placeholder}
                    className={`
                        w-full bg-transparent p-4 outline-none text-lg font-bold text-slate-800 placeholder:text-slate-300
                        ${readOnly ? 'cursor-not-allowed' : ''}
                    `}
                />
            </div>
            {error && <div className="absolute right-4 top-10 text-red-500"><AlertTriangle size={18}/></div>}
        </div>
    );
};

const HeroInput = ({ value, onChange, readOnly }: any) => {
    return (
        <div className={`bg-gradient-to-br from-blue-50 to-indigo-50 p-8 rounded-3xl border border-blue-100 shadow-sm relative overflow-hidden group transition-all mb-8 ${readOnly ? 'opacity-90 grayscale-[0.2]' : 'focus-within:ring-4 focus-within:ring-blue-100'}`}>
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none"><FileText size={140}/></div>
            <label className="block text-sm font-black text-indigo-900 uppercase tracking-widest mb-4 flex items-center gap-2 relative z-10">
                <FileText size={16}/> Oggetto dell'Accordo Quadro
            </label>
            <textarea 
                readOnly={readOnly}
                value={value || ''} 
                onChange={onChange}
                rows={3}
                className={`w-full bg-white/60 backdrop-blur-sm border border-blue-200 rounded-2xl p-5 text-xl md:text-2xl font-bold text-slate-900 placeholder:text-indigo-200 outline-none resize-none relative z-10 transition-all shadow-inner leading-relaxed ${readOnly ? 'cursor-not-allowed' : 'focus:bg-white focus:border-blue-500 focus:ring-0'}`}
                placeholder="Inserisci la descrizione completa dell'intervento..."
            />
        </div>
    );
};

interface TabIdentificativiProps {
  formData: Partial<AccordoQuadro>;
  updateField: (field: string, value: any) => void;
  updateNested: (section: keyof AccordoQuadro, field: string, value: any) => void;
  activeTab: 'generali' | 'amministrativi'; 
}

const TabIdentificativi: React.FC<TabIdentificativiProps> = ({ formData, updateField, updateNested, activeTab }) => {
  const isLocked = !!formData.isConfigLocked;
  const [blockingModal, setBlockingModal] = useState<{ isOpen: boolean, msg: string, conflictItem: string } | null>(null);

  // LIMITI GLOBALI
  const GLOBAL_MIN_DATE = "2000-01-01";
  const GLOBAL_MAX_DATE = "2050-12-31";

  // DATI DATE ATTUALI
  const dataIndizione = formData.datiAmministrativi?.dataDeterminaIndizione;
  const dataAggiudicazione = formData.datiAmministrativi?.dataDeterminaAggiudicazione;
  const dataContratto = formData.datiAmministrativi?.dataContratto;

  const maxIndizione = dataAggiudicazione || GLOBAL_MAX_DATE;
  const minAggiudicazione = dataIndizione || GLOBAL_MIN_DATE;
  const maxAggiudicazione = dataContratto || GLOBAL_MAX_DATE; 
  const minContratto = dataAggiudicazione || GLOBAL_MIN_DATE;

  // CATEGORIE SOA BUTTONS (Logica Multipla)
  const soaCategories = [
      { id: 'OG1', label: 'OG1', sub: 'Edifici' },
      { id: 'OG11', label: 'OG11', sub: 'Impianti' },
      { id: 'OS6', label: 'OS6', sub: 'Finiture' }
  ];

  const handleCategoryToggle = (catId: string) => {
      if (isLocked) return;
      const currentCats = Array.isArray(formData.datiAmministrativi?.categoriaSOA) ? formData.datiAmministrativi?.categoriaSOA : [];
      const newCats = currentCats.includes(catId) 
          ? currentCats.filter(c => c !== catId) 
          : [...currentCats, catId];
      updateNested('datiAmministrativi', 'categoriaSOA', newCats);
  };

  // --- LOGICA ANTICIPAZIONE ---
  const importoContrattuale = formData.quadroEconomico?.importoContrattuale || 0;
  const hasImporto = importoContrattuale > 0;
  const importoAnticipazione = formData.datiAmministrativi?.importoAnticipazione || 0;
  const currentPercent = hasImporto && importoAnticipazione > 0 ? (importoAnticipazione / importoContrattuale) * 100 : 0;
  const handlePercentChange = (percent: number) => {
      const calculatedAmount = (importoContrattuale * percent) / 100;
      updateNested('datiAmministrativi', 'importoAnticipazione', parseFloat(calculatedAmount.toFixed(2)));
  };

  // --- LOGICA MODIFICA DURATA (PROTEZIONE SAL) ---
  const handleDurationChange = (newMonthsStr: string) => {
      const newMonths = parseInt(newMonthsStr) || 0;
      
      // Controllo se esistono SAL che cadrebbero "fuori" dal nuovo contratto ridotto
      if (formData.sals && formData.sals.length > 0 && formData.dataConsegna) {
          const lastSal = [...formData.sals].sort((a, b) => new Date(b.dataRiferimento).getTime() - new Date(a.dataRiferimento).getTime())[0];
          const startDate = new Date(formData.dataConsegna);
          const lastSalDate = new Date(lastSal.dataRiferimento);
          
          // Calcola la scadenza teorica con la nuova durata
          const newEndDate = new Date(startDate);
          
          // Use only months if days are cleared (which they will be)
          // Defaulting to 30 days/month approx for this check
          const totalDays = (newMonths * 30);
          newEndDate.setDate(newEndDate.getDate() + totalDays);

          if (newEndDate < lastSalDate) {
              setBlockingModal({
                  isOpen: true,
                  msg: `Non puoi ridurre la durata a ${newMonths} mesi. L'ultimo SAL contabilizzato (n.${lastSal.numero}) ha data ${formatDate(lastSal.dataRiferimento)}, che cadrebbe fuori dal periodo contrattuale.`,
                  conflictItem: `SAL n.${lastSal.numero} del ${formatDate(lastSal.dataRiferimento)}`
              });
              return;
          }
      }

      updateField('durataMesi', newMonths);
      // Removed updateField('durataGiorni', 0) to avoid state update race condition
  };

  const handleSafeDateChange = (field: string, newValue: string) => {
      if (!newValue) {
          updateNested('datiAmministrativi', field, newValue);
          return;
      }

      const targetDate = new Date(newValue);
      
      if (targetDate.getFullYear() < 2000 || targetDate.getFullYear() > 2100) {
          setBlockingModal({
              isOpen: true,
              msg: `L'anno inserito (${targetDate.getFullYear()}) non è valido.`,
              conflictItem: "Errore di Digitazione"
          });
          return;
      }

      let conflictItem: { label: string, date: Date } | null = null;

      if (formData.eventi && formData.eventi.length > 0) {
          const firstEvent = [...formData.eventi].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())[0];
          
          // ECCEZIONE: Se stiamo inserendo la data del contratto e il primo evento è una CONSEGNA,
          // permettiamo che la data del contratto sia successiva (Consegna sotto riserva di legge).
          const isEccezioneRiserva = field === 'dataContratto' && firstEvent.tipo === 'Verbale di Consegna';
          
          if (targetDate > new Date(firstEvent.data) && !isEccezioneRiserva) {
              conflictItem = { label: `${firstEvent.tipo} del ${formatDate(firstEvent.data)}`, date: new Date(firstEvent.data) };
          }
      }

      if (formData.ods && formData.ods.length > 0) {
          const firstOds = [...formData.ods]
              .filter(o => o.numero > 0)
              .sort((a, b) => new Date(a.dataEmissione).getTime() - new Date(b.dataEmissione).getTime())[0];
          
          if (firstOds) {
              const odsDate = new Date(firstOds.dataEmissione);
              if (targetDate > odsDate) {
                  if (!conflictItem || odsDate < conflictItem.date) {
                      conflictItem = { label: `OdS n.${firstOds.numero} del ${formatDate(firstOds.dataEmissione)}`, date: odsDate };
                  }
              }
          }
      }

      if (conflictItem) {
          setBlockingModal({
              isOpen: true,
              msg: `Non puoi posticipare la data amministrativa (Contratto/Aggiudicazione) in una data successiva all'avvio operativo del cantiere.`,
              conflictItem: conflictItem.label
          });
          return;
      }

      updateNested('datiAmministrativi', field, newValue);
  };

  // --- RENDER UNIFICATO (EDITABLE & READONLY) ---
  return (
    <div className="animate-in fade-in duration-300 pb-16">
        
        {activeTab === 'generali' && (
            <div>
                <HeroInput 
                    value={formData.oggetto} 
                    onChange={(e: any) => updateField('oggetto', e.target.value)} 
                    readOnly={isLocked} 
                />

                <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                    <div className="md:col-span-8 flex flex-col gap-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <ModernInput 
                                label="Codice CUP" 
                                icon={Hash}
                                value={formData.cup} 
                                onChange={(e: any) => updateField('cup', e.target.value)} 
                                placeholder="Es. J12..." 
                                readOnly={isLocked}
                            />
                            <ModernInput 
                                label="Luogo di Esecuzione" 
                                icon={MapPin}
                                required
                                value={formData.luogoEsecuzione} 
                                onChange={(e: any) => updateField('luogoEsecuzione', e.target.value)} 
                                placeholder="Città, Località o Indirizzo" 
                                readOnly={isLocked}
                            />
                        </div>
                    </div>

                    <div className="md:col-span-4 bg-white border border-slate-200 rounded-3xl p-6 flex flex-col justify-between shadow-sm">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-4 flex items-center gap-2 tracking-wide">
                            <Building2 size={16}/> Categorie SOA
                        </label>
                        <div className="grid grid-cols-3 gap-3 h-full">
                            {soaCategories.map((cat) => {
                                const isSelected = Array.isArray(formData.datiAmministrativi?.categoriaSOA) && formData.datiAmministrativi?.categoriaSOA?.includes(cat.id);
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        disabled={isLocked}
                                        onClick={() => handleCategoryToggle(cat.id)}
                                        className={`
                                            flex flex-col items-center justify-center rounded-2xl border-2 transition-all relative overflow-hidden group py-3
                                            ${isSelected 
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-100 ring-offset-2 transform scale-[1.02]' 
                                                : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-blue-300 hover:bg-blue-50'}
                                            ${isLocked ? 'opacity-60 cursor-not-allowed hover:bg-slate-50 hover:border-slate-200 transform-none' : ''}
                                        `}
                                    >
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-sm font-black leading-none">{cat.label}</span>
                                            {isSelected && <CheckCircle2 size={12} className="stroke-[3px]"/>}
                                        </div>
                                        <span className={`text-[10px] font-bold uppercase leading-none mt-1.5 ${isSelected ? 'text-blue-100' : 'text-slate-300 group-hover:text-blue-400'}`}>
                                            {cat.sub}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className={`rounded-3xl p-8 border relative overflow-hidden mt-8 bg-gradient-to-r from-slate-50 to-blue-50/30 border-slate-200`}>
                    <div className="flex justify-between items-center mb-8 relative z-10">
                        <label className="text-sm font-black text-slate-700 uppercase tracking-wide flex items-center gap-3">
                            <Clock size={20} className="text-blue-500"/> Durata Contrattuale
                        </label>
                        <div className={`flex items-center gap-2 bg-white border-2 border-blue-100 rounded-xl px-4 py-2 shadow-sm transition-all ${!isLocked ? 'focus-within:ring-4 focus-within:ring-blue-100 focus-within:border-blue-300' : 'opacity-70'}`}>
                            <input 
                                type="number" 
                                min="1"
                                disabled={isLocked}
                                value={formData.durataMesi || ''}
                                onChange={(e) => handleDurationChange(e.target.value)}
                                className="text-2xl font-black text-blue-700 text-right w-24 outline-none bg-transparent placeholder:text-blue-200"
                                placeholder="0"
                            />
                            <span className="text-xs text-slate-400 font-bold uppercase pt-1">Mesi</span>
                        </div>
                    </div>

                    <div className="relative z-10 px-2">
                        <input 
                            type="range" 
                            min="1" 
                            max="48" 
                            step="1"
                            disabled={isLocked}
                            value={formData.durataMesi || 12} 
                            onChange={e => handleDurationChange(e.target.value)}
                            className={`w-full h-4 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600 hover:accent-blue-500 transition-all ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                        <div className="flex justify-between text-xs font-bold text-slate-400 uppercase mt-3">
                            <span>1 Mese</span>
                            <span>24 Mesi</span>
                            <span>48 Mesi (Max Legge)</span>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {activeTab === 'amministrativi' && (
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 relative">
                    <div className="hidden md:block absolute left-1/2 top-12 bottom-12 w-px bg-slate-200 -translate-x-1/2 border-l-2 border-dashed border-slate-300"></div>

                    <div className="space-y-4">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">1</div>
                            <h4 className="text-sm font-black uppercase text-indigo-900 tracking-wide">Fase Indizione</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <ModernInput 
                                label="N. Determina" 
                                icon={FileSignature}
                                value={formData.datiAmministrativi?.determinaIndizione} 
                                onChange={(e: any) => updateNested('datiAmministrativi', 'determinaIndizione', e.target.value)} 
                                placeholder="n. xxx"
                                readOnly={isLocked}
                            />
                            <ModernInput 
                                label="Data Atto" 
                                icon={Calendar}
                                type="date"
                                value={formData.datiAmministrativi?.dataDeterminaIndizione} 
                                onChange={(e: any) => updateNested('datiAmministrativi', 'dataDeterminaIndizione', e.target.value)} 
                                min={GLOBAL_MIN_DATE} max={maxIndizione}
                                error={!!(dataIndizione && dataAggiudicazione && dataIndizione > dataAggiudicazione)}
                                readOnly={isLocked}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">2</div>
                            <h4 className="text-sm font-black uppercase text-indigo-900 tracking-wide">Fase Aggiudicazione</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <ModernInput 
                                label="N. Determina" 
                                icon={FileSignature}
                                required
                                value={formData.datiAmministrativi?.determinaAggiudicazione} 
                                onChange={(e: any) => updateNested('datiAmministrativi', 'determinaAggiudicazione', e.target.value)} 
                                placeholder="n. xxx"
                                readOnly={isLocked}
                            />
                            <ModernInput 
                                label="Data Atto" 
                                icon={Calendar}
                                type="date"
                                required
                                value={formData.datiAmministrativi?.dataDeterminaAggiudicazione} 
                                onChange={(e: any) => handleSafeDateChange('dataDeterminaAggiudicazione', e.target.value)} 
                                min={minAggiudicazione} max={maxAggiudicazione}
                                error={!!(dataAggiudicazione && dataIndizione && dataAggiudicazione < dataIndizione)}
                                readOnly={isLocked}
                            />
                        </div>
                    </div>
                </div>

                <div className="bg-slate-50 rounded-[2rem] p-8 border border-slate-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="lg:col-span-1">
                        <ModernInput 
                            label="Contratto (Rep. N.)" 
                            icon={ScrollText}
                            value={formData.datiAmministrativi?.numeroContratto} 
                            onChange={(e: any) => updateNested('datiAmministrativi', 'numeroContratto', e.target.value)} 
                            readOnly={isLocked}
                        />
                    </div>
                    <div className="lg:col-span-1">
                        <ModernInput 
                            label="Data Stipula" 
                            icon={CalendarDays}
                            type="date"
                            value={formData.datiAmministrativi?.dataContratto} 
                            onChange={(e: any) => handleSafeDateChange('dataContratto', e.target.value)} 
                            min={minContratto}
                            readOnly={isLocked}
                        />
                    </div>
                    <div className="lg:col-span-1">
                        <ModernInput 
                            label="Prezzario Rif." 
                            icon={BookOpen}
                            required
                            value={formData.datiAmministrativi?.prezzarioContrattuale} 
                            onChange={(e: any) => updateNested('datiAmministrativi', 'prezzarioContrattuale', e.target.value)} 
                            placeholder="Es. Regione 2024"
                            readOnly={isLocked}
                        />
                    </div>
                    <div className="lg:col-span-1">
                        <ModernInput 
                            label="Ribasso Asta (%)" 
                            icon={Percent}
                            type="number"
                            step="0.001"
                            required
                            value={formData.datiAmministrativi?.ribassoAsta} 
                            onChange={(e: any) => updateNested('datiAmministrativi', 'ribassoAsta', parseFloat(e.target.value))} 
                            placeholder="Es. 15.50"
                            readOnly={isLocked}
                        />
                    </div>
                </div>

                <div className="p-6 rounded-[2rem] border transition-colors bg-orange-50 border-orange-100">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center">
                            <Scale size={20}/>
                        </div>
                        <h4 className="text-sm font-black text-slate-800 uppercase tracking-wide">Soglia Emissione SAL</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <ModernInput 
                            label="Importo Minimo Netto" 
                            icon={Coins}
                            type="number"
                            step="1000"
                            value={formData.datiAmministrativi?.importoMinimoSal} 
                            onChange={(e: any) => updateNested('datiAmministrativi', 'importoMinimoSal', parseFloat(e.target.value))} 
                            placeholder="0.00"
                            readOnly={isLocked}
                        />
                        <ModernInput 
                            label="Rif. Articolo Capitolato" 
                            icon={FileText}
                            value={formData.datiAmministrativi?.rifArticoloSal} 
                            onChange={(e: any) => updateNested('datiAmministrativi', 'rifArticoloSal', e.target.value)} 
                            placeholder="Es. Art. 24 del C.S.A."
                            readOnly={isLocked}
                        />
                    </div>
                </div>

                <div className={`p-6 rounded-[2rem] border transition-colors ${formData.datiAmministrativi?.anticipazioneErogata ? 'bg-indigo-50/50 border-indigo-200' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-center justify-between mb-6">
                        <label className="flex items-center gap-4 cursor-pointer">
                            <input 
                                type="checkbox" 
                                disabled={isLocked}
                                checked={formData.datiAmministrativi?.anticipazioneErogata} 
                                onChange={e => updateNested('datiAmministrativi', 'anticipazioneErogata', e.target.checked)}
                                className="w-6 h-6 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 disabled:opacity-50"
                            />
                            <span className="text-sm font-black text-indigo-900 uppercase tracking-wide">Erogazione Anticipazione</span>
                        </label>
                    </div>
                    
                    {formData.datiAmministrativi?.anticipazioneErogata && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="relative">
                                    <label className="block text-xs font-bold text-indigo-400 uppercase mb-2">Percentuale</label>
                                    <div className="relative">
                                        <input 
                                            type="number" 
                                            step="0.1"
                                            readOnly={isLocked}
                                            value={currentPercent > 0 ? parseFloat(currentPercent.toFixed(2)) : ''}
                                            onChange={e => handlePercentChange(parseFloat(e.target.value) || 0)}
                                            className={`w-full border-2 border-indigo-200 rounded-2xl p-4 pr-10 font-bold text-xl text-slate-800 focus:ring-4 focus:ring-indigo-100 outline-none ${isLocked ? 'bg-slate-50 cursor-not-allowed opacity-70' : ''}`}
                                            placeholder="20"
                                        />
                                        <Percent className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18}/>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-indigo-400 uppercase mb-2">Importo (€)</label>
                                    <input 
                                        type="number" 
                                        step="0.01"
                                        readOnly={isLocked}
                                        value={importoAnticipazione === 0 ? '' : importoAnticipazione} 
                                        onChange={e => updateNested('datiAmministrativi', 'importoAnticipazione', parseFloat(e.target.value) || 0)} 
                                        className={`w-full border-2 border-indigo-200 rounded-2xl p-4 font-black text-xl text-slate-800 focus:ring-4 focus:ring-indigo-100 outline-none bg-white ${isLocked ? 'bg-slate-50 cursor-not-allowed opacity-70' : ''}`}
                                        placeholder="0,00"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <ModernInput 
                                    label="Det. Erogazione" 
                                    icon={Coins}
                                    value={formData.datiAmministrativi?.determinaAnticipazione} 
                                    onChange={(e: any) => updateNested('datiAmministrativi', 'determinaAnticipazione', e.target.value)} 
                                    readOnly={isLocked}
                                />
                                <ModernInput 
                                    label="Data Erogazione" 
                                    icon={Calendar}
                                    type="date"
                                    value={formData.datiAmministrativi?.dataDeterminaAnticipazione} 
                                    onChange={(e: any) => updateNested('datiAmministrativi', 'dataDeterminaAnticipazione', e.target.value)} 
                                    readOnly={isLocked}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* MODALE DI BLOCCO INCONGRUENZA */}
        {blockingModal && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setBlockingModal(null)}></div>
                <div className="bg-white w-full max-w-md rounded-[2rem] p-8 relative z-10 border-4 border-red-100 shadow-2xl animate-in zoom-in-95">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 rounded-2xl bg-red-100 text-red-600">
                            <ShieldAlert size={28}/>
                        </div>
                        <h3 className="text-xl font-black uppercase tracking-tight text-red-800">
                            Modifica Impossibile
                        </h3>
                    </div>
                    
                    <p className="text-sm text-slate-600 font-medium mb-4 leading-relaxed">
                        {blockingModal.msg}
                    </p>

                    <div className="bg-slate-50 rounded-xl p-4 mb-6 border border-slate-200">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Conflitto Rilevato:</p>
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-white p-3 rounded-lg border border-slate-100 shadow-sm">
                            <Lock size={14} className="text-red-400"/> {blockingModal.conflictItem}
                        </div>
                        {blockingModal.conflictItem !== "Errore di Digitazione" && (
                            <p className="text-[10px] text-slate-400 mt-2 italic">Devi prima annullare i documenti successivi per procedere con questa modifica.</p>
                        )}
                    </div>

                    <button onClick={() => setBlockingModal(null)} className="w-full py-4 bg-slate-100 font-bold rounded-xl hover:bg-slate-200 transition-colors uppercase text-xs tracking-wider text-slate-600">
                        Ho capito
                    </button>
                </div>
            </div>
        )}
    </div>
  );
};

export default TabIdentificativi;
