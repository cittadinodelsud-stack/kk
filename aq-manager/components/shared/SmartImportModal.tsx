
import React, { useCallback, useState } from 'react';
import { Upload, FileText, Loader2, X, CheckCircle } from 'lucide-react';
import { GeminiService } from '../../services/geminiService';
import { AccordoQuadro } from '../../types';

interface SmartImportModalProps { onClose: () => void; onImport: (data: Partial<AccordoQuadro>) => void; }

const SmartImportModal: React.FC<SmartImportModalProps> = ({ onClose, onImport }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [fileName, setFileName] = useState('');

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); }, []);

  const processFile = async (file: File) => {
    setFileName(file.name); setIsAnalyzing(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
        const base64String = reader.result as string;
        const base64Data = base64String.split(',')[1];
        const extracted = await GeminiService.analyzeDocumentForForm(base64Data, file.type);
        setIsAnalyzing(false);
        if (extracted) { onImport(extracted); onClose(); }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); if (e.dataTransfer.files && e.dataTransfer.files[0]) { processFile(e.dataTransfer.files[0]); } }, []);
  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files && e.target.files[0]) { processFile(e.target.files[0]); } };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center"><div><h3 className="text-xl font-black text-slate-800 flex items-center gap-2"><FileText className="text-blue-600"/> Smart Import</h3><p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-1">Carica Determina o Contratto</p></div><button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><X size={20}/></button></div>
        <div className="p-8">
            <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} className={`border-4 border-dashed rounded-3xl p-12 flex flex-col items-center justify-center transition-all cursor-pointer relative overflow-hidden ${isDragging ? 'border-blue-500 bg-blue-50 scale-[1.02]' : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50'}`}>
                <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={handleFileInput} accept=".pdf,image/*" />
                {isAnalyzing ? (<div className="text-center space-y-4"><div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div><div><p className="font-black text-slate-800 text-lg">Analisi AI in corso...</p><p className="text-sm text-slate-400 font-medium">Sto leggendo {fileName}</p></div></div>) : (<><div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-6 shadow-sm"><Upload size={32} /></div><h4 className="text-xl font-bold text-slate-700 mb-2">Trascina qui il documento</h4><p className="text-slate-400 text-center max-w-sm mb-6">Supportiamo PDF e Immagini.</p><span className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg">O clicca per selezionare</span></>)}
            </div>
        </div>
      </div>
    </div>
  );
};

export default SmartImportModal;
