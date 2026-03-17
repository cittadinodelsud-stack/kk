import React, { useState } from 'react';
import { TrendingUp, Plus, Calculator, CheckCircle2, Save, AlertCircle, ArrowRight } from 'lucide-react';
import { AccordoQuadro, SAL, StatoOdS } from '../../../types';
import { formatCurrency, formatDate } from '../../../constants';
import { DataService } from '../../../services/mockDataService';

interface ContabilitaManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
}

const ContabilitaManager: React.FC<ContabilitaManagerProps> = ({ aq, onUpdate }) => {
  const [isSalModalOpen, setIsSalModalOpen] = useState(false);
  const [selectedOdS, setSelectedOdS] = useState<string[]>([]);
  const [editingOdS, setEditingOdS] = useState<Record<string, { lavori: number, manodopera: number, sicurezza: number }>>({});

  const pendingOdS = aq.ods.filter(o => o.stato === StatoOdS.EMESSO && !o.salRiferimento);
  const readyForSalOdS = pendingOdS.filter(o => o.importoNetto > 0);
  const totalSalEmessi = aq.sals.reduce((acc, s) => acc + s.importoNetto, 0);
  const avanzamentoPerc = aq.quadroEconomico.importoContrattuale > 0 ? (totalSalEmessi / aq.quadroEconomico.importoContrattuale) * 100 : 0;
  const ribassoAsta = aq.datiAmministrativi.ribassoAsta || 0;

  const handleEditStart = (id: string, current: any) => { if (!editingOdS[id]) setEditingOdS(prev => ({ ...prev, [id]: { lavori: current.importoLordo, manodopera: current.importoManodopera, sicurezza: current.importoSicurezza } })); };
  const handleValueChange = (id: string, field: 'lavori' | 'manodopera' | 'sicurezza', value: number) => { setEditingOdS(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } })); };

  const saveOdSAmounts = async (id: string) => {
      const values = editingOdS[id];
      if (!values) return;
      const baseSoggettaRibasso = Math.max(0, values.lavori - values.manodopera);
      const lavoriScontati = baseSoggettaRibasso * (1 - (ribassoAsta / 100));
      const importoNettoTotale = lavoriScontati + values.manodopera + values.sicurezza;
      const updatedList = aq.ods.map(o => o.id === id ? { ...o, importoLordo: values.lavori, importoManodopera: values.manodopera, importoSicurezza: values.sicurezza, importoNetto: importoNettoTotale } : o);
      const updatedAQ = { ...aq, ods: updatedList };
      await DataService.saveAQ(updatedAQ);
      onUpdate(updatedAQ);
      const newEditing = { ...editingOdS }; delete newEditing[id]; setEditingOdS(newEditing);
  };

  const handleCreateSAL = async () => {
    if (selectedOdS.length === 0) return;
    const odsObjects = aq.ods.filter(o => selectedOdS.includes(o.id));
    const importoNetto = odsObjects.reduce((acc, o) => acc + o.importoNetto, 0);
    const totaleLavoriBase = odsObjects.reduce((acc, o) => acc + o.importoLordo, 0);
    const ritenuta = importoNetto * 0.005;
    let recupero = 0;
    if (aq.datiAmministrativi.anticipazioneErogata) {
        const residuo = Math.max(0, aq.datiAmministrativi.importoAnticipazione - (aq.datiAmministrativi.recuperoTotale || 0));
        recupero = Math.min(importoNetto * 0.20, residuo);
    }
    const newSAL: SAL = { 
        id: `SAL-${Date.now()}`, 
        numero: aq.sals.length + 1, 
        dataRiferimento: new Date().toISOString().split('T')[0], 
        importoLordo: totaleLavoriBase, 
        importoNetto, 
        avanzamentoPerc: ((totalSalEmessi + importoNetto) / aq.quadroEconomico.importoContrattuale) * 100, 
        ritenutaGaranzia: ritenuta, 
        recuperoAnticipazione: recupero, 
        importoCertificato: importoNetto - ritenuta - recupero, 
        isContoFinale: false, 
        odsInclusi: selectedOdS,
        oneriAccessori: [] 
    };
    const updatedOdS = aq.ods.map(o => selectedOdS.includes(o.id) ? { ...o, stato: StatoOdS.COMPLETATO, salRiferimento: newSAL.id } : o);
    onUpdate({ ...aq, ods: updatedOdS, sals: [...aq.sals, newSAL], datiAmministrativi: { ...aq.datiAmministrativi, recuperoTotale: (aq.datiAmministrativi.recuperoTotale || 0) + recupero } });
    setIsSalModalOpen(false); setSelectedOdS([]);
  };

  return (
    <div className="space-y-10 animate-in slide-in-from-bottom-4">
      <div className="bg-slate-900 rounded-[2rem] p-8 text-white shadow-2xl"><div className="flex justify-between items-start mb-6"><div><h3 className="text-3xl font-black tracking-tighter mb-1">{formatCurrency(totalSalEmessi)}</h3><p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Totale Lavori Eseguiti (Netto)</p></div><div className="text-right"><p className="text-2xl font-black text-blue-400">{avanzamentoPerc.toFixed(2)}%</p></div></div><div className="h-4 bg-white/10 rounded-full overflow-hidden border border-white/5"><div className="h-full bg-blue-500 rounded-full" style={{ width: `${avanzamentoPerc}%` }}></div></div></div>
      <div className="space-y-4">
          <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden"><table className="w-full text-sm"><thead><tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest"><th className="text-left p-4 pl-6 font-black">OdS Emesso</th><th className="text-right p-4 font-black">Imp. Lavori</th><th className="text-right p-4 font-black">Manodopera</th><th className="text-right p-4 font-black">Sicurezza</th><th className="text-right p-4 font-black bg-slate-100">Netto</th><th className="p-4"></th></tr></thead><tbody className="divide-y divide-slate-50">{pendingOdS.map(ods => { const isEditing = !!editingOdS[ods.id]; const values = editingOdS[ods.id] || { lavori: ods.importoLordo, manodopera: ods.importoManodopera, sicurezza: ods.importoSicurezza }; const currentNetto = (Math.max(0, values.lavori - values.manodopera) * (1 - (ribassoAsta / 100))) + values.manodopera + values.sicurezza; return (<tr key={ods.id} className="hover:bg-slate-50"><td className="p-4 pl-6 font-bold">{ods.numero} - {ods.oggetto}</td><td className="p-4"><input type="number" value={isEditing ? values.lavori : ods.importoLordo} onFocus={() => handleEditStart(ods.id, ods)} onChange={e => handleValueChange(ods.id, 'lavori', parseFloat(e.target.value))} className="w-full text-right bg-slate-50 rounded p-2"/></td><td className="p-4"><input type="number" value={isEditing ? values.manodopera : ods.importoManodopera} onFocus={() => handleEditStart(ods.id, ods)} onChange={e => handleValueChange(ods.id, 'manodopera', parseFloat(e.target.value))} className="w-full text-right bg-slate-50 rounded p-2"/></td><td className="p-4"><input type="number" value={isEditing ? values.sicurezza : ods.importoSicurezza} onFocus={() => handleEditStart(ods.id, ods)} onChange={e => handleValueChange(ods.id, 'sicurezza', parseFloat(e.target.value))} className="w-full text-right bg-slate-50 rounded p-2"/></td><td className="p-4 text-right font-black text-blue-600 bg-slate-50">{formatCurrency(currentNetto)}</td><td className="p-4">{isEditing && <button onClick={() => saveOdSAmounts(ods.id)} className="p-2 bg-purple-600 text-white rounded"><Save size={16}/></button>}</td></tr>); })}</tbody></table></div>
      </div>
      <div className="space-y-4 pt-6 border-t border-slate-200">
          <div className="flex justify-between"><h4 className="font-black text-slate-800 text-sm uppercase">Registro SAL</h4><button onClick={() => setIsSalModalOpen(true)} disabled={readyForSalOdS.length === 0} className="bg-blue-600 text-white px-6 py-3 rounded-xl text-xs font-black uppercase flex items-center gap-2"><Plus size={16}/> Nuovo SAL</button></div>
          <div className="space-y-3">{aq.sals.map(sal => (<div key={sal.id} className="bg-white p-6 rounded-[2rem] border shadow-sm flex justify-between"><div className="flex gap-4"><div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-black">#{sal.numero}</div><div><p className="font-black text-lg">{formatCurrency(sal.importoNetto)}</p><span className="text-xs text-slate-400">{formatDate(sal.dataRiferimento)}</span></div></div><p className="font-black text-green-600 text-lg">{formatCurrency(sal.importoCertificato)}</p></div>))}</div>
      </div>
      {isSalModalOpen && (<div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4"><div className="bg-white w-full max-w-2xl rounded-3xl p-8"><h3 className="text-xl font-black mb-6">Composizione SAL</h3><div className="space-y-2 mb-8">{readyForSalOdS.map(ods => (<label key={ods.id} className="flex items-center gap-4 p-4 border rounded-2xl cursor-pointer"><input type="checkbox" checked={selectedOdS.includes(ods.id)} onChange={e => { if(e.target.checked) setSelectedOdS([...selectedOdS, ods.id]); else setSelectedOdS(selectedOdS.filter(id => id !== ods.id)); }} className="w-5 h-5"/><span>OdS {ods.numero} - {formatCurrency(ods.importoNetto)}</span></label>))}</div><div className="flex gap-3"><button onClick={() => setIsSalModalOpen(false)} className="flex-1 py-4 bg-slate-100 font-bold rounded-2xl">Annulla</button><button onClick={handleCreateSAL} className="flex-[2] bg-blue-600 text-white font-black rounded-2xl">Emetti SAL</button></div></div></div>)}
    </div>
  );
};

export default ContabilitaManager;