
import React, { useState, useEffect } from 'react';
import { PauseCircle, Lock, BookOpen, AlertCircle, Calendar, AlertOctagon } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, TipoVerbale, EventoCantiere, StatoDocumento, StatoVariante } from '../../../../../types';
import { formatDate, formatCurrency } from '../../../../../constants';
import WizardModal from '../WizardModal';
import { GeminiService } from '../../../../../services/geminiService';
import { DateUtils } from '../../../../../services/documentService';

interface ActionSospensioneProps {
  aq: AccordoQuadro;
  onGenerate: (content: string, data: any) => void;
  onSaveDraft: (data: any) => void;
  draftEvent?: EventoCantiere | null;
}

const ActionSospensione: React.FC<ActionSospensioneProps> = ({ aq, onGenerate, onSaveDraft, draftEvent }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Default: Oggi
  const [date, setDate] = useState('');
  const [motivazioni, setMotivazioni] = useState('');
  const [statoCantiere, setStatoCantiere] = useState('Il cantiere viene messo in sicurezza e sgomberato da persone e mezzi.');

  // Contatori
  const suspensionCount = aq.eventi?.filter(e => e.tipo === TipoVerbale.SOSPENSIONE).length || 0;
  const currentNumber = draftEvent?.numero || (suspensionCount + 1);
  
  // Calcolo Limiti Art. 121 c.4 D.Lgs 36/2023
  // CORREZIONE: Priorità ai Mesi
  const totalDurationDays = (aq.durataMesi && aq.durataMesi > 0) 
      ? (aq.durataMesi * 30) 
      : (aq.durataGiorni || 0);
      
  const limitQuarter = Math.floor(totalDurationDays / 4);
  const limitSixMonths = 180;
  const safeLimit = Math.min(limitQuarter, limitSixMonths);
  
  const currentSuspendedDays = aq.giorniSospensioneTotali || 0;
  const remainingSafeDays = Math.max(0, safeLimit - currentSuspendedDays);
  const isOverLimit = currentSuspendedDays > safeLimit;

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
  
  // LOGICA SCADENZA REALE (Inclusi Varianti)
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
      
      // Add Adjustments (Events + Variants)
      const suspensionDays = aq.giorniSospensioneTotali || 0;
      const extensionDays = aq.giorniProrogaTotali || 0;
      
      const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
      const variantDays = approvedVariants.reduce((acc, v) => acc + (v.impattoTempi || 0), 0);
      
      end.setDate(end.getDate() + suspensionDays + extensionDays + variantDays);
      return end.toISOString().split('T')[0];
  };

  const realContractExpiration = calculateRealExpiration();
  const contractExpiration = aq.dataUltimazioneLavori || realContractExpiration;
  const maxDate = contractExpiration || new Date().toISOString().split('T')[0];

  // Apertura Bozza
  useEffect(() => {
      if (draftEvent) {
          setDate(draftEvent.data);
          setMotivazioni(draftEvent.note?.replace('MOTIVAZIONI SOSPENSIONE: ', '') || '');
          setIsOpen(true);
      }
  }, [draftEvent]);

  useEffect(() => {
      if(isOpen && !draftEvent) {
          const today = new Date().toISOString().split('T')[0];
          let initial = minDate && today < minDate ? minDate : today;
          // Se initial supera maxDate, tronchiamo a maxDate
          if (maxDate && initial > maxDate) initial = maxDate;
          
          setDate(initial);
          setMotivazioni('');
      }
  }, [isOpen, minDate, maxDate]);

  const getWizardData = () => {
      // --- CALCOLO STATO DI FATTO ALLA DATA DELLA SOSPENSIONE ---
      const suspDateObj = new Date(date);

      // 1. Ordini di Servizio emessi PRIMA o IL giorno della sospensione
      const activeOds = aq.ods
          .filter(o => o.numero > 0 && new Date(o.dataEmissione) <= suspDateObj)
          .sort((a, b) => a.numero - b.numero);

      // 2. SAL emessi PRIMA o IL giorno della sospensione
      const activeSals = aq.sals
          .filter(s => new Date(s.dataRiferimento) <= suspDateObj)
          .sort((a, b) => a.numero - b.numero);

      // 3. Cronistoria Temporale Completa
      const historyList: { date: string, desc: string }[] = [];
      aq.eventi?.filter(e => e.statoDocumento === StatoDocumento.EMESSO && new Date(e.data) < new Date(date)).forEach(e => {
          let desc = `${e.tipo} n.${e.numero || ''}`;
          if (e.tipo === TipoVerbale.PROROGA) desc += ` (concessi ${e.giorniProroga} gg)`;
          else if (e.tipo === TipoVerbale.SOSPENSIONE) desc += ` (Sospensione)`;
          else if (e.tipo === TipoVerbale.RIPRESA) desc += ` (Ripresa)`;
          historyList.push({ date: e.data, desc });
      });
      aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA && v.impattoTempi > 0 && new Date(v.dataApprovazione) < new Date(date)).forEach(v => {
          historyList.push({ date: v.dataApprovazione, desc: `Variante n.${v.numero} (concessi ${v.impattoTempi} gg)` });
      });
      const historyString = historyList.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime())
          .map(h => `- ${formatDate(h.date)}: ${h.desc}`).join('\n') || "Nessun evento precedente.";

      // Formattazione stringhe per AI
      const odsText = activeOds.length > 0
          ? activeOds.map(o => `- OdS n.${o.numero} del ${formatDate(o.dataEmissione)}: ${o.oggetto} (Imp. Netto: ${formatCurrency(o.importoNetto)})`).join('\n')
          : "Nessun Ordine di Servizio emesso alla data della sospensione.";

      const salsText = activeSals.length > 0
          ? activeSals.map(s => `- SAL n.${s.numero} del ${formatDate(s.dataRiferimento)}: Certificato ${formatCurrency(s.importoCertificato)}`).join('\n')
          : "Nessun SAL emesso alla data della sospensione.";

      const totalLiquidato = activeSals.reduce((acc, s) => acc + s.importoNetto, 0);

      return {
          date, 
          causa: 'GENERICA', 
          descrizioneCausa: motivazioni, 
          statoCantiere, 
          tipoSospensione: 'TOTALE',
          tipoVerbale: TipoVerbale.SOSPENSIONE,
          customPrompt: `
            CONTESTO NORMATIVO: Redatto ai sensi dell'Art. 121 del D.Lgs. 36/2023.
            MOTIVAZIONI SOSPENSIONE: ${motivazioni}
            STATO CANTIERE: ${statoCantiere}
            
            IMPATTO TEMPORALE:
            La sospensione è da intendersi TOTALE. Il tempo contrattuale viene arrestato dalla data odierna (${formatDate(date)}) fino al futuro verbale di ripresa lavori.
            La data di scadenza contrattuale (${formatDate(contractExpiration)}) traslerà automaticamente di un numero di giorni pari alla durata della sospensione.

            --- CRONISTORIA TEMPORALE (DA INSERIRE NELLE PREMESSE) ---
            ${historyString}

            --- QUADRO CONOSCITIVO (STATO DI FATTO AL ${formatDate(date)}) ---
            Al momento della sospensione, la situazione contabile ed esecutiva è la seguente:

            1. ORDINI DI SERVIZIO EMESSI:
            ${odsText}

            2. STATO AVANZAMENTO LAVORI (SAL):
            ${salsText}
            
            3. TOTALE LAVORI LIQUIDATI (NETTO): ${formatCurrency(totalLiquidato)}

            ISTRUZIONI PER L'AI:
            Nel corpo del verbale:
            1. Inserisci un paragrafo "Premesse" riepilogando la storia temporale del contratto (citando Proroghe, Varianti e Sospensioni precedenti).
            2. Inserisci un paragrafo "Stato di Fatto" con gli estremi contabili (SAL/OdS) indicati sopra.
            3. Specifica chiaramente le motivazioni della sospensione.
          `
      };
  };

  const handleGenerate = async () => {
      setIsGenerating(true);
      try {
          const wizardData = getWizardData();
          // TITOLO COMPLETO CON NUMERO E DATA
          const docTitle = `VERBALE DI SOSPENSIONE LAVORI N. ${currentNumber} DEL ${formatDate(date)}`;
          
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
  const isDateInvalid = (minDate && date < minDate) || (date > maxDate);
  const isMotivationInvalid = motivazioni.trim().length < 5;
  const canGenerate = date && !isDateInvalid && !isMotivationInvalid;
  const canSaveDraft = date && !isDateInvalid;

  let validationMessage = "";
  if (date > maxDate) validationMessage = `La data non può essere successiva alla scadenza del contratto (${formatDate(maxDate)}).`;
  else if (isDateInvalid) validationMessage = `La data deve essere successiva al ${formatDate(baseDate)}`;
  else if (isMotivationInvalid) validationMessage = "Inserisci almeno 5 caratteri per le motivazioni";

  return (
    <>
        <button onClick={() => setIsOpen(true)} disabled={isDisabled} className="w-full bg-white hover:bg-amber-50 disabled:opacity-50 disabled:bg-slate-50 border border-slate-200 p-4 rounded-2xl flex items-center gap-4 transition-all group text-left shadow-sm hover:shadow-md">
            <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform"><PauseCircle size={20}/></div>
            <div>
                <span className="block font-bold text-slate-800 text-sm">Sospensione Lavori n. {currentNumber}</span>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Congela il Cronoprogramma</span>
            </div>
        </button>

        <WizardModal 
            isOpen={isOpen} 
            onClose={() => setIsOpen(false)} 
            title={`Verbale di Sospensione n. ${currentNumber}`} 
            isGenerating={isGenerating} 
            onGenerate={handleGenerate} 
            onSaveDraft={canSaveDraft ? handleSaveDraft : undefined}
            isGenerateDisabled={!canGenerate}
        >
            <div className="space-y-6">
                
                {/* BOX NORMATIVO CON LIMITI GRAFICI */}
                <div className={`border rounded-2xl p-4 transition-colors ${isOverLimit ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
                    <div className="flex items-center gap-2 mb-3 text-amber-900">
                        {isOverLimit ? <AlertOctagon size={20} className="text-red-500"/> : <BookOpen size={18}/>}
                        <h4 className="text-xs font-black uppercase tracking-wide">Limiti Art. 121 c.4 D.Lgs 36/2023</h4>
                    </div>
                    
                    <div className="space-y-3">
                        <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500">
                            <span>Giorni Sospesi Totali: {currentSuspendedDays}</span>
                            <span>Limite Legale: {safeLimit}</span>
                        </div>
                        <div className="h-2 bg-white rounded-full overflow-hidden border border-slate-200">
                            <div 
                                className={`h-full rounded-full ${isOverLimit ? 'bg-red-500' : 'bg-amber-500'}`} 
                                style={{ width: `${Math.min(100, (currentSuspendedDays / safeLimit) * 100)}%` }}
                            ></div>
                        </div>
                        <p className="text-[10px] leading-relaxed text-justify text-slate-600">
                            {isOverLimit ? (
                                <strong className="text-red-600">ATTENZIONE: I giorni di sospensione hanno superato il limite (1/4 durata o 6 mesi). L'Appaltatore può chiedere lo scioglimento del contratto.</strong>
                            ) : (
                                <span>Restano <strong>{remainingSafeDays} giorni</strong> di sospensione "sicura" prima che l'Appaltatore possa opporre riserve o chiedere lo scioglimento.</span>
                            )}
                        </p>
                    </div>
                </div>

                {/* DATA HERO */}
                <div className="text-center">
                    <label className="block text-xs font-black uppercase tracking-widest mb-3 flex items-center justify-center gap-2 text-slate-500">
                        <Calendar size={16}/> Data Sospensione
                    </label>
                    <input 
                        type="date" 
                        value={date} 
                        min={minDate}
                        max={maxDate}
                        onChange={e => setDate(e.target.value)} 
                        className={`text-4xl font-black text-slate-800 bg-slate-50 border-2 rounded-2xl p-4 text-center w-full shadow-inner outline-none transition-all ${isDateInvalid ? 'border-red-300 bg-red-50' : 'border-slate-200 focus:bg-white focus:border-amber-400 focus:ring-4 focus:ring-amber-100'}`}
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
                                <p className="text-[9px] font-bold text-slate-400 uppercase">Massima (Scadenza)</p>
                                <p className="text-xs font-bold text-slate-700">{formatDate(maxDate)}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* MOTIVAZIONI */}
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 ml-1">Motivazioni Sintetiche (Obbligatorio per emissione)</label>
                    <textarea 
                        rows={4} 
                        placeholder="Descrivi le cause (es. avverse condizioni meteo, rinvenimento reperti...)" 
                        value={motivazioni} 
                        onChange={e => setMotivazioni(e.target.value)} 
                        className={`w-full bg-white border-2 rounded-2xl p-4 text-sm outline-none transition-all resize-none placeholder:text-slate-300 font-medium ${isMotivationInvalid ? 'border-slate-200 focus:border-amber-400' : 'border-emerald-200 focus:border-emerald-400'}`}
                    />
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

export default ActionSospensione;
