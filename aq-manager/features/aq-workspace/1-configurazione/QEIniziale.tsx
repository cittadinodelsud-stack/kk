
import React, { useEffect, useState } from 'react';
import { Calculator, AlertCircle, TrendingDown, Coins, Info, ShieldAlert, AlertTriangle, Lock } from 'lucide-react';
import { AccordoQuadro, StatoCantiere } from '../../../types';
import { formatCurrency, formatDate } from '../../../constants';

// --- COMPONENTI UI ESTRATTI (COMPACT VERSION) ---

const InputCell = ({ value, fieldKey, bold = false, readonly = false, isAdmin = false, onRequestChange }: any) => (
    <div className="flex items-center justify-end gap-2 group w-full h-full">
        <input 
            type="number" step="0.01" 
            value={value === 0 ? '' : value} 
            onChange={e => {
                const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                onRequestChange(fieldKey, val, isAdmin);
            }}
            readOnly={readonly}
            className={`w-full text-right bg-transparent border-b border-transparent focus:border-indigo-500 focus:ring-0 px-1 py-0 outline-none transition-all text-sm
                ${bold ? 'font-black text-slate-900' : 'font-medium text-slate-700'} 
                ${readonly ? 'cursor-default text-slate-500' : 'hover:border-slate-300'}
            `}
            placeholder="0,00"
        />
        <span className="text-slate-400 font-medium text-xs select-none">€</span>
    </div>
);

interface QEInizialeProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
}

const QEIniziale: React.FC<QEInizialeProps> = ({ aq, onUpdate }) => {
  const qe = aq.quadroEconomico;
  const admin = aq.datiAmministrativi;

  const [criticalModal, setCriticalModal] = useState<{ isOpen: boolean, field: string | null, value: number | null }>({ isOpen: false, field: null, value: null });
  const [toastWarning, setToastWarning] = useState<string | null>(null);

  // Stato e Controlli
  const hasAccounting = aq.sals && aq.sals.length > 0;
  const isWorkActive = aq.stato !== StatoCantiere.NON_INIZIATO;

  // Effetto per il calcolo automatico dei totali
  useEffect(() => {
    // CALCOLO BASE (A)
    const plafondLavori = qe.importoBaseGara || 0; // a.1
    const plafondSicurezza = qe.importoSicurezza || 0; // a.2
    
    // FORMULA RICHIESTA: TOTALE A = a.1 + a.2
    const nuovoImportoContrattuale = plafondLavori + plafondSicurezza;

    // Calcolo ribasso (informativo per contabilità, non cambia il QE Start Lordo)
    const manodopera = qe.importoManodopera || 0;
    const soggettiRibasso = Math.max(0, plafondLavori - manodopera);

    // CALCOLO SOMME A DISPOSIZIONE (B)
    const incentivi = nuovoImportoContrattuale * 0.02; // 2% su A
    const iva = nuovoImportoContrattuale * ((qe.aliquotaIva || 22) / 100); // IVA su A (base 22%)
    
    const oneriDuvri = qe.importoDuvri || 0;
    const speseDiscarica = qe.speseDiscarica || 0;
    const imprevisti = qe.imprevisti || 0;
    const contributoAnac = qe.contributoAnac || 0;

    const nuoveSommeB = oneriDuvri + speseDiscarica + imprevisti + incentivi + iva + contributoAnac;

    // CALCOLO TOTALE GENERALE
    const nuovoTotaleComplessivo = nuovoImportoContrattuale + nuoveSommeB;

    // VERIFICA DIFFERENZE E UPDATE
    const hasDiff = (val1: number, val2: number) => Math.abs((val1 || 0) - (val2 || 0)) > 0.01;

    if (
        hasDiff(qe.importoContrattuale, nuovoImportoContrattuale) ||
        hasDiff(qe.importoLavoriSoggettiRibasso, soggettiRibasso) ||
        hasDiff(qe.calcoloIva, iva) ||
        hasDiff(qe.incentiviFunzioniTecniche, incentivi) ||
        hasDiff(qe.sommeDisposizioneTotale, nuoveSommeB) ||
        hasDiff(qe.totaleComplessivo, nuovoTotaleComplessivo)
    ) {
        const newQE = { 
            ...qe,
            importoContrattuale: nuovoImportoContrattuale,
            importoLavoriSoggettiRibasso: soggettiRibasso,
            calcoloIva: iva,
            incentiviFunzioniTecniche: incentivi,
            sommeDisposizioneTotale: nuoveSommeB,
            totaleComplessivo: nuovoTotaleComplessivo
        };
        onUpdate({ ...aq, quadroEconomico: newQE });
    }
  }, [
      // Dipendenze Input Utente
      qe.importoBaseGara, 
      qe.importoSicurezza, 
      qe.importoManodopera, 
      qe.importoDuvri, 
      qe.speseDiscarica, 
      qe.imprevisti, 
      qe.contributoAnac, 
      qe.aliquotaIva,
      // Dipendenze Calcolate (per evitare loop infiniti controlliamo i valori grezzi)
      qe.importoContrattuale,
      qe.calcoloIva,
      qe.incentiviFunzioniTecniche,
      qe.sommeDisposizioneTotale,
      qe.totaleComplessivo
  ]);

  // LOGICA DI MODIFICA SICURA
  const requestChange = (field: string, value: number, isAdministrative: boolean = false) => {
      // 1. Caso CRITICO: Esistono SAL contabilizzati -> BLOCCO TOTALE
      if (hasAccounting) {
          setCriticalModal({ isOpen: true, field: null, value: null }); // Solo visualizzazione blocco
          return;
      }

      // 2. Caso LIGHT: Cantiere attivo ma nessun SAL
      if (isWorkActive) {
          setToastWarning("Attenzione: Modificando gli importi cambieranno le percentuali di avanzamento.");
          setTimeout(() => setToastWarning(null), 4000);
      }

      // Eseguiamo la modifica
      executeChange(isAdministrative ? `ADMIN:${field}` : field, value);
  };

  const executeChange = (fieldKey: string, value: number) => {
      if (fieldKey.startsWith('ADMIN:')) {
          const actualField = fieldKey.split(':')[1];
          onUpdate({ ...aq, datiAmministrativi: { ...aq.datiAmministrativi, [actualField]: value } });
      } else {
          onUpdate({ ...aq, quadroEconomico: { ...aq.quadroEconomico, [fieldKey]: value } });
      }
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 relative pb-24">
        
        {/* HERO CARDS COMPACT */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-indigo-600 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden flex items-center justify-between">
                <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none"><Calculator size={100}/></div>
                <div>
                    <p className="text-indigo-200 font-bold uppercase text-[10px] tracking-widest mb-0.5">Quadro A (Lavori + Sicurezza)</p>
                    <h2 className="text-lg font-black tracking-tight leading-none">Plafond Lavori</h2>
                </div>
                <div className="text-right z-10">
                    <p className="text-3xl font-black tracking-tight">{formatCurrency(qe.importoContrattuale)}</p>
                </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm relative overflow-hidden flex items-center justify-between">
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none"><Coins size={100}/></div>
                <div>
                    <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mb-0.5">Totale Generale (A + B)</p>
                    <h2 className="text-lg font-black tracking-tight text-slate-800 leading-none">Quadro Economico</h2>
                </div>
                <div className="text-right z-10">
                    <p className="text-3xl font-black tracking-tight text-emerald-600">{formatCurrency(qe.totaleComplessivo)}</p>
                </div>
            </div>
        </div>

        {toastWarning && (
            <div className="bg-amber-100 border-l-4 border-amber-500 text-amber-900 p-3 rounded-r shadow-md animate-in slide-in-from-top-2 absolute top-0 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2">
                <AlertTriangle size={18}/>
                <span className="text-sm font-bold">{toastWarning}</span>
            </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-3 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center bg-slate-50/50 gap-4">
                <h3 className="font-black text-slate-700 uppercase tracking-widest text-xs flex items-center gap-2">
                    <TrendingDown size={16}/> Dettaglio Voci
                </h3>
                <div className="text-[10px] bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg font-bold flex items-center gap-2 border border-blue-100">
                    <Info size={12}/> 
                    <span>Ribasso ({admin.ribassoAsta}%) applicato in fase contabile (OdS)</span>
                </div>
            </div>
            
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest">
                            <th className="text-left py-2 px-4 font-bold w-2/3">Descrizione Voce</th>
                            <th className="text-right py-2 px-4 font-bold">Importo (€)</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                        {/* SEZIONE A */}
                        <tr className="bg-slate-100/50">
                            <td className="py-2 px-4 font-black text-slate-800 uppercase text-xs tracking-wider" colSpan={2}>
                                A. Importo Lavori
                            </td>
                        </tr>
                        
                        <tr>
                            <td className="py-2 px-4 pl-8 font-medium text-slate-700">a.1 Lavori a misura (soggetti a ribasso)</td>
                            <td className="py-2 px-4 w-48 bg-slate-50/30"><InputCell value={qe.importoBaseGara} fieldKey='importoBaseGara' onRequestChange={requestChange} /></td>
                        </tr>
                        <tr>
                            <td className="py-2 px-4 pl-8 font-medium text-slate-700">a.1.1 Manodopera (non soggetta)</td>
                            <td className="py-2 px-4 w-48 bg-slate-50/30"><InputCell value={qe.importoManodopera} fieldKey='importoManodopera' onRequestChange={requestChange} /></td>
                        </tr>
                        <tr>
                            <td className="py-2 px-4 pl-8 font-medium text-slate-700">a.2 Oneri Sicurezza (non soggetti)</td>
                            <td className="py-2 px-4 w-48 bg-slate-50/30"><InputCell value={qe.importoSicurezza} fieldKey='importoSicurezza' onRequestChange={requestChange} /></td>
                        </tr>
                        
                        {/* RIBASSO INPUT */}
                        <tr className="bg-blue-50/20">
                            <td className="py-2 px-4 pl-8 font-bold text-blue-700">Ribasso d'Asta (%)</td>
                            <td className="py-2 px-4 w-48">
                                <div className="flex items-center justify-end gap-1 group">
                                    <input 
                                        type="number" step="0.001" 
                                        value={admin.ribassoAsta === 0 ? '' : admin.ribassoAsta} 
                                        onChange={e => requestChange('ribassoAsta', e.target.value === '' ? 0 : parseFloat(e.target.value), true)} 
                                        className="w-16 text-right font-bold text-blue-600 bg-transparent border-b border-transparent focus:border-blue-400 py-0 outline-none text-sm group-hover:border-blue-200" 
                                        placeholder="0"
                                    />
                                    <span className="text-blue-600 font-bold text-xs select-none">%</span>
                                </div>
                            </td>
                        </tr>

                        <tr className="bg-indigo-50/30 border-t border-indigo-100">
                            <td className="py-4 px-4 pl-8 font-black text-indigo-900 uppercase text-base">TOTALE LAVORI (A)</td>
                            <td className="py-4 px-4 text-right font-black text-indigo-700 text-lg">{formatCurrency(qe.importoContrattuale)}</td>
                        </tr>
                        
                        {/* SEZIONE B */}
                        <tr className="bg-slate-100/50 border-t-2 border-white">
                            <td className="py-2 px-4 font-black text-slate-800 uppercase text-xs tracking-wider" colSpan={2}>
                                B. Somme a Disposizione
                            </td>
                        </tr>

                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-4 pl-8 text-slate-700 font-medium">b.1 Oneri DUVRI</td>
                            <td className="py-2 px-4 w-48"><InputCell value={qe.importoDuvri} fieldKey="importoDuvri" onRequestChange={requestChange} /></td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-4 pl-8 text-slate-700 font-medium">b.2 Spese Discarica / Accessori</td>
                            <td className="py-2 px-4 w-48"><InputCell value={qe.speseDiscarica} fieldKey="speseDiscarica" onRequestChange={requestChange} /></td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-4 pl-8 text-slate-700 font-medium">b.3 Imprevisti</td>
                            <td className="py-2 px-4 w-48"><InputCell value={qe.imprevisti} fieldKey="imprevisti" onRequestChange={requestChange} /></td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-4 pl-8 font-medium text-slate-700">b.4 Incentivi Tecnici (2% di A)</td>
                            <td className="py-2 px-4 text-right text-slate-700 font-medium text-sm cursor-not-allowed select-none">{formatCurrency(qe.incentiviFunzioniTecniche)}</td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-4 pl-8 font-medium text-slate-700">b.5 IVA (22% su A)</td>
                            <td className="py-2 px-4 text-right text-slate-700 font-medium text-sm cursor-not-allowed select-none">{formatCurrency(qe.calcoloIva)}</td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="py-2 px-4 pl-8 text-slate-700 font-medium">b.6 Contributo ANAC</td>
                            <td className="py-2 px-4 w-48"><InputCell value={qe.contributoAnac} fieldKey="contributoAnac" onRequestChange={requestChange} /></td>
                        </tr>

                        <tr className="bg-slate-100 border-t border-slate-200">
                            <td className="py-4 px-4 pl-8 font-black text-slate-800 uppercase text-base">TOTALE SOMME A DISPOSIZIONE (B)</td>
                            <td className="py-4 px-4 text-right font-black text-slate-800 text-lg">{formatCurrency(qe.sommeDisposizioneTotale)}</td>
                        </tr>
                    </tbody>
                    <tfoot>
                        <tr className="bg-slate-900 text-white">
                            <td className="py-4 px-4 font-bold text-sm uppercase">TOTALE GENERALE (A + B)</td>
                            <td className="py-4 px-4 text-right font-black text-emerald-400 text-lg">{formatCurrency(qe.totaleComplessivo)}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>

        {/* MODALE DI BLOCCO SICUREZZA - CRITICAL */}
        {criticalModal.isOpen && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setCriticalModal({ isOpen: false, field: null, value: null })}></div>
                <div className="bg-white w-full max-w-md rounded-2xl p-6 relative z-10 border-4 border-red-100 shadow-2xl animate-in zoom-in-95">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 rounded-xl bg-red-100 text-red-600">
                            <ShieldAlert size={28}/>
                        </div>
                        <h3 className="text-lg font-black uppercase tracking-tight text-red-800">
                            Modifica Vietata
                        </h3>
                    </div>
                    
                    <p className="text-xs text-slate-600 font-medium mb-4 leading-relaxed">
                        Non è possibile modificare gli importi base del contratto perché esistono già <strong>{aq.sals.length} SAL contabilizzati</strong>.
                        Modificare questi dati corromperebbe irreparabilmente i calcoli percentuali dei pagamenti già emessi.
                    </p>

                    <div className="bg-slate-50 rounded-xl p-3 mb-4 border border-slate-200">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Elementi Bloccanti:</p>
                        <ul className="space-y-1 max-h-24 overflow-y-auto custom-scrollbar">
                            {aq.sals.map(sal => (
                                <li key={sal.id} className="flex items-center gap-2 text-[10px] font-bold text-slate-700">
                                    <Lock size={10} className="text-red-400"/> SAL n. {sal.numero} del {formatDate(sal.dataRiferimento)}
                                </li>
                            ))}
                        </ul>
                    </div>

                    <button onClick={() => setCriticalModal({ isOpen: false, field: null, value: null })} className="w-full py-3 bg-slate-100 font-bold rounded-xl text-slate-600 hover:bg-slate-200 transition-colors uppercase text-[10px] tracking-wider">
                        Ho capito
                    </button>
                </div>
            </div>
        )}
    </div>
  );
};

export default QEIniziale;
