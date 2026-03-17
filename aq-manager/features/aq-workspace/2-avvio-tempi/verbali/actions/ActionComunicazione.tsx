
import React, { useState } from 'react';
import { Megaphone, Users, FileText, Send, Wand2 } from 'lucide-react';
import { AccordoQuadro, TipoVerbale } from '../../../../../types';
import WizardModal from '../WizardModal';
import { GeminiService } from '../../../../../services/geminiService';

interface ActionComunicazioneProps {
  aq: AccordoQuadro;
  onGenerate: (content: string, data: any) => void;
  customTrigger?: React.ReactNode; // Permette di passare un bottone personalizzato (es. quello nell'header)
}

const ActionComunicazione: React.FC<ActionComunicazioneProps> = ({ aq, onGenerate, customTrigger }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [oggetto, setOggetto] = useState('');
  const [testo, setTesto] = useState('');
  const [firmatari, setFirmatari] = useState<string[]>([aq.stazioneAppaltante.rup]); // Default RUP

  // Liste Firmatari Disponibili
  const availableSignatories = [
      aq.stazioneAppaltante.rup,
      aq.ufficioDL.direttoreLavori,
      ...(aq.ufficioDL.direttoreOperativo1 ? [aq.ufficioDL.direttoreOperativo1] : []),
      ...(aq.ufficioDL.ispettoreCantiere1 ? [aq.ufficioDL.ispettoreCantiere1] : [])
  ].filter(Boolean) as string[];

  // Max Date Logic
  const maxDate = aq.dataUltimazioneLavori || new Date().toISOString().split('T')[0];

  const getWizardData = () => ({
      tipoVerbale: TipoVerbale.COMUNICAZIONE,
      date,
      OGGETTO: oggetto,
      FIRMATARI_LISTA: firmatari.join(', '),
      customPrompt: testo,
      firmatari // Passiamo l'array raw per salvarlo nel DB se serve
  });

  const handleGenerate = async () => {
      setIsGenerating(true);
      try {
          const wizardData = getWizardData();
          const content = await GeminiService.generateDocument(TipoVerbale.COMUNICAZIONE, aq, wizardData);
          setIsOpen(false);
          // Reset campi opzionale, ma utile per nuova generazione
          setOggetto(''); 
          setTesto('');
          onGenerate(content, wizardData);
      } catch (e) { alert("Errore generazione AI"); }
      finally { setIsGenerating(false); }
  };

  const isFormValid = oggetto.length > 3 && testo.length > 5 && firmatari.length > 0 && date <= maxDate;

  return (
    <>
        {/* TRIGGER BUTTON */}
        <div onClick={() => setIsOpen(true)}>
            {customTrigger ? (
                customTrigger
            ) : (
                <button className="w-full bg-slate-900 text-white px-6 py-4 rounded-xl font-bold uppercase text-xs shadow-xl hover:bg-black transition-all flex items-center justify-center gap-2 mt-4">
                    <Megaphone size={16}/> Nuova Comunicazione
                </button>
            )}
        </div>

        {/* WIZARD MODAL */}
        <WizardModal 
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            title="Nuova Comunicazione Ufficiale"
            isGenerating={isGenerating}
            onGenerate={handleGenerate}
            isGenerateDisabled={!isFormValid}
        >
            <div className="space-y-6">
                
                {/* 1. DATA */}
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Data Comunicazione</label>
                    <input 
                        type="date" 
                        value={date} 
                        max={maxDate}
                        onChange={e => setDate(e.target.value)} 
                        className={`w-full p-3 rounded-xl border-2 outline-none font-bold ${date > maxDate ? 'border-red-300 text-red-600 bg-red-50' : 'border-slate-200 text-slate-700 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50'}`}
                    />
                    {date > maxDate && <p className="text-[10px] text-red-500 font-bold mt-1">Data successiva al termine dei lavori o ad oggi.</p>}
                </div>

                {/* 2. FIRMATARI */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <Users size={14}/> Chi Firma la Comunicazione?
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                        {availableSignatories.map((sig) => (
                            <label key={sig} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${firmatari.includes(sig) ? 'bg-white border-indigo-300 shadow-sm' : 'border-transparent hover:bg-white'}`}>
                                <input 
                                    type="checkbox" 
                                    checked={firmatari.includes(sig)} 
                                    onChange={(e) => {
                                        if (e.target.checked) setFirmatari(p => [...p, sig]);
                                        else setFirmatari(p => p.filter(f => f !== sig));
                                    }}
                                    className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className={`text-sm font-bold ${firmatari.includes(sig) ? 'text-indigo-900' : 'text-slate-600'}`}>{sig}</span>
                            </label>
                        ))}
                    </div>
                </div>

                {/* 3. OGGETTO */}
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
                        <FileText size={14}/> Oggetto
                    </label>
                    <input 
                        type="text" 
                        value={oggetto} 
                        onChange={e => setOggetto(e.target.value)}
                        className="w-full p-4 rounded-xl border-2 border-slate-200 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 outline-none font-bold placeholder:font-normal"
                        placeholder="Es. Ordine di Servizio n. X / Richiesta Documentazione"
                    />
                </div>

                {/* 4. TESTO */}
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
                        <Send size={14}/> Testo / Motivazione
                    </label>
                    <textarea 
                        rows={6}
                        value={testo} 
                        onChange={e => setTesto(e.target.value)}
                        className="w-full p-4 rounded-xl border-2 border-slate-200 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 outline-none resize-none placeholder:text-slate-400"
                        placeholder="Inserisci il contenuto della comunicazione. L'AI lo formatferà in linguaggio tecnico-amministrativo..."
                    />
                </div>
            </div>
        </WizardModal>
    </>
  );
};

export default ActionComunicazione;
