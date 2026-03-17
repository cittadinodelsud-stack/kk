
import React from 'react';
import { createPortal } from 'react-dom';
import { XCircle, Wand2, Save } from 'lucide-react';
import AiLoadingOverlay from '../../../../components/shared/AiLoadingOverlay';

interface WizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  isGenerating: boolean;
  onGenerate: () => void;
  onSaveDraft?: () => void;
  isGenerateDisabled: boolean;
  children: React.ReactNode;
}

const WizardModal: React.FC<WizardModalProps> = ({ 
  isOpen, onClose, title, isGenerating, onGenerate, onSaveDraft, isGenerateDisabled, children 
}) => {
  if (!isOpen) return null;

  return createPortal(
    <>
        <AiLoadingOverlay isGenerating={isGenerating} progressLabel="Redazione Verbale in corso..." />
        
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[90vh]">
                <div className="bg-slate-900 p-6 flex justify-between items-center text-white shrink-0">
                    <div className="flex items-center gap-3">
                        <Wand2 className="text-purple-400" size={24}/>
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight">{title}</h3>
                            <p className="text-xs text-purple-200">Compila i dati per generare il verbale</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="hover:bg-white/10 rounded-full p-2"><XCircle size={24}/></button>
                </div>

                <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar">
                    {children}
                </div>

                <div className="p-6 bg-slate-50 border-t border-slate-200 flex gap-3 shrink-0">
                    <button onClick={onClose} className="px-6 py-4 text-slate-500 font-bold hover:bg-slate-200 rounded-2xl transition-colors text-xs uppercase tracking-wide">
                        Annulla
                    </button>
                    
                    {onSaveDraft && (
                        <button 
                            onClick={onSaveDraft}
                            disabled={isGenerating}
                            className="flex-1 bg-white border-2 border-slate-200 text-slate-700 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center justify-center gap-2 text-xs"
                        >
                            <Save size={16}/> Salva Bozza
                        </button>
                    )}

                    <button 
                        onClick={onGenerate} 
                        disabled={isGenerating || isGenerateDisabled} 
                        className="flex-[2] bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl hover:bg-black transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-xs"
                    >
                        {isGenerating ? <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"/> : <Wand2 size={16}/>} 
                        Genera Verbale
                    </button>
                </div>
            </div>
        </div>
    </>,
    document.body
  );
};

export default WizardModal;
