
import React, { useMemo } from 'react';
import { Calculator, Lock, Unlock, AlertOctagon, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import { AccordoQuadro, CertificatoRegolareEsecuzione, StatoVariante } from '../../../../types';
import { formatCurrency } from '../../../../constants';

interface Step2Props {
    aq: AccordoQuadro;
    formData: Partial<CertificatoRegolareEsecuzione>;
    updateForm: (field: keyof CertificatoRegolareEsecuzione, value: any) => void;
    isLocked: boolean;
}

// --- HELPER COMPONENTS (Moved outside to prevent re-creation and focus loss) ---

const EditableCell = ({ val, field, updateForm, isLocked }: { val: number, field: keyof CertificatoRegolareEsecuzione, updateForm: any, isLocked: boolean }) => (
    <div className={`flex items-center justify-end gap-1 bg-white border rounded-md px-1 py-0.5 focus-within:ring-1 focus-within:ring-indigo-100 min-w-[90px] h-7 ${isLocked ? 'border-slate-100 opacity-70' : 'border-indigo-100'}`}>
        <input 
            type="number" 
            step="0.01" 
            disabled={isLocked}
            value={val === 0 ? '' : val} 
            onChange={(e) => updateForm(field, parseFloat(e.target.value) || 0)} 
            className="w-full text-right font-bold text-xs text-indigo-700 outline-none bg-transparent placeholder:text-slate-300"
            placeholder="0.00"
        />
        {!isLocked && <Unlock size={8} className="text-indigo-300 ml-1"/>}
    </div>
);

const Row = ({ label, budget, spent, isMain = false, isHeader = false, isIndent = false, editableField, updateForm, isLocked }: any) => {
    if (isHeader) return (
        <tr className="bg-slate-50/50 border-b border-slate-100">
            <td className="py-1.5 px-4 font-black text-slate-800 uppercase text-[10px] tracking-wider" colSpan={3}>
                {label}
            </td>
        </tr>
    );

    return (
        <tr className={`hover:bg-slate-50 transition-colors ${isMain ? 'bg-indigo-50/30 border-t border-indigo-100' : 'border-b border-slate-50'}`}>
            <td className={`py-1.5 px-4 ${isMain ? 'font-black text-indigo-900 uppercase text-[11px] pl-6' : (isIndent ? 'pl-8 text-slate-500 font-medium text-[10px]' : 'pl-6 text-slate-700 font-bold text-xs')}`}>
                {label}
            </td>
            <td className={`py-1.5 px-4 text-right text-xs ${isMain ? 'font-black' : 'font-medium'}`}>{formatCurrency(budget)}</td>
            <td className={`py-1.5 px-4 text-right font-medium text-indigo-600 text-xs`}>
                {editableField ? (
                    <div className="flex justify-end">
                        <EditableCell val={spent} field={editableField} updateForm={updateForm} isLocked={isLocked} />
                    </div>
                ) : (
                    formatCurrency(spent)
                )}
            </td>
        </tr>
    );
};

const Step2Economic: React.FC<Step2Props> = ({ aq, formData, updateForm, isLocked }) => {
    const qe = aq.quadroEconomico;

    // --- 1. DETERMINE AUTHORIZED (CONTRACT OR VARIANT) ---
    // Logica identica a LiveEconomicFramework
    const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
    const latestVariant = approvedVariants.length > 0 
        ? approvedVariants.sort((a, b) => b.numero - a.numero)[0] 
        : null;
    
    // Se c'è una variante approvata, usiamo il suo QE Post, altrimenti quello base dell'AQ
    const qeAuthorized = latestVariant ? latestVariant.quadroEconomicoPost : qe;
    
    const authorizedTitle = latestVariant 
        ? `Autorizzato (Variante n. ${latestVariant.numero})` 
        : 'Autorizzato (Contratto)';

    // --- 2. CALCOLI BUDGET AUTORIZZATO (COLONNA 1) ---
    const budgetSicurezza = qeAuthorized.importoSicurezza || 0;
    const budgetTotaleA = qeAuthorized.importoContrattuale || 0;
    const budgetLavori = budgetTotaleA - budgetSicurezza; // Netto lavori
    const budgetManodopera = qeAuthorized.importoManodopera || 0;
    const authorizedTotaleComplessivo = qeAuthorized.totaleComplessivo;

    // --- 3. CALCOLI CONTABILIZZATO BASE (DA SAL) ---
    // Usiamo solo i dati certificati nei SAL (come in QE Live "Contabilizzato")
    const certifiedOdsIds = aq.sals.flatMap(s => s.odsInclusi);
    const certifiedOds = aq.ods.filter(o => certifiedOdsIds.includes(o.id));
    
    const certNetto = certifiedOds.reduce((acc, o) => acc + o.importoNetto, 0);
    const certSicurezza = certifiedOds.reduce((acc, o) => acc + (o.importoSicurezza || 0), 0);
    const certManodopera = certifiedOds.reduce((acc, o) => acc + (o.importoManodopera || 0), 0);
    const certLavori = certNetto - certSicurezza;

    // Calcolo Percentuale Avanzamento per proiezioni
    const workProgressPercentCert = budgetTotaleA > 0 ? certNetto / budgetTotaleA : 0;

    // --- 4. CALCOLO SOMME B (CON OVERRIDE UTENTE) ---
    // Default calcolati come in QE Live
    const defaultDuvri = (qeAuthorized.importoDuvri || 0) * workProgressPercentCert;
    const defaultDiscarica = aq.sals.reduce((acc, s) => {
        if (Array.isArray(s.oneriAccessori)) return acc + s.oneriAccessori.reduce((sub, oa) => sub + oa.importo, 0);
        return acc + (s.oneriAccessori as unknown as number || 0);
    }, 0);
    const defaultImprevisti = 0;

    // Valori Finali (Override o Default)
    const finalDuvri = formData.finalDuvri !== undefined ? formData.finalDuvri : defaultDuvri;
    const finalAccessori = formData.finalOneriDiscarica !== undefined ? formData.finalOneriDiscarica : defaultDiscarica;
    const finalImprevisti = formData.finalAltreSpese !== undefined ? formData.finalAltreSpese : defaultImprevisti;

    // Altre voci B calcolate su A
    const incentiviCert = certNetto * 0.02;
    const ivaCert = certNetto * ((qeAuthorized.aliquotaIva || 22) / 100);
    const anacCert = qeAuthorized.contributoAnac || 0;

    const totalB_Final = finalDuvri + finalAccessori + finalImprevisti + incentiviCert + ivaCert + anacCert;
    const totalGeneral_Final = certNetto + totalB_Final;

    // --- 5. KPI EROSIONE ---
    const residualWorks = budgetTotaleA - certNetto;
    const isOverBudget = residualWorks < 0;

    return (
        <div className="space-y-6 animate-in fade-in pb-20">
            
            {/* CLEAN HEADER */}
            <div className="flex items-center gap-3 mb-2 pb-2 border-b border-slate-100">
                <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center"><Calculator size={20}/></div>
                <div><h3 className="text-base font-black text-slate-900 uppercase">Quadro Economico Finale</h3><p className="text-slate-500 text-[10px] font-medium">Assestamento finale di chiusura e contabilizzazione.</p></div>
            </div>

            {/* TABELLA CON INPUT */}
            <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-xl">
                <div className="px-6 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h3 className="font-black text-slate-700 uppercase tracking-widest text-xs flex items-center gap-2">
                        <TrendingUp size={16}/> Monitoraggio Analitico
                    </h3>
                    {!isLocked && <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-1 rounded border border-indigo-100 font-bold uppercase">Modalità Modifica Attiva</span>}
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest">
                                <th className="text-left py-2 px-4 font-bold w-1/2 pl-6">Voce di Spesa</th>
                                <th className="text-right py-2 px-4 font-bold">{authorizedTitle}</th>
                                <th className="text-right py-2 px-4 font-bold text-indigo-600">Assestato / Consuntivo</th>
                            </tr>
                        </thead>
                        <tbody className="text-slate-600">
                            
                            {/* SEZIONE A */}
                            <Row label="A. Importo Lavori" isHeader updateForm={updateForm} isLocked={isLocked} />
                            <Row label="a.1 Lavori (Plafond / Netto)" budget={budgetLavori} spent={certLavori} updateForm={updateForm} isLocked={isLocked} />
                            <Row label="a.1.1 Manodopera (non soggetta)" budget={budgetManodopera} spent={certManodopera} isIndent updateForm={updateForm} isLocked={isLocked} />
                            <Row label="a.2 Oneri Sicurezza" budget={budgetSicurezza} spent={certSicurezza} updateForm={updateForm} isLocked={isLocked} />
                            <Row label="Totale Lavori (A)" budget={budgetTotaleA} spent={certNetto} isMain updateForm={updateForm} isLocked={isLocked} />
                            
                            {/* SEZIONE B - CON INPUT */}
                            <Row label="B. Somme a Disposizione" isHeader updateForm={updateForm} isLocked={isLocked} />
                            <Row label="b.1 Oneri DUVRI" budget={qeAuthorized.importoDuvri} spent={finalDuvri} editableField="finalDuvri" updateForm={updateForm} isLocked={isLocked} />
                            <Row label="b.2 Spese Discarica / Accessori" budget={qeAuthorized.speseDiscarica} spent={finalAccessori} editableField="finalOneriDiscarica" updateForm={updateForm} isLocked={isLocked} />
                            <Row label="b.3 Imprevisti" budget={qeAuthorized.imprevisti} spent={finalImprevisti} editableField="finalAltreSpese" updateForm={updateForm} isLocked={isLocked} />
                            <Row label="b.4 Incentivi Tecnici (2%)" budget={qeAuthorized.incentiviFunzioniTecniche} spent={incentiviCert} updateForm={updateForm} isLocked={isLocked} />
                            <Row label={`b.5 IVA (${qeAuthorized.aliquotaIva || 22}%)`} budget={qeAuthorized.calcoloIva} spent={ivaCert} updateForm={updateForm} isLocked={isLocked} />
                            <Row label="b.6 Contributo ANAC" budget={qeAuthorized.contributoAnac} spent={anacCert} updateForm={updateForm} isLocked={isLocked} />
                            <Row label="Totale Somme a Disp. (B)" budget={qeAuthorized.sommeDisposizioneTotale} spent={totalB_Final} isMain updateForm={updateForm} isLocked={isLocked} />

                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-900 text-white">
                                <td className="py-3 px-6 font-bold text-xs uppercase">TOTALE GENERALE (A + B)</td>
                                <td className="py-3 px-4 text-right text-slate-300 font-medium text-xs">{formatCurrency(authorizedTotaleComplessivo)}</td>
                                <td className="py-3 px-4 text-right text-emerald-400 font-black text-sm">{formatCurrency(totalGeneral_Final)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            {totalGeneral_Final > authorizedTotaleComplessivo && (
                <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-center gap-3 text-red-700 animate-pulse">
                    <AlertOctagon size={20}/>
                    <span className="text-xs font-bold uppercase">Attenzione: Il consuntivo supera l'importo autorizzato. Necessaria variante di assestamento prima di chiudere.</span>
                </div>
            )}
        </div>
    );
};

export default Step2Economic;
