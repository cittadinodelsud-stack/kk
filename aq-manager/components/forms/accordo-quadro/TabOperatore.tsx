
import React from 'react';
import { Briefcase, HardHat, Building2, MapPin, User, CreditCard, Mail, AtSign, Phone, FileBadge } from 'lucide-react';
import { AccordoQuadro } from '../../../types';

// --- COMPONENTI UI BASE ---

const IconInput = ({ icon: Icon, value, onChange, required, placeholder, type = 'text', readOnly = false }: any) => {
    const baseClass = "w-full rounded-2xl p-4 pl-12 text-lg text-slate-900 transition-all outline-none shadow-sm";
    const statusClass = (required && (!value || value.toString().trim() === ''))
      ? "border-red-300 bg-red-50 focus:ring-4 focus:ring-red-100 placeholder:text-red-300 border-2" 
      : (readOnly 
          ? "border-slate-200 bg-slate-50 opacity-70 cursor-not-allowed border-2" 
          : "border-emerald-200 bg-white focus:ring-4 focus:ring-emerald-100 focus:border-emerald-400 border-2 hover:border-emerald-300");

    return (
        <div className="relative group">
            <div className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${readOnly ? 'text-slate-400' : 'text-emerald-300 group-focus-within:text-emerald-500'}`}>
                <Icon size={24} />
            </div>
            <input 
                type={type}
                value={value || ''} 
                onChange={onChange}
                readOnly={readOnly}
                className={`${baseClass} ${statusClass}`}
                placeholder={placeholder}
            />
        </div>
    );
};

interface TabOperatoreProps {
  formData: Partial<AccordoQuadro>;
  updateNested: (section: keyof AccordoQuadro, field: string, value: any) => void;
}

const TabOperatore: React.FC<TabOperatoreProps> = ({ formData, updateNested }) => {
  const isLocked = !!formData.isConfigLocked;

  // --- RENDER VIEW UNIFICATA ---

  const EditableLabel = ({ label, required = false }: { label: string, required?: boolean }) => (
      <label className={`block text-xs font-bold uppercase mb-2 flex items-center gap-1.5 ${isLocked ? 'text-slate-400' : 'text-emerald-500'}`}>
          {label} {required && <span className="text-red-500 text-xl leading-none">*</span>}
      </label>
  );

  return (
    <div className="animate-in fade-in duration-300 pb-16">
        <div className="grid grid-cols-2 gap-8">
            <div className="col-span-2">
                <EditableLabel label="Ragione Sociale" required/>
                <IconInput 
                    icon={Building2}
                    required 
                    readOnly={isLocked}
                    value={formData.operatore?.ragioneSociale} 
                    onChange={(e: any) => updateNested('operatore', 'ragioneSociale', e.target.value)} 
                />
            </div>
            <div className="col-span-2">
                <EditableLabel label="Sede Legale" required/>
                <IconInput 
                    icon={MapPin}
                    required
                    readOnly={isLocked}
                    value={formData.operatore?.sedeLegale} 
                    onChange={(e: any) => updateNested('operatore', 'sedeLegale', e.target.value)} 
                />
            </div>
            <div>
                <EditableLabel label="Legale Rappresentante" required/>
                <IconInput 
                    icon={User}
                    required
                    readOnly={isLocked}
                    value={formData.operatore?.legaleRappresentante} 
                    onChange={(e: any) => updateNested('operatore', 'legaleRappresentante', e.target.value)} 
                />
            </div>
            <div>
                <EditableLabel label="Partita IVA" required/>
                <IconInput 
                    icon={CreditCard}
                    required 
                    readOnly={isLocked}
                    value={formData.operatore?.piva} 
                    onChange={(e: any) => updateNested('operatore', 'piva', e.target.value)} 
                />
            </div>
            <div>
                <EditableLabel label="PEC"/>
                <IconInput 
                    icon={AtSign}
                    type="email"
                    readOnly={isLocked}
                    value={formData.operatore?.pec} 
                    onChange={(e: any) => updateNested('operatore', 'pec', e.target.value)} 
                    placeholder="indirizzo@pec.it"
                />
            </div>
            <div>
                <EditableLabel label="E-mail"/>
                <IconInput 
                    icon={Mail}
                    type="email"
                    readOnly={isLocked}
                    value={formData.operatore?.email} 
                    onChange={(e: any) => updateNested('operatore', 'email', e.target.value)} 
                    placeholder="info@impresa.it"
                />
            </div>
            <div>
                <EditableLabel label="Telefono Ufficio"/>
                <IconInput 
                    icon={Phone}
                    type="tel"
                    readOnly={isLocked}
                    value={formData.operatore?.telefono} 
                    onChange={(e: any) => updateNested('operatore', 'telefono', e.target.value)} 
                />
            </div>

            {/* Direttore di Cantiere */}
            <div className={`col-span-2 rounded-[2.5rem] p-8 border shadow-sm mt-4 bg-emerald-50 border-emerald-100 ${isLocked ? 'opacity-80' : ''}`}>
                <div className="flex items-center gap-4 mb-6">
                    <div className="p-3 bg-emerald-100 rounded-2xl text-emerald-600"><HardHat size={28}/></div>
                    <div>
                        <h4 className="text-lg font-black text-emerald-800 uppercase tracking-wider">Direzione di Cantiere</h4>
                        <div className="flex items-center gap-3 mt-1">
                            <input 
                                type="checkbox" 
                                disabled={isLocked}
                                checked={formData.operatore?.hasDirettoreCantiere} 
                                onChange={e => updateNested('operatore', 'hasDirettoreCantiere', e.target.checked)} 
                                className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500 bg-white disabled:opacity-50"
                            />
                            <label className="text-sm font-bold text-emerald-700">È stato nominato un Direttore di Cantiere?</label>
                        </div>
                    </div>
                </div>

                {formData.operatore?.hasDirettoreCantiere && (
                    <div className="grid grid-cols-2 gap-8 animate-in fade-in slide-in-from-top-2">
                        <div className="col-span-1">
                            <EditableLabel label="Nome e Cognome"/>
                            <IconInput 
                                icon={User}
                                readOnly={isLocked}
                                value={formData.operatore?.direttoreCantiere} 
                                onChange={(e: any) => updateNested('operatore', 'direttoreCantiere', e.target.value)} 
                            />
                        </div>
                        <div className="col-span-1">
                            <EditableLabel label="Telefono Diretto"/>
                            <IconInput 
                                icon={Phone}
                                type="tel"
                                readOnly={isLocked}
                                value={formData.operatore?.telefonoDirettoreCantiere} 
                                onChange={(e: any) => updateNested('operatore', 'telefonoDirettoreCantiere', e.target.value)} 
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default TabOperatore;
