
import React from 'react';
import { PeriziaVariante, StatoVariante } from '../../../../../../types';
import { formatCurrency } from '../../../../../../constants';
import { 
    CheckCircle2, FileText, AlertTriangle, ShieldCheck, 
    FileSignature, FileCheck, Clock, Coins, BookOpen, Percent
} from 'lucide-react';

interface Step3Props {
    draft: PeriziaVariante;
}

const Step3Summary: React.FC<Step3Props> = ({ draft }) => {
    const isApproved = draft.stato === StatoVariante.APPROVATA;

    // --- CALCOLI KPI ---
    // 1. Incremento Importi (Lavori + Sicurezza)
    const deltaLavoriNetto = (draft.deltaLavori || 0) + (draft.deltaSicurezza || 0);
    const isNegativeAmount = deltaLavoriNetto < 0;

    // 2. Base Calcolo Percentuale (QE Pre-Variante Importo Contrattuale)
    const baseImporto = draft.quadroEconomicoPre?.importoContrattuale || 1;
    const percentualeIncremento = (deltaLavoriNetto / baseImporto) * 100;

    // 3. Normativa (Logica Semplificata basata su %)
    // < 20% = Art. 120 c.9 (Quinto d'Obbligo)
    // > 20% = Art. 120 c.2 (Variante in Corso d'Opera)
    const riferimentoNormativo = Math.abs(percentualeIncremento) <= 20 
        ? "Art. 120 c.9 (Quinto d'Obbligo)" 
        : "Art. 120 c.2 (In corso d'opera)";

    // --- CHECKLIST DOCUMENTI ---
    const docs = [
        { label: "Relazione del RUP", check: !!draft.relazioneGenerata, icon: FileText },
        { label: "Relazione del DL & Giustificativa", check: !!draft.relazioneVarianteGenerata, icon: FileText },
        { label: "Atto di Sottomissione", check: !!draft.attoSottomissioneGenerato, icon: FileSignature },
    ];
    const missingDocs = docs.filter(d => !d.check).length;
    const isReady = missingDocs === 0;

    // --- KPI CARD COMPONENT ---
    const KpiCard = ({ label, value, sub, icon: Icon, colorClass }: any) => (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4 hover:border-indigo-200 transition-all">
            <div className={`p-3 rounded-xl shrink-0 ${colorClass}`}>
                <Icon size={24} />
            </div>
            <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{label}</p>
                <p className="text-xl font-black text-slate-800 tracking-tight">{value}</p>
                {sub && <p className="text-xs text-slate-500 font-medium mt-1">{sub}</p>}
            </div>
        </div>
    );

    if (isApproved) {
        return (
            <div className="flex flex-col items-center justify-center py-12 animate-in fade-in zoom-in-95">
                <div className="w-24 h-24 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-100">
                    <CheckCircle2 size={48} strokeWidth={2.5}/>
                </div>
                <h3 className="text-3xl font-black text-emerald-900 uppercase tracking-tight mb-2">Variante Approvata</h3>
                <p className="text-emerald-700 font-medium text-lg max-w-md text-center mb-8">
                    La perizia n. {draft.numero} è stata consolidata. Il Quadro Economico generale è stato aggiornato.
                </p>
                <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm flex gap-8">
                    <div className="text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Nuovo Importo Contratto</p>
                        <p className="text-xl font-black text-slate-800">{formatCurrency(draft.quadroEconomicoPost?.importoContrattuale || 0)}</p>
                    </div>
                    <div className="w-px bg-slate-100"></div>
                    <div className="text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Data Approvazione</p>
                        <p className="text-xl font-black text-slate-800">{new Date().toLocaleDateString()}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 pb-10">
            
            <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg"><BookOpen size={20}/></div>
                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Riepilogo Generale Perizia</h3>
            </div>

            {/* DASHBOARD KPI */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 1. INCREMENTO TEMPI */}
                <KpiCard 
                    label="Incremento Tempi" 
                    value={draft.impattoTempi > 0 ? `+${draft.impattoTempi} Giorni` : "Invariati"} 
                    sub="Proroga contrattuale"
                    icon={Clock} 
                    colorClass="bg-blue-100 text-blue-600"
                />

                {/* 2. INCREMENTO IMPORTI */}
                <KpiCard 
                    label="Incremento Importo Lavori" 
                    value={formatCurrency(deltaLavoriNetto)} 
                    sub="Delta su Lavori e Sicurezza"
                    icon={Coins} 
                    colorClass={isNegativeAmount ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"}
                />

                {/* 3. NORMATIVA */}
                <KpiCard 
                    label="Riferimento Normativo" 
                    value={riferimentoNormativo} 
                    sub="D.Lgs. 36/2023"
                    icon={BookOpen} 
                    colorClass="bg-purple-100 text-purple-600"
                />

                {/* 4. PERCENTUALE */}
                <KpiCard 
                    label="Percentuale Incremento" 
                    value={`${percentualeIncremento > 0 ? '+' : ''}${percentualeIncremento.toFixed(2)}%`} 
                    sub="Rispetto al Contratto Vigente"
                    icon={Percent} 
                    colorClass="bg-slate-100 text-slate-600"
                />
            </div>

            <div className="h-px bg-slate-200 my-6"></div>

            {/* SEZIONE VALIDAZIONE DOCUMENTALE */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                {/* CHECKLIST */}
                <div className="xl:col-span-7 space-y-6">
                    <div className={`bg-white rounded-[2rem] border-2 p-6 shadow-sm ${isReady ? 'border-emerald-100' : 'border-amber-100'}`}>
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                            <div className={`p-2 rounded-xl ${isReady ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                <ShieldCheck size={20}/>
                            </div>
                            <div>
                                <h4 className="text-sm font-black text-slate-800 uppercase tracking-wide">Validazione Atti</h4>
                                <p className="text-[10px] text-slate-400 font-bold uppercase">
                                    {isReady ? 'Tutti i documenti pronti' : `${missingDocs} Documenti Mancanti`}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            {docs.map((doc, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <doc.icon size={16} className="text-slate-400"/>
                                        <span className="text-xs font-bold text-slate-700">{doc.label}</span>
                                    </div>
                                    {doc.check ? (
                                        <div className="bg-emerald-500 text-white p-1 rounded-full"><CheckCircle2 size={12}/></div>
                                    ) : (
                                        <div className="bg-slate-200 text-slate-400 p-1 rounded-full"><AlertTriangle size={12}/></div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {!isReady && (
                            <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-100 flex items-start gap-3">
                                <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5"/>
                                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                    Attenzione: Non puoi procedere all'approvazione formale senza aver generato tutti i documenti obbligatori.
                                    <br/><strong className="text-amber-900 cursor-pointer underline hover:text-amber-700">Torna alla sezione Atti Amm.</strong>
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* NOTE APPROVAZIONE */}
                <div className="xl:col-span-5">
                    <div className="bg-slate-50 rounded-[2rem] border border-slate-200 p-6 h-full">
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <FileCheck size={14}/> Effetti dell'Approvazione
                        </h4>
                        <ul className="space-y-4">
                            <li className="flex gap-3 text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                <div className="mt-0.5"><CheckCircle2 size={14} className="text-emerald-500"/></div>
                                <span><strong>Consolidamento:</strong> La perizia non sarà più modificabile e diventerà parte integrante del contratto.</span>
                            </li>
                            <li className="flex gap-3 text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                <div className="mt-0.5"><CheckCircle2 size={14} className="text-emerald-500"/></div>
                                <span><strong>Aggiornamento QE:</strong> Il Quadro Economico generale verrà sovrascritto con i valori "Post-Variante".</span>
                            </li>
                            <li className="flex gap-3 text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                <div className="mt-0.5"><CheckCircle2 size={14} className="text-emerald-500"/></div>
                                <span><strong>Contabilità:</strong> Verranno aggiornati i plafond residui per i futuri SAL e OdS.</span>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Step3Summary;
