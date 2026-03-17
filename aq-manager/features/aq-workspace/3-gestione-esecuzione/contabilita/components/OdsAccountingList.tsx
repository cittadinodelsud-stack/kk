
import React, { useState } from 'react';
import { OrdineDiServizio, AccordoQuadro } from '../../../../../types';
import { formatCurrency, formatDate } from '../../../../../constants';
import { Percent, Edit3, Calculator, UserCircle, Calendar } from 'lucide-react';
import AccountingEditModal from '../modals/AccountingEditModal';

interface OdsAccountingListProps {
    odsList: OrdineDiServizio[];
    aq: AccordoQuadro; // AGGIUNTO: Necessario per context budget
    onUpdateOdS: (ods: OrdineDiServizio) => void;
}

const OdsReadOnlyRow: React.FC<{ ods: OrdineDiServizio, onEdit: (o: OrdineDiServizio) => void }> = ({ ods, onEdit }) => {
    return (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-4 hover:border-blue-300 transition-all hover:shadow-md group">
            
            {/* 1. Left: Number & Main Info (Compact) */}
            <div className="flex items-center gap-4 flex-1 w-full md:w-auto">
                <div className="w-12 h-12 bg-slate-50 text-slate-500 rounded-xl flex items-center justify-center border border-slate-200 font-black text-lg shadow-inner shrink-0 group-hover:bg-blue-50 group-hover:text-blue-600 group-hover:border-blue-200 transition-colors">
                    {ods.numero}
                </div>
                <div className="min-w-0">
                    <h4 className="font-bold text-sm text-slate-800 truncate mb-0.5">{ods.oggetto}</h4>
                    <div className="flex items-center gap-3 text-[10px] text-slate-400 font-medium">
                        <span className="flex items-center gap-1 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100"><Calendar size={10}/> {formatDate(ods.dataEmissione)}</span>
                        {ods.createdBy && <span className="flex items-center gap-1"><UserCircle size={10}/> {ods.createdBy}</span>}
                    </div>
                </div>
            </div>

            {/* 2. Right: Financials (Optimized) */}
            <div className="flex items-center justify-between w-full md:w-auto gap-6 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-6">
                
                {/* Details (Lordo/Mano/Sic) - Hidden on very small screens or abbreviated */}
                <div className="flex flex-col text-right gap-0.5 text-[10px] text-slate-400 font-medium">
                    <span title="Importo Lordo">Lordo: <span className="text-slate-600">{formatCurrency(ods.importoLordo)}</span></span>
                    <span title="Manodopera">Mano: <span className="text-slate-600">{formatCurrency(ods.importoManodopera)}</span></span>
                    <span title="Sicurezza">Sicur: <span className="text-slate-600">{formatCurrency(ods.importoSicurezza)}</span></span>
                </div>

                {/* Net Amount - Hero */}
                <div className="text-right min-w-[100px]">
                    <p className="text-[9px] font-bold text-blue-400 uppercase tracking-widest mb-0.5">Netto</p>
                    <p className="text-xl font-black text-blue-700 tracking-tight leading-none">{formatCurrency(ods.importoNetto)}</p>
                </div>
                
                <button 
                    onClick={() => onEdit(ods)} 
                    className="p-3 bg-white text-slate-400 border border-slate-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 transition-all shadow-sm"
                    title="Modifica Importi"
                >
                    <Edit3 size={18}/>
                </button>
            </div>
        </div>
    );
};

const OdsAccountingList: React.FC<OdsAccountingListProps> = ({ odsList, aq, onUpdateOdS }) => {
    const [editingOds, setEditingOds] = useState<OrdineDiServizio | null>(null);
    const ribassoAsta = aq.datiAmministrativi.ribassoAsta || 0;

    return (
        <div className="space-y-4">
            {/* BANNER RIBASSO COMPATTO */}
            <div className="bg-slate-900 text-white rounded-xl px-4 py-2 flex justify-between items-center shadow-md">
                <div className="flex items-center gap-2">
                    <Percent size={14} className="text-blue-400"/>
                    <span className="text-xs font-bold uppercase tracking-wide">Ribasso Contrattuale Applicato</span>
                </div>
                <span className="font-mono font-black text-lg text-blue-400">{ribassoAsta}%</span>
            </div>

            {odsList.length === 0 ? (
                <div className="p-16 text-center border-3 border-dashed border-slate-100 rounded-[2rem] bg-slate-50/50">
                    <div className="w-16 h-16 bg-slate-200 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Calculator size={32}/>
                    </div>
                    <p className="text-slate-400 text-lg font-medium italic">Nessun Ordine di Servizio disponibile per la contabilizzazione.</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {odsList.map(ods => (
                        <OdsReadOnlyRow 
                            key={ods.id} 
                            ods={ods} 
                            onEdit={setEditingOds} 
                        />
                    ))}
                </div>
            )}

            {/* MODALE DI MODIFICA ESTERNA */}
            {editingOds && (
                <AccountingEditModal
                    isOpen={!!editingOds}
                    onClose={() => setEditingOds(null)}
                    ods={editingOds}
                    aq={aq} // PASSATO AQ PER CONTROLLI BUDGET
                    onSave={onUpdateOdS}
                />
            )}
        </div>
    );
};

export default OdsAccountingList;
