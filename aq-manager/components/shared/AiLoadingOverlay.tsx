
import React from 'react';
import { createPortal } from 'react-dom';
import { Wand2, X } from 'lucide-react';

interface AiLoadingOverlayProps {
    isGenerating: boolean;
    progressLabel?: string;
    onAbort?: () => void;
}

const AiLoadingOverlay: React.FC<AiLoadingOverlayProps> = ({ isGenerating, progressLabel = "Elaborazione in corso...", onAbort }) => {
    if (!isGenerating) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-8 animate-in fade-in duration-500 cursor-wait">
            
            <div className="w-full max-w-md text-center space-y-10 relative">
                {/* Visual Effect */}
                <div className="relative w-40 h-40 mx-auto">
                    <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                    <div className="absolute inset-4 border-4 border-purple-500/30 rounded-full animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite_0.5s]"></div>
                    
                    <div className="absolute inset-0 border-8 border-indigo-500/30 rounded-full"></div>
                    <div className="absolute inset-0 border-8 border-t-indigo-400 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
                    
                    <div className="absolute inset-0 flex items-center justify-center text-white drop-shadow-[0_0_15px_rgba(168,85,247,0.8)]">
                        <Wand2 size={56} className="animate-pulse"/>
                    </div>
                </div>

                <div>
                    <h3 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-purple-200 uppercase tracking-tight mb-3">
                        Intelligenza Artificiale
                    </h3>
                    <p className="text-indigo-200 text-lg font-medium animate-pulse">{progressLabel}</p>
                </div>

                <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700/50 backdrop-blur-sm shadow-2xl">
                    <p className="text-xs text-slate-400 mb-6 leading-relaxed font-medium">
                        L'Assistente Virtuale sta analizzando i dati, applicando le normative (D.Lgs. 36/2023) e redigendo i documenti ufficiali.
                        <br/>L'operazione richiede potenza di calcolo e potrebbe durare alcuni secondi.
                    </p>
                    
                    {onAbort && (
                        <button 
                            onClick={onAbort}
                            className="px-6 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 mx-auto hover:scale-105"
                        >
                            <X size={16}/> Annulla Operazione
                        </button>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default AiLoadingOverlay;
