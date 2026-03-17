
import React, { useState, useEffect } from 'react';
import { Hourglass, Calendar, FileText, Lock, ArrowRight } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, TipoVerbale, EventoCantiere, StatoDocumento, StatoVariante } from '../../../../../types';
import { formatDate } from '../../../../../constants';
import WizardModal from '../WizardModal';
import { GeminiService } from '../../../../../services/geminiService';
import { DateUtils } from '../../../../../services/documentService';

interface ActionProrogaProps {
  aq: AccordoQuadro;
  onGenerate: (content: string, data: any) => void;
  onSaveDraft: (data: any) => void;
  draftEvent?: EventoCantiere | null;
}

const ActionProroga: React.FC<ActionProrogaProps> = ({ aq, onGenerate, onSaveDraft, draftEvent }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Stati
  const [date, setDate] = useState('');
  const [days, setDays] = useState(0);
  const [motivazioniCustom, setMotivazioniCustom] = useState('');

  // Contatori
  const prorogaCount = aq.eventi?.filter(e => e.tipo === TipoVerbale.PROROGA).length || 0;
  const currentNumber = draftEvent?.numero || (prorogaCount + 1);
  const totalProrogaDays = aq.giorniProrogaTotali || 0;
  
  // Calcolo Scadenza REALE
  const calculateRealExpiration = () => {
      if (!aq.dataConsegna) return aq.dataScadenzaTeorica || '';
      
      // CORREZIONE: Priorità ai Mesi
      const daysDuration = (aq.durataMesi && aq.durataMesi > 0) 
          ? (aq.durataMesi * 30) 
          : (aq.durataGiorni || 0);
      
      const start = new Date(aq.dataConsegna);
      
      // Base End
      const end = new Date(start);
      end.setDate(end.getDate() + daysDuration);
      
      // Add Adjustments
      const suspensionDays = aq.giorniSospensioneTotali || 0;
      const extensionDays = aq.giorniProrogaTotali || 0;
      const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
      const variantDays = approvedVariants.reduce((acc, v) => acc + (v.impattoTempi || 0), 0);
      
      end.setDate(end.getDate() + suspensionDays + extensionDays + variantDays);
      return end.toISOString().split('T')[0];
  };

  const currentExpiry = calculateRealExpiration();

  // Calcolo Min Date
  const getLastEventDate = (type: TipoVerbale) => {
      const sorted = [...(aq.eventi || [])].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
      return sorted.find(e => e.tipo === type)?.data;
  };
  
  const lastResumption = getLastEventDate(TipoVerbale.RIPRESA);
  const deliveryDate = aq.dataConsegna;
  
  let baseDate = deliveryDate || '';
  let constraintLabel = "Data Consegna";

  if (lastResumption && deliveryDate && new Date(lastResumption) > new Date(deliveryDate)) {
      baseDate = lastResumption;
      constraintLabel = "Ultima Ripresa";
  }
  const minDate = baseDate ? DateUtils.addDays(baseDate, 1) : '';
  
  // MODIFICA: La data massima è la scadenza contrattuale attuale (non oggi)
  const maxDate = aq.dataUltimazioneLavori || currentExpiry;

  // Apertura Bozza
  useEffect(() => {
      if (draftEvent) {
          setDate(draftEvent.data);
          setDays(draftEvent.giorniProroga || 0);
          setMotivazioniCustom(draftEvent.note?.replace("TIPO PROROGA: Contrattuale / Suppletiva.\nMOTIVAZIONE SPECIFICA FORNITA DALL'UTENTE: ", "") || '');
          setIsOpen(true);
      }
  }, [draftEvent]);

  useEffect(() => {
      if(isOpen && !draftEvent) {
          const today = new Date().toISOString().split('T')[0];
          let initial = minDate && today < minDate ? minDate : today;
          
          // Se initial supera maxDate (scadenza), tronchiamo a maxDate
          if (maxDate && initial > maxDate) initial = maxDate;
          
          setDate(initial);
          setDays(0);
          setMotivazioniCustom('');
      }
  }, [isOpen, minDate, maxDate]);

  // Calcolo Nuova Scadenza Preview
  let projectedExpiry = currentExpiry;
  if (currentExpiry && days > 0) {
      const expDate = new Date(currentExpiry);
      expDate.setDate(expDate.getDate() + days);
      projectedExpiry = expDate.toISOString().split('T')[0];
  }

  const getWizardData = () => {
      // 1. Cronistoria Temporale Completa (Verbali + Varianti)
      const historyList: { date: string, desc: string }[] = [];
      
      // A. Eventi (Proroghe, Sospensioni, Riprese)
      aq.eventi?.filter(e => e.statoDocumento === StatoDocumento.EMESSO && new Date(e.data) < new Date(date)).forEach(e => {
          let desc = `${e.tipo} n.${e.numero || ''}`;
          if (e.tipo === TipoVerbale.PROROGA) desc += ` (concessi ${e.giorniProroga} gg)`;
          else if (e.tipo === TipoVerbale.SOSPENSIONE) desc += ` (Sospensione)`;
          else if (e.tipo === TipoVerbale.RIPRESA) desc += ` (Ripresa)`;
          historyList.push({ date: e.data, desc });
      });

      // B. Varianti con impatto tempi
      aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA && v.impattoTempi > 0 && new Date(v.dataApprovazione) < new Date(date)).forEach(v => {
          historyList.push({ date: v.dataApprovazione, desc: `Variante n.${v.numero} (concessi ${v.impattoTempi} gg)` });
      });

      const sortedHistory = historyList.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const historyString = sortedHistory.map(h => `- ${formatDate(h.date)}: ${h.desc}`).join('\n') || "Nessuna modifica temporale precedente.";

      const promptMotivazione = `
        TIPO PROROGA: Contrattuale / Suppletiva.
        MOTIVAZIONE SPECIFICA FORNITA DALL'UTENTE: ${motivazioniCustom}
        
        IMPATTO TEMPORALE:
        - Scadenza attuale (prima di questa proroga): ${formatDate(currentExpiry)}
        - Giorni di proroga concessi oggi: ${days}
        - Nuova scadenza ricalcolata: ${formatDate(projectedExpiry)}

        --- CRONISTORIA TEMPORALE (DA INSERIRE NELLE PREMESSE) ---
        ${historyString}

        ISTRUZIONI PER L'AI:
        1. Nelle PREMESSE, inserisci un paragrafo che riepiloga come è cambiata la data di fine lavori originaria a seguito degli eventi elencati sopra (Proroghe, Sospensioni, Varianti).
        2. Motiva adeguatamente la concessione della presente proroga.
        3. Dichiara esplicitamente la nuova data di scadenza del contratto.
      `;

      return { 
          date, days, 
          customPrompt: promptMotivazione,
          note: promptMotivazione, // Salvo anche come nota semplice per la bozza
          tipoVerbale: TipoVerbale.PROROGA 
      };
  };

  const handleGenerate = async () => {
      setIsGenerating(true);
      try {
          const wizardData = getWizardData();
          // TITOLO COMPLETO CON NUMERO E DATA
          const docTitle = `VERBALE DI PROROGA TERMINI N. ${currentNumber} DEL ${formatDate(date)}`;
          
          const content = await GeminiService.generateDocument(docTitle, aq, wizardData);
          setIsOpen(false);
          onGenerate(content, wizardData);
      } catch (e) { alert("Errore AI"); }
      finally { setIsGenerating(false); }
  };

  const handleSaveDraft = () => {
      onSaveDraft(getWizardData());
      setIsOpen(false);
  };

  const isDisabled = aq.stato !== StatoCantiere.APERTO;
  const isDateInvalid = (minDate && date < minDate) || (maxDate && date > maxDate);
  const isDaysInvalid = days <= 0;
  const isMotivationInvalid = motivazioniCustom.trim().length < 5;
  const canGenerate = date && !isDateInvalid && !isDaysInvalid && !isMotivationInvalid;
  const canSaveDraft = date && !isDateInvalid;

  let validationMessage = "";
  if (maxDate && date > maxDate) validationMessage = `La data non può essere successiva alla scadenza attuale (${formatDate(maxDate)}).`;
  else if (isDateInvalid) validationMessage = `La data deve essere successiva al ${formatDate(baseDate)}`;
  else if (isDaysInvalid) validationMessage = "Specifica il numero di giorni di proroga";
  else if (isMotivationInvalid) validationMessage = "Inserisci la motivazione della proroga";

  return (
    <>
        <button onClick={() => setIsOpen(true)} disabled={isDisabled} className="w-full bg-white hover:bg-purple-50 disabled:opacity-50 disabled:bg-slate-50 border border-slate-200 p-4 rounded-2xl flex items-center gap-4 transition-all group text-left shadow-sm hover:shadow-md">
            <div className="w-10 h-10 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform"><Hourglass size={20}/></div>
            <div>
                <span className="block font-bold text-slate-800 text-sm">Proroga Termini n. {currentNumber}</span>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Tot. Proroga: {totalProrogaDays}gg</span>
            </div>
        </button>

        <WizardModal 
            isOpen={isOpen} 
            onClose={() => setIsOpen(false)} 
            title={`Verbale di Proroga n. ${currentNumber}`}
            isGenerating={isGenerating} 
            onGenerate={handleGenerate} 
            onSaveDraft={canSaveDraft ? handleSaveDraft : undefined}
            isGenerateDisabled={!canGenerate}
        >
            <div className="space-y-6">
                
                {/* INFO PROIEZIONE SCADENZA */}
                {days > 0 && (
                     <div className="bg-purple-50 border border-purple-200 p-4 rounded-2xl flex items-center justify-between">
                        <div>
                            <p className="text-[9px] font-bold text-purple-400 uppercase">Scadenza Attuale</p>
                            <p className="text-sm font-bold text-slate-600 line-through decoration-purple-400">{formatDate(currentExpiry)}</p>
                        </div>
                        <ArrowRight size={20} className="text-purple-300"/>
                        <div className="text-right">
                            <p className="text-[9px] font-bold text-purple-500 uppercase">Nuova Scadenza</p>
                            <p className="text-xl font-black text-purple-700">{formatDate(projectedExpiry)}</p>
                        </div>
                     </div>
                )}

                {/* DATA HERO */}
                <div className="text-center">
                    <label className="block text-xs font-black uppercase tracking-widest mb-3 flex items-center justify-center gap-2 text-slate-500">
                        <Calendar size={16}/> Data Verbale
                    </label>
                    <input 
                        type="date" 
                        value={date} 
                        min={minDate}
                        max={maxDate}
                        onChange={e => setDate(e.target.value)} 
                        className={`text-4xl font-black text-slate-800 bg-slate-50 border-2 rounded-2xl p-4 text-center w-full shadow-inner outline-none transition-all ${isDateInvalid ? 'border-red-300 bg-red-50' : 'border-slate-200 focus:bg-white focus:border-purple-400 focus:ring-4 focus:ring-purple-100'}`}
                    />
                    
                    {/* Constraints Display */}
                    <div className="flex flex-col md:flex-row justify-center gap-3 mt-4">
                        {minDate && (
                            <div className="bg-white border border-slate-200 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                                <Lock size={12} className="text-slate-400"/>
                                <div className="text-left">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase">Minima ({constraintLabel})</p>
                                    <p className="text-xs font-bold text-slate-700">{formatDate(minDate)}</p>
                                </div>
                            </div>
                        )}
                        <div className="bg-white border border-slate-200 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                            <Lock size={12} className="text-slate-400"/>
                            <div className="text-left">
                                <p className="text-[9px] font-bold text-slate-400 uppercase">Massima ({aq.dataUltimazioneLavori ? 'Ultimazione' : 'Scadenza Attuale'})</p>
                                <p className="text-xs font-bold text-slate-700">{formatDate(maxDate)}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* GIORNI */}
                <div className="bg-purple-50 p-6 rounded-2xl border border-purple-100 flex items-center justify-between">
                    <label className="text-xs font-black text-purple-900 uppercase">Giorni di Proroga Concessi</label>
                    <div className="flex items-center gap-2">
                        <input 
                            type="number" 
                            min="1"
                            value={days === 0 ? '' : days} 
                            onChange={e => setDays(parseInt(e.target.value) || 0)} 
                            className="w-24 text-center text-2xl font-black bg-white border-2 border-purple-200 rounded-xl p-2 focus:ring-4 focus:ring-purple-200 outline-none"
                            placeholder="0"
                        />
                        <span className="text-xs font-bold text-purple-400 uppercase">Giorni</span>
                    </div>
                </div>

                {/* MOTIVAZIONI */}
                <div className="animate-in fade-in slide-in-from-top-2">
                    <div className={`bg-white border-2 rounded-2xl p-4 transition-all ${isMotivationInvalid ? 'border-red-200 ring-2 ring-red-50' : 'border-slate-200 focus-within:border-purple-400 focus-within:ring-4 focus-within:ring-purple-50'}`}>
                        <div className="flex items-center gap-2 mb-2">
                            <FileText size={16} className="text-slate-400"/>
                            <span className="text-xs font-bold text-slate-700 uppercase">Motivazione (Obbligatoria per emissione)</span>
                        </div>
                        <textarea 
                            rows={3} 
                            placeholder="Es. Ritardo consegna materiali causa forza maggiore, Varianti in corso d'opera..." 
                            value={motivazioniCustom} 
                            onChange={e => setMotivazioniCustom(e.target.value)} 
                            className="w-full bg-transparent outline-none text-sm text-slate-800 placeholder:text-slate-300 font-medium resize-none"
                        />
                    </div>
                </div>

                {/* FEEDBACK VALIDAZIONE */}
                {!canGenerate && (
                    <div className="text-center">
                        <p className="text-xs font-bold text-red-500 uppercase animate-pulse">{validationMessage}</p>
                    </div>
                )}

            </div>
        </WizardModal>
    </>
  );
};

export default ActionProroga;
