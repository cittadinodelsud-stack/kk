
import React, { useState, useEffect } from 'react';
import { PlayCircle, CheckCircle2, Lock, Calendar, BookOpen, AlertCircle, ArrowRight } from 'lucide-react';
import { AccordoQuadro, StatoCantiere, TipoVerbale, EventoCantiere, StatoDocumento, StatoVariante } from '../../../../../types';
import { formatDate } from '../../../../../constants';
import WizardModal from '../WizardModal';
import { GeminiService } from '../../../../../services/geminiService';
import { DateUtils } from '../../../../../services/documentService';

interface ActionRipresaProps {
  aq: AccordoQuadro;
  onGenerate: (content: string, data: any) => void;
  onSaveDraft: (data: any) => void;
  draftEvent?: EventoCantiere | null;
}

const ActionRipresa: React.FC<ActionRipresaProps> = ({ aq, onGenerate, onSaveDraft, draftEvent }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [date, setDate] = useState('');
  const [note, setNote] = useState('Sono venute meno le cause che hanno determinato la sospensione.');

  // Contatori
  const resumptionCount = aq.eventi?.filter(e => e.tipo === TipoVerbale.RIPRESA).length || 0;
  const currentNumber = draftEvent?.numero || (resumptionCount + 1);
  const totalSuspendedDays = aq.giorniSospensioneTotali || 0;
  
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

  // Trova l'ULTIMA sospensione emessa (quella che stiamo chiudendo)
  const lastSuspensionEvent = aq.eventi
      ?.filter(e => e.tipo === TipoVerbale.SOSPENSIONE && e.statoDocumento === StatoDocumento.EMESSO)
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())[0];
  
  const minDate = lastSuspensionEvent ? DateUtils.addDays(lastSuspensionEvent.data, 1) : '';
  const maxDate = aq.dataUltimazioneLavori || new Date().toISOString().split('T')[0];

  useEffect(() => {
      if (draftEvent) {
          setDate(draftEvent.data);
          setNote(draftEvent.note || '');
          setIsOpen(true);
      }
  }, [draftEvent]);

  useEffect(() => {
      if(isOpen && !draftEvent) {
          const today = new Date().toISOString().split('T')[0];
          let initial = minDate && today < minDate ? minDate : today;
          if (aq.dataUltimazioneLavori && initial > aq.dataUltimazioneLavori) initial = aq.dataUltimazioneLavori;
          setDate(initial);
          setNote('Sono venute meno le cause che hanno determinato la sospensione.');
      }
  }, [isOpen, minDate, aq.dataUltimazioneLavori]);

  // Calcolo Nuova Scadenza Preview (Aggiungendo i giorni della sospensione corrente)
  let projectedExpiry = currentExpiry;
  let daysAdded = 0;
  if (lastSuspensionEvent && date) {
      const suspDate = new Date(lastSuspensionEvent.data);
      const resDate = new Date(date);
      if (resDate > suspDate) {
          const diffTime = resDate.getTime() - suspDate.getTime();
          daysAdded = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          if (currentExpiry) {
              const expDate = new Date(currentExpiry);
              expDate.setDate(expDate.getDate() + daysAdded);
              projectedExpiry = expDate.toISOString().split('T')[0];
          }
      }
  }

  const getWizardData = () => {
      // 1. Cronistoria Temporale Completa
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

      // 2. Dettagli specifica sospensione da chiudere
      const suspensionRefText = lastSuspensionEvent 
          ? `Verbale di Sospensione n.${lastSuspensionEvent.numero || '?'} del ${formatDate(lastSuspensionEvent.data)}`
          : "Verbale di Sospensione precedente";
      
      const suspensionReason = lastSuspensionEvent?.causaSospensione || "Cause generiche";

      return { 
          date, 
          note, 
          tipoVerbale: TipoVerbale.RIPRESA,
          customPrompt: `
            CONTESTO NORMATIVO: Art. 121 D.Lgs. 36/2023.
            
            RIFERIMENTO SOSPENSIONE DA CHIUDERE:
            Il presente verbale dispone la RIPRESA dei lavori sospesi con ${suspensionRefText}.
            
            CAUSE DELLA SOSPENSIONE:
            "${suspensionReason}"
            
            DICHIARAZIONE DL:
            ${note} (Si certifica che tali cause sono venute meno).

            CALCOLO GIORNI:
            Periodo di sospensione: dal ${formatDate(lastSuspensionEvent?.data)} al ${formatDate(date)}.
            Giorni totali di sospensione per questo evento: ${daysAdded}.
            La data di scadenza contrattuale slitta di ${daysAdded} giorni, passando al ${formatDate(projectedExpiry)}.

            --- CRONISTORIA TEMPORALE (DA INSERIRE NELLE PREMESSE) ---
            ${historyString}

            ISTRUZIONI PER L'AI:
            1. Nelle PREMESSE, riassumi brevemente la storia temporale del contratto (citando Proroghe e Varianti precedenti se presenti).
            2. Cita esplicitamente il Verbale di Sospensione di riferimento e dichiara la ripresa.
            3. Indica il nuovo termine contrattuale ricalcolato.
          `
      };
  };

  const handleGenerate = async () => {
      setIsGenerating(true);
      try {
          const wizardData = getWizardData();
          // TITOLO COMPLETO CON NUMERO E DATA
          const docTitle = `VERBALE DI RIPRESA LAVORI N. ${currentNumber} DEL ${formatDate(date)}`;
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

  const isDisabled = aq.stato !== StatoCantiere.SOSPESO;
  const isDateInvalid = (minDate && date < minDate) || (date > maxDate);
  const canGenerate = date && !isDateInvalid;
  const canSaveDraft = date && !isDateInvalid;

  let validationMessage = "";
  if (date > maxDate) validationMessage = "La data non può essere successiva al termine dei lavori o ad oggi.";
  else if (isDateInvalid) validationMessage = `La data deve essere successiva alla sospensione (${formatDate(lastSuspensionEvent?.data)})`;

  return (
    <>
        <button onClick={() => setIsOpen(true)} disabled={isDisabled} className="w-full bg-white hover:bg-blue-50 disabled:opacity-50 disabled:bg-slate-50 border border-slate-200 p-4 rounded-2xl flex items-center gap-4 transition-all group text-left shadow-sm hover:shadow-md">
            <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform"><PlayCircle size={20}/></div>
            <div>
                <span className="block font-bold text-slate-800 text-sm">Ripresa Lavori n. {currentNumber}</span>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Tot. Sospesi: {totalSuspendedDays}gg</span>
            </div>
        </button>

        <WizardModal 
            isOpen={isOpen} 
            onClose={() => setIsOpen(false)} 
            title={`Verbale di Ripresa n. ${currentNumber}`}
            isGenerating={isGenerating} 
            onGenerate={handleGenerate}
            onSaveDraft={canSaveDraft ? handleSaveDraft : undefined} 
            isGenerateDisabled={!canGenerate}
        >
            <div className="space-y-6">
                
                {/* INFO PROIEZIONE SCADENZA */}
                {daysAdded > 0 && (
                     <div className="bg-blue-50 border border-blue-200 p-4 rounded-2xl flex items-center justify-between">
                        <div>
                            <p className="text-[9px] font-bold text-blue-400 uppercase">Scadenza Attuale</p>
                            <p className="text-sm font-bold text-slate-600 line-through decoration-red-400">{formatDate(currentExpiry)}</p>
                        </div>
                        <ArrowRight size={20} className="text-blue-300"/>
                        <div className="text-right">
                            <p className="text-[9px] font-bold text-blue-500 uppercase">Nuova Scadenza</p>
                            <p className="text-xl font-black text-blue-700">{formatDate(projectedExpiry)}</p>
                            <p className="text-[9px] font-bold text-blue-400">(+{daysAdded} giorni)</p>
                        </div>
                     </div>
                )}

                {/* DATA HERO */}
                <div className="text-center">
                    <label className="block text-xs font-black uppercase tracking-widest mb-3 flex items-center justify-center gap-2 text-slate-500">
                        <Calendar size={16}/> Data Ripresa
                    </label>
                    <input 
                        type="date" 
                        value={date} 
                        min={minDate}
                        max={maxDate}
                        onChange={e => setDate(e.target.value)} 
                        className={`text-4xl font-black text-slate-800 bg-slate-50 border-2 rounded-2xl p-4 text-center w-full shadow-inner outline-none transition-all ${isDateInvalid ? 'border-red-300 bg-red-50' : 'border-slate-200 focus:bg-white focus:border-blue-400 focus:ring-4 focus:ring-blue-100'}`}
                    />
                    
                    {/* Constraints Display */}
                    <div className="flex flex-col md:flex-row justify-center gap-3 mt-4">
                        {minDate && (
                            <div className="bg-white border border-slate-200 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                                <Lock size={12} className="text-slate-400"/>
                                <div className="text-left">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase">Minima (Ultima Sospensione)</p>
                                    <p className="text-xs font-bold text-slate-700">{formatDate(minDate)}</p>
                                </div>
                            </div>
                        )}
                        <div className="bg-white border border-slate-200 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                            <Lock size={12} className="text-slate-400"/>
                            <div className="text-left">
                                <p className="text-[9px] font-bold text-slate-400 uppercase">Massima ({aq.dataUltimazioneLavori ? 'Ultimazione' : 'Oggi'})</p>
                                <p className="text-xs font-bold text-slate-700">{formatDate(maxDate)}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* NOTE */}
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 ml-1">Disposizioni / Note</label>
                    <textarea 
                        rows={3} 
                        value={note} 
                        onChange={e => setNote(e.target.value)} 
                        className="w-full bg-white border-2 border-slate-200 rounded-2xl p-4 text-sm focus:border-blue-400 focus:ring-4 focus:ring-blue-50 outline-none transition-all resize-none placeholder:text-slate-300 font-medium"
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

export default ActionRipresa;
