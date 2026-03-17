
import React from 'react';
import { TrendingDown, AlertOctagon, TrendingUp, BarChart3, Info, AlertCircle } from 'lucide-react';
import { AccordoQuadro, StatoVariante } from '../../../../../types';
import { formatCurrency } from '../../../../../constants';

interface LiveEconomicFrameworkProps {
    aq: AccordoQuadro;
    customTitle?: string;
    hideHeader?: boolean;
    customQEOverrides?: {
        duvri?: number;
        discarica?: number;
        imprevisti?: number;
    };
}

const LiveEconomicFramework: React.FC<LiveEconomicFrameworkProps> = ({ aq, customTitle, hideHeader = false, customQEOverrides }) => {
    // --- DETERMINE SOURCE QE FOR "AUTHORIZED" COLUMN ---
    const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
    const latestVariant = approvedVariants.length > 0 
        ? [...approvedVariants].sort((a, b) => b.numero - a.numero)[0] 
        : null;
    
    // SOURCE OF TRUTH: If there are variants, use the POST-QE of the latest one. Otherwise, use AQ initial QE.
    // This ensures a "perfect copy" of the authorized state.
    const sourceQE = latestVariant ? latestVariant.quadroEconomicoPost : aq.quadroEconomico;

    const authorizedTitle = latestVariant 
        ? `Autorizzato (Variante n. ${latestVariant.numero})` 
        : 'Autorizzato (Contratto)';

    // --- 1. DATI AUTORIZZATI (Mapping 1:1 dal Source QE - STRICT COPY - NO CALCOLI) ---
    // A. Lavori
    // Identico a QE Start: a.1 è importoBaseGara
    const authLavoriMisura = sourceQE.importoBaseGara || 0; 
    const authManodopera = sourceQE.importoManodopera || 0; 
    const authSicurezza = sourceQE.importoSicurezza || 0; 
    
    // Totale A (Dal DB, non ricalcolato)
    const authTotaleA = sourceQE.importoContrattuale || 0; 

    // B. Somme a Disposizione (Dal DB, non ricalcolato)
    const authDuvri = sourceQE.importoDuvri || 0;
    const authDiscarica = sourceQE.speseDiscarica || 0;
    const authImprevisti = sourceQE.imprevisti || 0;
    const authIncentivi = sourceQE.incentiviFunzioniTecniche || 0;
    const authIva = sourceQE.calcoloIva || 0;
    const authAnac = sourceQE.contributoAnac || 0;
    const authTotaleB = sourceQE.sommeDisposizioneTotale || 0;

    const authTotaleGenerale = sourceQE.totaleComplessivo || 0;

    // --- 2. SEPARAZIONE DATI: CERTIFICATO (SAL) vs PENDENTE (OdS) ---
    const certifiedOdsIds = aq.sals.flatMap(s => s.odsInclusi);
    
    // OdS Certificati (Già in SAL)
    const certifiedOds = aq.ods.filter(o => certifiedOdsIds.includes(o.id));
    const certNetto = certifiedOds.reduce((acc, o) => acc + o.importoNetto, 0);
    const certSicurezza = certifiedOds.reduce((acc, o) => acc + (o.importoSicurezza || 0), 0);
    const certManodopera = certifiedOds.reduce((acc, o) => acc + (o.importoManodopera || 0), 0);
    
    // Calcolo a.1 Eseguito (Lavori netti soggetti a ribasso) = Netto Totale - Sicurezza - Manodopera
    // Questo è l'unico calcolo necessario per scindere il netto del SAL nelle componenti del QE
    const certLavoriMisura = Math.max(0, certNetto - certSicurezza - certManodopera);

    // OdS Pendenti (Emessi ma NO SAL) - DA EVIDENZIARE
    const pendingOds = aq.ods.filter(o => o.stato === 'Emesso' && !o.salRiferimento && o.importoNetto > 0);
    const pendingNetto = pendingOds.reduce((acc, o) => acc + o.importoNetto, 0);
    const pendingCount = pendingOds.length;

    // Totale Reale (Per KPI Erosione Budget)
    const totalNettoReal = certNetto + pendingNetto;

    // --- 3. SOMME A DISPOSIZIONE (B) SPESE (DA SAL) ---
    // Percentuale di avanzamento CERTIFICATO per calcolo voci B nella tabella
    const workProgressPercentCert = authTotaleA > 0 ? certNetto / authTotaleA : 0;
    
    // Percentuale di avanzamento REALE per calcolo residui KPI
    const workProgressPercentReal = authTotaleA > 0 ? totalNettoReal / authTotaleA : 0;
    
    // Calcolo B per Tabella (Solo SAL)
    let duvriCert = authDuvri * workProgressPercentCert;
    let discaricaCert = aq.sals.reduce((acc, s) => {
        if (Array.isArray(s.oneriAccessori)) {
            return acc + s.oneriAccessori.reduce((subAcc, oa) => subAcc + oa.importo, 0);
        }
        return acc + (s.oneriAccessori as unknown as number || 0);
    }, 0);
    let imprevistiCert = 0; 

    // OVERRIDE LOGIC FOR FINAL ACCOUNT (CRE)
    if (customQEOverrides) {
        if (customQEOverrides.duvri !== undefined) duvriCert = customQEOverrides.duvri;
        if (customQEOverrides.discarica !== undefined) discaricaCert = customQEOverrides.discarica;
        if (customQEOverrides.imprevisti !== undefined) imprevistiCert = customQEOverrides.imprevisti;
    }
    
    const incentiviCert = certNetto * 0.02; 
    const ivaCert = certNetto * ((sourceQE.aliquotaIva || 22) / 100);
    const anacCert = authAnac; // Contributo ANAC solitamente è fisso/pagato subito

    const totalB_Cert = duvriCert + discaricaCert + imprevistiCert + incentiviCert + ivaCert + anacCert;
    const totalSpentCert = certNetto + totalB_Cert;

    // --- 4. RESIDUI (Basati sul REALE per sicurezza budget) ---
    const residualWorks = authTotaleA - totalNettoReal;
    const isOverBudget = residualWorks < 0;

    // --- HELPER RENDERING ---
    const Row = ({ label, budget, spent, isMain = false, isHeader = false, isIndent = false }: any) => {
        if (isHeader) return (
            <tr className="bg-slate-50/50">
                <td className="py-2 px-4 font-black text-slate-800 uppercase text-xs tracking-wider" colSpan={3}>
                    {label}
                </td>
            </tr>
        );

        return (
            <tr className={`hover:bg-slate-50 transition-colors ${isMain ? 'bg-indigo-50/30 border-t border-indigo-100' : ''}`}>
                <td className={`py-2 px-4 ${isMain ? 'font-black text-indigo-900 uppercase text-xs pl-6' : (isIndent ? 'pl-10 text-slate-500 font-medium text-[11px]' : 'pl-6 text-slate-700 font-bold text-sm')}`}>
                    {label}
                </td>
                <td className={`py-2 px-4 text-right text-sm ${isMain ? 'font-black' : 'font-medium'}`}>{formatCurrency(budget)}</td>
                <td className={`py-2 px-4 text-right font-medium text-indigo-600 text-sm`}>{formatCurrency(spent)}</td>
            </tr>
        );
    };

    return (
        <div className="space-y-6 animate-in slide-in-from-bottom-2 pb-20">
            
            {/* HEADER MERGED WITH KPI CARDS (CONDITIONAL) */}
            {!hideHeader && (
                <div className={`p-8 rounded-[2.5rem] shadow-2xl mb-8 border relative overflow-hidden transition-all duration-500 ${isOverBudget ? 'bg-red-900 border-red-500 text-white' : 'bg-gradient-to-br from-sky-500 to-blue-600 text-white border-sky-400/20'}`}>
                    <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
                        
                        {/* TITLE SECTION */}
                        <div className="xl:col-span-5">
                            <div className="flex items-center gap-4 mb-2">
                                <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md shadow-inner"><BarChart3 size={32}/></div>
                                <h3 className="text-3xl font-black uppercase tracking-tighter">{customTitle || 'Quadro Economico Live'}</h3>
                            </div>
                            <p className={`${isOverBudget ? 'text-red-200' : 'text-sky-100'} text-sm font-medium pl-1`}>Monitoraggio Plafond ({authorizedTitle}) vs Eroso</p>
                        </div>

                        {/* KPI SECTION */}
                        <div className="xl:col-span-7 flex flex-col md:flex-row gap-4">
                            <div className={`${isOverBudget ? 'bg-red-800/50 border-red-400/30' : 'bg-indigo-900/30 border-indigo-400/30'} backdrop-blur-md border p-5 rounded-2xl flex-1 flex flex-col justify-between min-h-[120px]`}>
                                <div>
                                    <p className={`text-[10px] uppercase font-bold mb-1 ${isOverBudget ? 'text-red-200' : 'text-indigo-200'}`}>Spesa Complessiva Lavori (A)</p>
                                    <p className="text-2xl font-black tracking-tight" title="Include SAL + OdS Pendenti">{formatCurrency(totalNettoReal)}</p>
                                </div>
                                <div className="mt-3">
                                    <div className={`flex justify-between text-[10px] font-bold mb-1 ${isOverBudget ? 'text-red-200' : 'text-indigo-200'}`}>
                                        <span>Erosione Plafond</span>
                                        <span>{(workProgressPercentReal * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className={`w-full rounded-full h-1.5 overflow-hidden ${isOverBudget ? 'bg-red-950/50' : 'bg-indigo-950/50'}`}>
                                        <div className={`h-full rounded-full transition-all duration-1000 ${isOverBudget ? 'bg-red-300' : 'bg-white'}`} style={{ width: `${Math.min(100, workProgressPercentReal * 100)}%` }}></div>
                                    </div>
                                </div>
                            </div>

                            <div className={`backdrop-blur-md border p-5 rounded-2xl flex-1 flex flex-col justify-between min-h-[120px] ${isOverBudget ? 'bg-white border-red-500 text-red-600 animate-pulse' : 'bg-white/10 border-white/20'}`}>
                                <div>
                                    <p className={`text-[10px] uppercase font-bold mb-1 ${isOverBudget ? 'text-red-500' : 'text-sky-100'}`}>Residuo Lavori (A)</p>
                                    <p className={`text-2xl font-black tracking-tight ${isOverBudget ? 'text-red-600' : 'text-emerald-300'}`}>{formatCurrency(residualWorks)}</p>
                                </div>
                                <div className="mt-3 flex items-center gap-2">
                                    {isOverBudget ? <AlertOctagon size={16} className="text-red-500"/> : <TrendingUp size={16} className="text-emerald-300"/>}
                                    <p className={`text-[10px] font-bold uppercase ${isOverBudget ? 'text-red-500' : 'text-sky-100'}`}>{isOverBudget ? 'Attenzione: Sforamento' : 'Capienza Disponibile'}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ALERT BOX ODS PENDENTI */}
            {pendingCount > 0 && (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
                            <AlertCircle size={24}/>
                        </div>
                        <div>
                            <h4 className="text-sm font-black text-amber-900 uppercase tracking-wide">Da Contabilizzare (Pendenti)</h4>
                            <p className="text-xs text-amber-800 font-medium">
                                Ci sono <strong>{pendingCount} OdS</strong> emessi ma non ancora inseriti in SAL.
                                <br/>Questi importi non compaiono nella colonna "Contabilizzato (SAL)" ma erodono il budget.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 bg-white/50 px-4 py-2 rounded-xl border border-amber-100">
                        <div className="text-right">
                            <p className="text-[10px] font-bold text-amber-600 uppercase">Importo Pendente</p>
                            <p className="text-xl font-black text-amber-800">{formatCurrency(pendingNetto)}</p>
                        </div>
                    </div>
                </div>
            )}

            <div className={`bg-white rounded-2xl border border-slate-200 overflow-hidden ${hideHeader ? '' : 'shadow-xl'}`}>
                <div className="px-6 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h3 className="font-black text-slate-700 uppercase tracking-widest text-xs flex items-center gap-2">
                        <TrendingDown size={16}/> Monitoraggio Analitico
                    </h3>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest">
                                <th className="text-left py-3 px-4 font-bold w-1/2">Voce di Spesa</th>
                                <th className="text-right py-3 px-4 font-bold">{authorizedTitle}</th>
                                <th className="text-right py-3 px-4 font-bold text-indigo-600">
                                    {customQEOverrides ? 'Assestato / Consuntivo' : 'Contabilizzato (SAL)'}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-600">
                            
                            {/* SEZIONE A */}
                            <Row label="A. Importo Lavori" isHeader />
                            {/* A.1 = Importo Base Gara */}
                            <Row label="a.1 Lavori a misura (Base Gara)" budget={authLavoriMisura} spent={certLavoriMisura} />
                            {/* A.1.1 = Manodopera */}
                            <Row label="a.1.1 Manodopera (non soggetta)" budget={authManodopera} spent={certManodopera} isIndent />
                            {/* A.2 = Sicurezza */}
                            <Row label="a.2 Oneri Sicurezza" budget={authSicurezza} spent={certSicurezza} />
                            
                            {/* Totale A = Importo Contrattuale */}
                            <Row label="Totale Lavori (A)" budget={authTotaleA} spent={certNetto} isMain />
                            
                            {/* SEZIONE B */}
                            <Row label="B. Somme a Disposizione" isHeader />
                            <Row label="b.1 Oneri DUVRI" budget={authDuvri} spent={duvriCert} />
                            <Row label="b.2 Spese Discarica / Accessori" budget={authDiscarica} spent={discaricaCert} />
                            <Row label="b.3 Imprevisti" budget={authImprevisti} spent={imprevistiCert} />
                            <Row label="b.4 Incentivi Tecnici (2%)" budget={authIncentivi} spent={incentiviCert} />
                            <Row label="b.5 IVA (22%)" budget={authIva} spent={ivaCert} />
                            <Row label="b.6 Contributo ANAC" budget={authAnac} spent={anacCert} />
                            
                            {/* Totale B */}
                            <Row label="Totale Somme a Disp. (B)" budget={authTotaleB} spent={totalB_Cert} isMain />

                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-900 text-white">
                                <td className="py-4 px-4 font-bold text-sm uppercase">TOTALE GENERALE (A + B)</td>
                                <td className="py-4 px-4 text-right text-slate-300 font-medium text-sm">{formatCurrency(authTotaleGenerale)}</td>
                                <td className="py-4 px-4 text-right text-emerald-400 font-black text-lg">{formatCurrency(totalSpentCert)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default LiveEconomicFramework;
