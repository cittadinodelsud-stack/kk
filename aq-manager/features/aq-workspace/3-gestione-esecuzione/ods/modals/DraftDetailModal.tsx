
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, StickyNote, Calendar, Wallet, Rocket, Trash2, Save, Ban, AlertTriangle, Clock, List, FileEdit, CheckCircle2 } from 'lucide-react';
import { OrdineDiServizio, AccordoQuadro } from '../../../../../types';
import { formatDate, formatCurrency } from '../../../../../constants';

interface DraftDetailModalProps {
    draft: OrdineDiServizio | null;
    aq: AccordoQuadro;
    onClose: () => void;
    onSave: (data: any) => void;
    onPromote: () => void;
    onDelete: (id: string) => void;
}

const DraftDetailModal: React.FC<DraftDetailModalProps> = ({ draft, aq, onClose, onSave, onPromote, onDelete }) => {
    const [editData, setEditData] = useState<any>(null);
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        if (draft) {
            setEditData({
                oggetto: draft.oggetto,
                descrizione: draft.descrizione,
                data: draft.dataEmissione,
                importoStimato: draft.importoStimato
            });
            setIsEditing(false); // Reset editing mode on open
        }
    }, [draft]);

    const handleSaveClick = () => {
        if(editData && !isCritical) {
            onSave(editData);
            setIsEditing(false);
        }
    };

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (draft) {
            onDelete(draft.id); 
        }
    };

    // --- CONTROLLO BUDGET ---
    const authorized = aq.quadroEconomico.importoContrattuale;
    const tolerance = authorized * 1.05;
    
    const existingCommitted = aq.ods.filter(o => o.id !== draft?.id).reduce((acc, o) => acc + (o.importoNetto || o.importoStimato || 0), 0);
    const projectedTotal = existingCommitted + (editData?.importoStimato || 0);
    
    const isOverAuthorized = projectedTotal > authorized;
    const isCritical = projectedTotal > tolerance;

    // --- STATO TEMPORALE ---
    const today = new Date();
    const plannedDate = editData ? new Date(editData.data) : new Date();
    const diffTime = plannedDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let timeStatusColor = "text-slate-500";
    let timeStatusBg = "bg-slate-100";
    let timeLabel = "Pianificato";

    if (diffDays < 0) {
        timeStatusColor = "text-red-600";
        timeStatusBg = "bg-red-50";
        timeLabel = "Scaduto";
    } else if (diffDays <= 7) {
        timeStatusColor = "text-amber-600";
        timeStatusBg = "bg-amber-50";
        timeLabel = "In Scadenza";
    } else {
        timeStatusColor = "text-emerald-600";
        timeStatusBg = "bg-emerald-50";
        timeLabel = "Programmato";
    }

    if (!draft || !editData) return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className={`bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 relative border-4 max-h-[90vh] transition-colors duration-500 ${isCritical ? 'border-red-500' : 'border-white'}`}>
                
                {/* HERO HEADER */}
                <div className={`relative p-8 pb-10 border-b overflow-hidden ${isCritical ? 'bg-red-50 border-red-100' : 'bg-slate-900 text-white border-slate-800'}`}>
                    <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
                        <StickyNote size={200} className={isCritical ? "text-red-900" : "text-white"}/>
                    </div>
                    
                    <div className="relative z-10 flex justify-between items-start gap-6">
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-4">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${isCritical ? 'bg-red-200 text-red-800' : 'bg-amber-400 text-amber-950 shadow-lg shadow-amber-400/20'}`}>
                                    <StickyNote size={12}/> Bozza Operativa
                                </span>
                                {isOverAuthorized && !isCritical && (
                                    <span className="bg-white/20 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                                        Sotto Soglia
                                    </span>
                                )}
                            </div>
                            
                            {isEditing ? (
                                <input 
                                    type="text" 
                                    value={editData.oggetto} 
                                    onChange={e => setEditData({...editData, oggetto: e.target.value})}
                                    className={`text-3xl font-black leading-tight bg-transparent border-b-2 outline-none w-full pb-2 ${isCritical ? 'text-red-900 border-red-300 placeholder:text-red-300' : 'text-white border-slate-600 focus:border-amber-400 placeholder:text-slate-600'}`}
                                    placeholder="Oggetto dell'intervento..."
                                    autoFocus
                                />
                            ) : (
                                <h2 className={`text-3xl font-black leading-tight ${isCritical ? 'text-red-900' : 'text-white'}`}>
                                    {editData.oggetto || "Senza Titolo"}
                                </h2>
                            )}
                        </div>
                        <button onClick={onClose} className={`p-3 rounded-full transition-colors ${isCritical ? 'hover:bg-red-100 text-red-400' : 'bg-white/10 hover:bg-white/20 text-white'}`}><X size={24}/></button>
                    </div>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                    
                    {/* LEFT COLUMN: METADATA & CONTROLS */}
                    <div className="md:w-1/3 bg-slate-50 border-r border-slate-200 p-6 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
                        
                        {/* CARD DATA */}
                        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                            <div className="flex items-center gap-2 mb-3 text-slate-400">
                                <Clock size={16}/>
                                <span className="text-[10px] font-black uppercase tracking-widest">Pianificazione</span>
                            </div>
                            
                            {isEditing ? (
                                <input 
                                    type="date" 
                                    value={editData.data} 
                                    onChange={e => setEditData({...editData, data: e.target.value})}
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl p-3 font-bold text-slate-700 outline-none focus:border-amber-400"
                                />
                            ) : (
                                <div>
                                    <div className="text-2xl font-black text-slate-800 mb-1">{formatDate(editData.data)}</div>
                                    <span className={`inline-block px-3 py-1 rounded-lg text-[10px] font-bold uppercase ${timeStatusBg} ${timeStatusColor}`}>
                                        {timeLabel} ({diffDays > 0 ? `Tra ${diffDays} gg` : (diffDays < 0 ? `${Math.abs(diffDays)} gg fa` : 'Oggi')})
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* CARD BUDGET */}
                        <div className={`p-5 rounded-3xl border-2 shadow-sm ${isCritical ? 'bg-red-50 border-red-200' : (isOverAuthorized ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200')}`}>
                            <div className={`flex items-center gap-2 mb-3 ${isCritical ? 'text-red-400' : (isOverAuthorized ? 'text-amber-500' : 'text-slate-400')}`}>
                                <Wallet size={16}/>
                                <span className="text-[10px] font-black uppercase tracking-widest">Stima Economica</span>
                            </div>

                            {isEditing ? (
                                <div className="flex items-center gap-2">
                                    <input 
                                        type="number" 
                                        value={editData.importoStimato} 
                                        onChange={e => setEditData({...editData, importoStimato: parseFloat(e.target.value) || 0})}
                                        className={`w-full bg-transparent border-b-2 p-1 font-black text-2xl outline-none ${isCritical ? 'text-red-900 border-red-300' : 'text-slate-800 border-slate-200 focus:border-amber-400'}`}
                                    />
                                    <span className="font-bold text-slate-400">€</span>
                                </div>
                            ) : (
                                <div>
                                    <div className={`text-2xl font-black ${isCritical ? 'text-red-600' : 'text-slate-800'}`}>
                                        {formatCurrency(editData.importoStimato)}
                                    </div>
                                    {isCritical && <p className="text-[10px] font-bold text-red-500 uppercase mt-1 animate-pulse">Budget Insufficiente</p>}
                                </div>
                            )}
                        </div>

                        {/* ACTIONS */}
                        <div className="mt-auto space-y-3">
                            {isEditing ? (
                                <button 
                                    onClick={handleSaveClick} 
                                    disabled={isCritical}
                                    className={`w-full py-4 text-white font-black rounded-2xl shadow-lg uppercase text-xs tracking-widest flex items-center justify-center gap-2 ${isCritical ? 'bg-slate-400 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-600'}`}
                                >
                                    <Save size={16}/> Salva Modifiche
                                </button>
                            ) : (
                                <button 
                                    onClick={() => setIsEditing(true)} 
                                    className="w-full py-4 bg-white border-2 border-slate-200 text-slate-600 font-black rounded-2xl hover:border-amber-400 hover:text-amber-600 transition-all uppercase text-xs tracking-widest flex items-center justify-center gap-2"
                                >
                                    <FileEdit size={16}/> Modifica Dati
                                </button>
                            )}
                            
                            <button onClick={onPromote} disabled={isCritical || isEditing} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl hover:bg-indigo-600 shadow-xl transition-all uppercase text-xs tracking-widest flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group">
                                <Rocket size={16} className="group-hover:-translate-y-1 transition-transform"/> Genera OdS Ufficiale
                            </button>
                            
                            <button onClick={handleDeleteClick} className="w-full py-3 text-red-400 hover:text-red-600 font-bold uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 transition-colors">
                                <Trash2 size={14}/> Elimina Bozza
                            </button>
                        </div>
                    </div>

                    {/* RIGHT COLUMN: CONTENT */}
                    <div className="md:w-2/3 p-8 overflow-y-auto custom-scrollbar bg-slate-50/30">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 bg-slate-100 rounded-lg text-slate-500"><List size={20}/></div>
                            <h4 className="text-sm font-black text-slate-800 uppercase tracking-wide">Dettagli Operativi</h4>
                        </div>

                        {isEditing ? (
                            <textarea 
                                rows={12}
                                value={editData.descrizione} 
                                onChange={e => setEditData({...editData, descrizione: e.target.value})}
                                className="w-full bg-white border-2 border-slate-200 rounded-2xl p-5 text-sm font-medium text-slate-700 leading-relaxed outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-50 resize-none shadow-sm placeholder:text-slate-300"
                                placeholder="Inserisci la lista delle lavorazioni o note..."
                            />
                        ) : (
                            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm min-h-[300px]">
                                {editData.descrizione ? (
                                    <div className="prose prose-sm prose-slate max-w-none">
                                        <p className="whitespace-pre-line text-slate-600 leading-relaxed">
                                            {editData.descrizione}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-slate-300 gap-2 py-10">
                                        <List size={40} className="opacity-20"/>
                                        <p className="text-xs font-bold uppercase tracking-wider">Nessun dettaglio inserito</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default DraftDetailModal;
