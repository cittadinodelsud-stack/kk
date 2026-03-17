
import React, { useState, useEffect } from 'react';
import { Building, Info, AlignLeft, AlignCenter, AlignRight, Bold, X, ImageOff, Type } from 'lucide-react';
import { AccordoQuadro } from '../../types';

interface HeaderConfigModalProps { aq: AccordoQuadro; onClose: () => void; updateNested: (section: string, field: string, value: any) => void; updateHeaderConfig: (field: string, value: any) => void; }

const HeaderConfigModal: React.FC<HeaderConfigModalProps> = ({ aq, onClose, updateNested, updateHeaderConfig }) => {
  const [imgError, setImgError] = useState(false);
  useEffect(() => { setImgError(false); }, [aq.stazioneAppaltante?.logoUrl]);
  const getInputClass = (value: any) => "w-full rounded-xl p-3 text-slate-900 border-indigo-200 bg-white focus:ring-indigo-500 border";
  
  // MAPPA DIMENSIONI FONT AGGIORNATA (Minimo 8pt)
  const textSizeMap = [8, 10, 12, 14, 16]; 
  const currentTextSizeIdx = (aq.stazioneAppaltante?.headerConfig?.dimensioneTesto || 3) - 1;
  const currentTextSizePt = textSizeMap[currentTextSizeIdx] || 12;

  const renderEnteText = (text: string) => { 
      if (!text) return 'NOME ENTE'; 
      return text.split('\n').map((line, idx) => { 
          const isBold = line.trim().startsWith('*') && line.trim().endsWith('*'); 
          const cleanLine = isBold ? line.replace(/\*/g, '') : line; 
          return (<div key={idx} style={{ fontWeight: isBold ? '900' : 'normal' }}>{cleanLine}</div>); 
      }); 
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        <div className="bg-indigo-900 p-6 flex justify-between items-center text-white shrink-0"><div className="flex items-center gap-3"><div className="p-2 bg-white/10 rounded-lg"><Building size={20}/></div><div><h2 className="text-lg font-black uppercase tracking-tight">Intestazione Ente</h2><p className="text-indigo-200 text-xs">Configurazione Carta Intestata</p></div></div><button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X size={24}/></button></div>
        <div className="p-8 overflow-y-auto custom-scrollbar space-y-8 bg-slate-50">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-6">
                     <div className="space-y-3">
                         <label className="block text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Denominazione Ente (Multiriga)</label>
                         <div className="text-[10px] text-indigo-400 mb-1 flex gap-1 items-center"><Info size={10}/> Usa *asterischi* per il grassetto</div>
                         <textarea rows={4} value={aq.stazioneAppaltante?.ente} onChange={e => updateNested('stazioneAppaltante', 'ente', e.target.value)} className={`${getInputClass(aq.stazioneAppaltante?.ente)} font-medium resize-none text-sm`} placeholder="Es. *REGIONE CAMPANIA*&#10;Dipartimento Lavori Pubblici"/>
                         <label className="block text-[10px] font-bold text-indigo-400 uppercase tracking-widest">URL Logo (Link Immagine)</label>
                         <input type="text" value={aq.stazioneAppaltante?.logoUrl} onChange={e => updateNested('stazioneAppaltante', 'logoUrl', e.target.value)} className={getInputClass(aq.stazioneAppaltante?.logoUrl)} placeholder="https://sito.it/logo.png"/>
                         <p className="text-[9px] text-slate-400">Suggerimento: Tasto destro sul logo nel sito dell'ente {'>'} "Copia indirizzo dell'immagine"</p>
                     </div>
                     
                     <div className="bg-white p-4 rounded-xl border border-indigo-100 shadow-sm space-y-4">
                         <p className="text-[10px] font-bold text-indigo-300 uppercase mb-3">Strumenti Formattazione</p>
                         <div className="flex items-center gap-2">
                             <button type="button" onClick={() => updateHeaderConfig('allineamento', 'left')} className={`p-2 rounded-lg ${aq.stazioneAppaltante?.headerConfig?.allineamento === 'left' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:bg-slate-50'}`}><AlignLeft size={18}/></button>
                             <button type="button" onClick={() => updateHeaderConfig('allineamento', 'center')} className={`p-2 rounded-lg ${aq.stazioneAppaltante?.headerConfig?.allineamento === 'center' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:bg-slate-50'}`}><AlignCenter size={18}/></button>
                             <button type="button" onClick={() => updateHeaderConfig('allineamento', 'right')} className={`p-2 rounded-lg ${aq.stazioneAppaltante?.headerConfig?.allineamento === 'right' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:bg-slate-50'}`}><AlignRight size={18}/></button>
                             <div className="w-px h-6 bg-slate-200 mx-2"></div>
                             <button type="button" onClick={() => updateHeaderConfig('grassetto', !aq.stazioneAppaltante?.headerConfig?.grassetto)} className={`p-2 rounded-lg ${aq.stazioneAppaltante?.headerConfig?.grassetto ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:bg-slate-50'}`}><Bold size={18}/></button>
                         </div>
                         
                         <div className="space-y-3 pt-2 border-t border-slate-100">
                             <div>
                                 <div className="flex justify-between text-[10px] text-slate-400 font-bold mb-1"><span>Dimensione Logo</span><span>{aq.stazioneAppaltante?.headerConfig?.dimensioneLogo}px</span></div>
                                 <input type="range" min="40" max="200" step="10" value={aq.stazioneAppaltante?.headerConfig?.dimensioneLogo} onChange={e => updateHeaderConfig('dimensioneLogo', parseInt(e.target.value))} className="w-full h-2 bg-indigo-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"/>
                             </div>
                             <div>
                                 <div className="flex justify-between text-[10px] text-slate-400 font-bold mb-1 items-center">
                                     <span className="flex items-center gap-1"><Type size={12}/> Dimensione Testo</span>
                                     <span>{currentTextSizePt}pt</span>
                                 </div>
                                 <input type="range" min="1" max="5" step="1" value={aq.stazioneAppaltante?.headerConfig?.dimensioneTesto || 3} onChange={e => updateHeaderConfig('dimensioneTesto', parseInt(e.target.value))} className="w-full h-2 bg-indigo-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"/>
                                 <div className="flex justify-between text-[9px] text-slate-300 font-bold mt-1 uppercase"><span>XS</span><span>SM</span><span>MD</span><span>LG</span><span>XL</span></div>
                             </div>
                         </div>
                     </div>
                 </div>
                 
                 <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Anteprima Documento (A4)</p>
                     
                     {/* WRAPPER SIMULAZIONE FOGLIO A4 SCALATO */}
                     <div className="relative w-full aspect-[210/297] bg-white border border-slate-300 shadow-md rounded-sm overflow-hidden flex flex-col">
                         {/* SCALING CONTENT TO FIT PARENT WIDTH BUT ACT LIKE A4 (210mm width approx) */}
                         <div className="absolute inset-0 p-[20px] origin-top-left" style={{ 
                             // Approx scaling: se il container è ~300px, e 210mm è ~794px, scale è ~0.38
                             // Per semplicità, usiamo una simulazione visiva responsive
                             transform: 'scale(0.4)', // Valore indicativo per l'anteprima piccola
                             width: '250%', // Compensate scale
                             height: '250%' // Compensate scale
                         }}>
                             
                             {/* ANTEPRIMA INTESTAZIONE REALE */}
                             <div className="w-full border-b border-black pb-4 mb-8" style={{ textAlign: aq.stazioneAppaltante?.headerConfig?.allineamento, color: aq.stazioneAppaltante?.headerConfig?.coloreTesto, fontFamily: 'Times New Roman, serif' }}>
                                 {aq.stazioneAppaltante?.logoUrl && !imgError ? (
                                     <img src={aq.stazioneAppaltante.logoUrl} alt="Logo" onError={() => setImgError(true)} style={{ height: `${aq.stazioneAppaltante.headerConfig?.dimensioneLogo}px`, objectFit: 'contain', marginBottom: '10px', display: 'inline-block' }} />
                                 ) : aq.stazioneAppaltante?.logoUrl && imgError ? (
                                     <div className="inline-flex flex-col items-center justify-center p-4 border-2 border-dashed border-red-300 bg-red-50 rounded-lg mb-4 text-red-500"><ImageOff size={48} className="mb-1"/><span className="text-[14px] font-bold uppercase">Url Immagine non valido</span></div>
                                 ) : null}
                                 
                                 <div style={{ fontWeight: aq.stazioneAppaltante?.headerConfig?.grassetto ? 'bold' : 'normal', textTransform: 'uppercase', fontSize: `${currentTextSizePt}pt`, lineHeight: '1.1', whiteSpace: 'pre-wrap' }}>
                                     {renderEnteText(aq.stazioneAppaltante?.ente || 'ENTE APPALTANTE')}
                                 </div>
                             </div>
                             
                             {/* FAKE CONTENT BODY */}
                             <div className="w-full space-y-4 opacity-20">
                                 <div className="h-4 bg-black w-3/4 mx-auto"></div>
                                 <div className="h-4 bg-black w-1/2 mx-auto"></div>
                                 <div className="h-4 bg-black w-full mt-12"></div>
                                 <div className="h-4 bg-black w-full"></div>
                                 <div className="h-4 bg-black w-full"></div>
                                 <div className="h-4 bg-black w-5/6"></div>
                             </div>
                         </div>
                     </div>
                 </div>
             </div>
        </div>
        <div className="p-4 bg-white border-t border-slate-200 flex justify-end"><button onClick={onClose} className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold uppercase tracking-widest shadow-lg transition-all">Salva Configurazione</button></div>
      </div>
    </div>
  );
};

export default HeaderConfigModal;
