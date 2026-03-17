
import React from 'react';
import { PlayCircle, PauseCircle, FileText, CheckCircle2, History, Trash2, CalendarDays, Hourglass, AlertCircle, Edit3, PenTool, ChevronRight, PenLine, Megaphone, UserCircle } from 'lucide-react';
import { EventoCantiere, TipoVerbale, StatoDocumento } from '../../../../types';
import { formatDate } from '../../../../constants';

interface VerbaliTimelineProps {
  events: EventoCantiere[];
  onOpenDocument: (content: string) => void;
  onTimelineClick?: (ev: EventoCantiere) => void; 
  onCorrectDate: (ev: EventoCantiere, e: React.MouseEvent) => void;
  onDelete: (id: string, tipo: string, status: StatoDocumento, e: React.MouseEvent) => void;
}

const VerbaliTimeline: React.FC<VerbaliTimelineProps> = ({ events, onOpenDocument, onTimelineClick, onCorrectDate, onDelete }) => {
  const sortedEvents = [...events].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());

  const handleCardClick = (ev: EventoCantiere) => {
      if (onTimelineClick) {
          onTimelineClick(ev);
      } else {
          onOpenDocument(ev.documentoRef || '');
      }
  };

  // Funzione helper robusta per calcolare il numero
  const getProgressiveNumber = (currentEv: EventoCantiere) => {
      // Se è Consegna o Ultimazione, NESSUN NUMERO
      if (currentEv.tipo === TipoVerbale.CONSEGNA || currentEv.tipo === TipoVerbale.ULTIMATO || currentEv.tipo === TipoVerbale.COMUNICAZIONE) {
          return null;
      }

      if (currentEv.numero) return currentEv.numero;
      
      // Calcolo dinamico basato SOLO sugli stessi tipi
      const sameTypeEvents = events
          .filter(e => e.tipo === currentEv.tipo)
          .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
          
      const index = sameTypeEvents.findIndex(e => e.id === currentEv.id);
      return index >= 0 ? index + 1 : 1;
  };

  return (
    <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm p-8 min-h-[600px] flex flex-col">
        <div className="flex justify-between items-center mb-10 pb-6 border-b border-slate-100">
            <h4 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><History size={18}/></div>
                Cronologia Eventi
            </h4>
            <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
                {sortedEvents.length} Documenti
            </span>
        </div>

        <div className="relative pl-4 space-y-0 flex-1">
            <div className="absolute top-4 bottom-10 left-[27px] w-0.5 bg-slate-100 z-0"></div>

            {sortedEvents.length === 0 && (
                <div className="flex flex-col items-center justify-center h-64 text-slate-300 border-2 border-dashed border-slate-100 rounded-3xl bg-slate-50/50">
                    <FileText size={48} className="mb-4 opacity-50"/>
                    <p className="font-bold text-sm uppercase tracking-wide">Nessun verbale registrato</p>
                </div>
            )}

            {sortedEvents.map((ev) => {
                const isDraft = ev.statoDocumento === StatoDocumento.BOZZA;
                const isModified = ev.dataUltimaModifica && !isDraft;
                const isComunicazione = ev.tipo === TipoVerbale.COMUNICAZIONE;
                
                let icon = <FileText size={18}/>;
                let colorClass = "";
                let bgClass = "bg-white";
                let typeLabel = ev.tipo;

                const num = getProgressiveNumber(ev);
                const formattedNum = num ? num.toString().padStart(2, '0') : '';

                if (isComunicazione) {
                    icon = <Megaphone size={14} className="text-white"/>;
                    colorClass = "bg-red-500 border-red-500 shadow-red-200 w-10 h-10 ml-2";
                    bgClass = "bg-red-50/10 border-red-100";
                }
                else if (ev.tipo === TipoVerbale.CONSEGNA) { 
                    icon = <PlayCircle size={18}/>; 
                    colorClass = "bg-emerald-100 text-emerald-600 border-emerald-200 shadow-emerald-100"; 
                    bgClass = "bg-gradient-to-r from-emerald-50/30 to-white";
                }
                else if (ev.tipo === TipoVerbale.SOSPENSIONE) { 
                    icon = <PauseCircle size={18}/>; 
                    colorClass = "bg-amber-100 text-amber-600 border-amber-200 shadow-amber-100"; 
                    bgClass = "bg-gradient-to-r from-amber-50/30 to-white";
                }
                else if (ev.tipo === TipoVerbale.RIPRESA) { 
                    icon = <PlayCircle size={18}/>; 
                    colorClass = "bg-blue-100 text-blue-600 border-blue-200 shadow-blue-100"; 
                    bgClass = "bg-gradient-to-r from-blue-50/30 to-white";
                }
                else if (ev.tipo === TipoVerbale.ULTIMATO) { 
                    icon = <CheckCircle2 size={18}/>; 
                    colorClass = "bg-slate-800 text-white border-slate-900 shadow-slate-200"; 
                    bgClass = "bg-gradient-to-r from-slate-100 to-white";
                }
                else { 
                    colorClass = "bg-slate-100 text-slate-500 border-slate-200";
                }

                if (isDraft) {
                    icon = <PenTool size={16}/>;
                    colorClass = "bg-white text-amber-400 border-amber-300 border-dashed ring-4 ring-amber-50";
                    bgClass = "bg-[url('https://www.transparenttextures.com/patterns/diagonal-stripes.png')] bg-amber-50/10 border-dashed border-amber-200";
                }

                return (
                    <div key={ev.id} className="relative z-10 flex gap-6 mb-8 group last:mb-0 items-center">
                        <div className={`rounded-2xl flex items-center justify-center shrink-0 border-2 shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:shadow-md ${colorClass} ${!isComunicazione ? 'w-14 h-14' : ''}`}>
                            {icon}
                        </div>
                        <div 
                            className={`flex-1 rounded-[1.5rem] transition-all duration-300 cursor-pointer relative overflow-hidden border
                                ${bgClass}
                                ${isComunicazione ? 'p-4 border-red-100 hover:border-red-300' : 'p-6'}
                                ${isDraft && !isComunicazione 
                                    ? 'hover:border-amber-400 hover:shadow-lg hover:shadow-amber-100' 
                                    : 'hover:border-blue-200 hover:shadow-xl hover:shadow-slate-200/50 hover:-translate-y-1'
                                }
                            `}
                            onClick={() => handleCardClick(ev)}
                        >
                            <div className="flex justify-between items-start mb-1">
                                <div>
                                    <div className="flex items-center gap-3 mb-1.5 flex-wrap">
                                        <span className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 ${isDraft ? 'text-amber-600' : 'text-slate-400'}`}>
                                            <CalendarDays size={12}/> {formatDate(ev.data)}
                                        </span>
                                        {isDraft && (
                                            <span className="flex items-center gap-1 bg-amber-100 text-amber-700 text-[9px] px-2 py-0.5 rounded-full border border-amber-200 font-black uppercase tracking-wide">
                                                <Edit3 size={10}/> Bozza
                                            </span>
                                        )}
                                        {!isDraft && ev.statoDocumento === StatoDocumento.EMESSO && (
                                            <span className="flex items-center gap-1 bg-emerald-100 text-emerald-700 text-[9px] px-2 py-0.5 rounded-full border border-emerald-200 font-black uppercase tracking-wide">
                                                <CheckCircle2 size={10}/> {isComunicazione ? 'Inviata' : 'Emesso'}
                                            </span>
                                        )}
                                        {isModified && (
                                            <span className="flex items-center gap-1 bg-amber-50 text-amber-600 border border-amber-200 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide animate-in fade-in" title={`Modificato il ${formatDate(ev.dataUltimaModifica)}`}>
                                                <PenLine size={10}/> Modif. {formatDate(ev.dataUltimaModifica)}
                                            </span>
                                        )}
                                    </div>
                                    <h5 className={`text-lg font-black uppercase tracking-tight leading-none ${isDraft ? 'text-amber-900/80' : 'text-slate-800'}`}>
                                        {typeLabel} {formattedNum && <span className="ml-1 opacity-70">{formattedNum}</span>}
                                    </h5>
                                </div>
                                
                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity transform translate-x-2 group-hover:translate-x-0 duration-300">
                                    {!isDraft && !isComunicazione && (
                                        <button 
                                            onClick={(e) => onCorrectDate(ev, e)}
                                            className="p-2 bg-white border border-slate-200 text-blue-500 rounded-xl hover:bg-blue-50 hover:border-blue-300 transition-all shadow-sm"
                                            title="Time Machine (Rettifica Data)"
                                        >
                                            <History size={16}/>
                                        </button>
                                    )}
                                    <button 
                                        onClick={(e) => onDelete(ev.id, ev.tipo, ev.statoDocumento, e)}
                                        className="p-2 bg-white border border-slate-200 text-red-400 rounded-xl hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition-all shadow-sm"
                                        title={isDraft ? "Elimina Bozza" : "Elimina Verbale"}
                                    >
                                        <Trash2 size={16}/>
                                    </button>
                                    <div className="p-2 text-slate-300"><ChevronRight size={20}/></div>
                                </div>
                            </div>
                            
                            {/* METADATA AUTORI */}
                            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-[10px] text-slate-400 font-medium">
                                {ev.createdBy && (
                                    <div className="flex items-center gap-1.5" title="Creato da">
                                        <UserCircle size={12} className="text-slate-300"/>
                                        <span>Redatto da: <strong className="text-slate-600">{ev.createdBy}</strong></span>
                                    </div>
                                )}
                                {ev.lastModifiedBy && ev.lastModifiedBy !== ev.createdBy && (
                                    <div className="flex items-center gap-1.5" title="Ultima modifica di">
                                        <PenLine size={12} className="text-slate-300"/>
                                        <span>Modificato da: <strong className="text-slate-600">{ev.lastModifiedBy}</strong></span>
                                    </div>
                                )}
                            </div>
                            
                            {ev.tipo === TipoVerbale.SOSPENSIONE && ev.causaSospensione && (
                                <div className={`text-xs mt-3 p-3 rounded-xl border inline-flex items-center gap-2 ${isDraft ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                                    <AlertCircle size={14}/>
                                    <span>Causa: <span className="font-bold">{ev.causaSospensione}</span></span>
                                </div>
                            )}
                            {ev.tipo === TipoVerbale.PROROGA && ev.giorniProroga && (
                                <div className="text-xs text-purple-700 mt-3 font-bold flex items-center gap-2 bg-purple-50 p-2 rounded-xl border border-purple-100 inline-flex">
                                    <Hourglass size={14}/> +{ev.giorniProroga} giorni concessi
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );
};

export default VerbaliTimeline;
