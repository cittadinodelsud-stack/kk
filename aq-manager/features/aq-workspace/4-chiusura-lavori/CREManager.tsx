
import React, { useState, useEffect } from 'react';
import { ShieldCheck, ArrowLeft, Lock, Unlock, Database, Calculator, FileText, CheckCircle2 } from 'lucide-react';
import { AccordoQuadro, StatoDocumento, CertificatoRegolareEsecuzione, User, StatoCantiere } from '../../../types';
import { GeminiService } from '../../../services/geminiService';
import { DataService } from '../../../services/mockDataService';
import DocumentEditor from '../../../components/shared/DocumentEditor';

import Step1Preliminary from './steps/Step1Preliminary';
import Step2Economic from './steps/Step2Economic';
import Step3Documents from './steps/Step3Documents';

// --- MAIN COMPONENT ---

interface CREManagerProps {
  aq: AccordoQuadro;
  onUpdate: (updatedAQ: AccordoQuadro) => void;
  onExit: () => void;
  currentUser: User;
}

type CREStep = 'PRELIMINARI' | 'ECONOMICI' | 'REDIGI';

const CREManager: React.FC<CREManagerProps> = ({ aq, onUpdate, onExit, currentUser }) => {
    // STATE
    const [currentStep, setCurrentStep] = useState<CREStep>('PRELIMINARI');
    const [editorConfig, setEditorConfig] = useState<{ title: string, content: string, field: keyof CertificatoRegolareEsecuzione, status: StatoDocumento } | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    // FORM DATA INIT
    const [formData, setFormData] = useState<Partial<CertificatoRegolareEsecuzione>>({
        qualitaLavori: 'BUONA',
        infortuni: false,
        riserveImpresa: false,
        subappalti: false,
        subaffidamenti: false,
        asbuilt: false, 
        dico: false,    
        posaOpera: false,
        congruitaManodopera: false,
        ...aq.cre 
    });

    // Helper State Lists for Step 1 (Serialization handling)
    const parseList = (str?: string) => str ? str.split('\n').filter(s => s.startsWith('•')).map((s, i) => ({ id: `old-${i}`, description: s.replace('• ', ''), linkedOds: [] })) : [];
    
    // Technical Docs Lists
    const [asbuiltList, setAsbuiltList] = useState<any[]>(parseList(aq.cre?.listaAsbuilt));
    const [dicoList, setDicoList] = useState<any[]>(parseList(aq.cre?.listaDico));
    const [posaList, setPosaList] = useState<any[]>(parseList(aq.cre?.listaPosaOpera));

    // Subcontractors Lists
    const [subappaltiList, setSubappaltiList] = useState<any[]>(parseList(aq.cre?.descrizioneSubappalti));
    const [subaffidamentiList, setSubaffidamentiList] = useState<any[]>(parseList(aq.cre?.descrizioneSubaffidamenti));

    const isDataLocked = !!aq.cre?.isDataLocked;
    
    // --- LOGIC: DATA MANAGEMENT ---
    const updateForm = (field: keyof CertificatoRegolareEsecuzione, value: any) => {
        if (isDataLocked) return;
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const serializeDocs = (items: any[]) => items.map(item => `• ${item.description}`).join('\n');

    const saveCurrentData = async (lock: boolean = false) => {
        const finalAsbuilt = serializeDocs(asbuiltList);
        const finalDico = serializeDocs(dicoList);
        const finalPosa = serializeDocs(posaList);
        const finalSubappalti = serializeDocs(subappaltiList);
        const finalSubaffidamenti = serializeDocs(subaffidamentiList);

        const updatedCre: CertificatoRegolareEsecuzione = {
            ...(aq.cre || {}),
            ...formData,
            listaAsbuilt: finalAsbuilt,
            listaDico: finalDico,
            listaPosaOpera: finalPosa,
            descrizioneSubappalti: finalSubappalti,
            descrizioneSubaffidamenti: finalSubaffidamenti,
            id: aq.cre?.id || `CRE-${Date.now()}`,
            dataEmissione: aq.cre?.dataEmissione || new Date().toISOString().split('T')[0],
            stato: aq.cre?.stato || StatoDocumento.BOZZA,
            isDataLocked: lock,
            importoFinaleLavori: aq.quadroEconomico?.importoContrattuale || 0,
            creditoResiduoImpresa: 0
        } as CertificatoRegolareEsecuzione;

        const updatedAQ = { ...aq, cre: updatedCre };
        
        // SILENT SAVE
        await DataService.saveAQ(updatedAQ, true);
        onUpdate(updatedAQ);
        return updatedAQ;
    };

    const handleLockToggle = async () => {
        if (isDataLocked) {
            // Unlock
            await saveCurrentData(false);
        } else {
            // Lock and Proceed
            await saveCurrentData(true);
            setCurrentStep('REDIGI');
        }
    };

    // --- LOGIC: DOCUMENT (STEP 3) ---
    // UNICO DOCUMENTO FINALE
    const creDocs = [
        { 
            id: 'docAllGen', 
            label: 'CERTIFICATO REGOLARE ESECUZIONE (COMPLETO)', 
            status: aq.cre?.statoDocAllGen || StatoDocumento.BOZZA, 
            content: aq.cre?.docAllGen 
        }
    ];

    const handleGenerateDocs = async () => {
        setIsGenerating(true);
        try {
            const savedAQ = await saveCurrentData(true); // Ensure latest data
            const docs = await GeminiService.generateCRE_Documents(savedAQ, savedAQ.cre!);
            
            const newCre: CertificatoRegolareEsecuzione = {
                ...savedAQ.cre!,
                // Unico documento contenitore
                docAllGen: docs.all_gen, 
                statoDocAllGen: StatoDocumento.BOZZA,
                
                // Reset legacy fields per pulizia
                docQeFinale: "", statoDocQeFinale: StatoDocumento.BOZZA,
                docAllOds: "", statoDocAllOds: StatoDocumento.BOZZA,
                docAllSal: "", statoDocAllSal: StatoDocumento.BOZZA,
                docAllTime: "", statoDocAllTime: StatoDocumento.BOZZA,
            };

            const updatedAQ = { ...aq, cre: newCre };
            
            // SILENT SAVE
            await DataService.saveAQ(updatedAQ, true);
            onUpdate(updatedAQ);
        } catch (e) {
            console.error(e);
            alert("Errore generazione documenti");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleOpenDoc = (id: string) => {
        const cre = aq.cre;
        if (!cre) return;
        
        // Mappatura unica su docAllGen
        const title = 'CERTIFICATO DI REGOLARE ESECUZIONE';
        const content = cre.docAllGen || '';
        const status = cre.statoDocAllGen || StatoDocumento.BOZZA;
        const field = 'docAllGen';

        setEditorConfig({ title, content, status, field });
    };

    const handleSaveDoc = async (content: string, status?: StatoDocumento) => {
        if (!editorConfig || !aq.cre) return;
        
        let update: Partial<CertificatoRegolareEsecuzione> = { [editorConfig.field]: content };
        
        // Update Status
        if (status) {
            if (editorConfig.field === 'docAllGen') {
                update.statoDocAllGen = status;
                
                // SE VIENE EMESSO, CHIUDIAMO L'ACCORDO QUADRO E IL CRE GLOBALE
                if (status === StatoDocumento.EMESSO) {
                    update.stato = StatoDocumento.EMESSO;
                    update.documentoRef = content; // Copia il contenuto nel campo principale legacy
                }
            }
        }

        const updatedCre = { ...aq.cre, ...update };
        let updatedAQ = { ...aq, cre: updatedCre };

        if (status === StatoDocumento.EMESSO) {
            updatedAQ.stato = StatoCantiere.CHIUSO;
        }

        // SILENT SAVE
        await DataService.saveAQ(updatedAQ, true);
        onUpdate(updatedAQ);
        setEditorConfig(null);
    };

    const handleDeleteDoc = async (id: string) => {
        if (!aq.cre) return;

        // Reset del documento e dello stato
        const updatedCre: CertificatoRegolareEsecuzione = {
            ...aq.cre,
            docAllGen: "",
            statoDocAllGen: StatoDocumento.BOZZA,
            stato: StatoDocumento.BOZZA, // Resetta anche lo stato globale del CRE
            documentoRef: ""
        };

        // Se l'AQ era CHIUSO, lo riapriamo allo stato ULTIMATO (poiché il CRE è la fase successiva all'ultimazione)
        let newAqStatus = aq.stato;
        if (aq.stato === StatoCantiere.CHIUSO) {
            newAqStatus = StatoCantiere.ULTIMATO;
        }

        const updatedAQ = { 
            ...aq, 
            cre: updatedCre,
            stato: newAqStatus
        };

        // SILENT SAVE
        await DataService.saveAQ(updatedAQ, true);
        onUpdate(updatedAQ);
    };

    // --- NAVIGATION COMPONENT ---
    const NavButton = ({ step, icon: Icon, label }: { step: CREStep, icon: any, label: string }) => {
        const isActive = currentStep === step;
        const disabled = (step === 'REDIGI' && !isDataLocked);

        const handleClick = async () => {
            if (step === 'REDIGI' && !isDataLocked) {
                if (window.confirm("Per procedere alla generazione del CRE è necessario consolidare i dati.\n\nVuoi salvare e bloccare le modifiche ora?")) {
                    await saveCurrentData(true);
                    setCurrentStep('REDIGI');
                }
                return;
            }
            setCurrentStep(step);
        };

        return (
            <button 
                onClick={handleClick}
                disabled={disabled}
                className={`flex flex-col items-center gap-1.5 min-w-[5rem] transition-all group ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isActive ? 'bg-indigo-600 text-white shadow-lg scale-110' : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700'}`}>
                    <Icon size={18}/>
                </div>
                <span className={`text-[9px] font-bold uppercase tracking-wide ${isActive ? 'text-white' : 'text-slate-500'}`}>{label}</span>
            </button>
        );
    };

    // --- MAIN RENDER ---
    return (
        <div className="flex flex-col h-full bg-slate-50 animate-in fade-in relative pb-28">
            {/* TOP HEADER */}
            <div className="bg-slate-900 text-white p-6 shadow-xl flex justify-between items-center shrink-0">
                <div className="flex items-center gap-4">
                    <button onClick={onExit} className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"><ArrowLeft size={20}/></button>
                    <div>
                        <h2 className="text-xl font-black uppercase tracking-tight">Chiusura Lavori</h2>
                        <p className="text-indigo-200 text-xs font-medium">Certificato di Regolare Esecuzione</p>
                    </div>
                </div>
                
                {/* DATA LOCK TOGGLE (Visible in Step 1 & 2) */}
                {(currentStep === 'PRELIMINARI' || currentStep === 'ECONOMICI') && (
                    <button 
                        onClick={handleLockToggle}
                        className={`px-4 py-2 rounded-xl font-bold text-xs uppercase flex items-center gap-2 transition-all ${isDataLocked ? 'bg-indigo-500 text-white shadow-lg' : 'bg-white/10 text-slate-300 hover:bg-white/20'}`}
                    >
                        {isDataLocked ? <Lock size={14}/> : <Unlock size={14}/>}
                        {isDataLocked ? 'Dati Bloccati' : 'Blocca e Procedi'}
                    </button>
                )}
            </div>

            {/* CONTENT AREA */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                <div className="max-w-6xl mx-auto">
                    {currentStep === 'PRELIMINARI' && (
                        <Step1Preliminary 
                            formData={formData} updateForm={updateForm} 
                            availableOds={aq.ods.filter(o=>o.numero>0)} 
                            asbuiltList={asbuiltList} setAsbuiltList={setAsbuiltList}
                            dicoList={dicoList} setDicoList={setDicoList}
                            posaList={posaList} setPosaList={setPosaList}
                            subappaltiList={subappaltiList} setSubappaltiList={setSubappaltiList}
                            subaffidamentiList={subaffidamentiList} setSubaffidamentiList={setSubaffidamentiList}
                            isLocked={isDataLocked}
                        />
                    )}
                    {currentStep === 'ECONOMICI' && (
                        <Step2Economic 
                            aq={aq} formData={formData} updateForm={updateForm} isLocked={isDataLocked}
                        />
                    )}
                    {currentStep === 'REDIGI' && (
                        <Step3Documents 
                            docs={creDocs}
                            onGenerateAll={handleGenerateDocs}
                            isGenerating={isGenerating}
                            onViewDoc={handleOpenDoc}
                            onDeleteDoc={handleDeleteDoc}
                        />
                    )}
                </div>
            </div>

            {/* BOTTOM NAV FOOTER */}
            <div className="fixed bottom-0 left-0 lg:left-72 right-0 bg-slate-900 border-t border-slate-800 p-4 pb-safe z-50 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)]">
                <div className="max-w-2xl mx-auto flex justify-between items-center px-4">
                    <NavButton step="PRELIMINARI" icon={Database} label="Preliminari" />
                    <div className="w-12 h-px bg-slate-800"></div>
                    <NavButton step="ECONOMICI" icon={Calculator} label="Economici" />
                    <div className="w-12 h-px bg-slate-800"></div>
                    <NavButton step="REDIGI" icon={FileText} label="Redigi CRE" />
                </div>
            </div>

            {/* DOCUMENT EDITOR MODAL */}
            {editorConfig && (
                <DocumentEditor 
                    title={editorConfig.title} 
                    initialContent={editorConfig.content} 
                    initialStatus={editorConfig.status}
                    onClose={() => setEditorConfig(null)} 
                    onSave={handleSaveDoc} 
                    printHeaderData={aq.stazioneAppaltante}
                    userAssets={{ signature: currentUser.signature, stamp: currentUser.stamp }}
                    currentUsername={currentUser.username}
                />
            )}
        </div>
    );
};

export default CREManager;
