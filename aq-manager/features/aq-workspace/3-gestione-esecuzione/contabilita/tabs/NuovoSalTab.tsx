
import React from 'react';
import { OrdineDiServizio, StatoOdS } from '../../../../../types';
import OdsAccountingList from '../components/OdsAccountingList';

interface NuovoSalTabProps {
    aq: any;
    onUpdateOdS: (ods: OrdineDiServizio) => void;
    onOpenWizard: () => void;
}

const NuovoSalTab: React.FC<NuovoSalTabProps> = ({ aq, onUpdateOdS, onOpenWizard }) => {
    // Calcolo Totale OdS Pronti
    const readyOds = aq.ods.filter((o: OrdineDiServizio) => o.stato === StatoOdS.EMESSO && !o.salRiferimento);
    
    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <OdsAccountingList 
                odsList={readyOds}
                aq={aq} // Passiamo l'intera AQ per i controlli budget
                onUpdateOdS={onUpdateOdS}
            />
        </div>
    );
};

export default NuovoSalTab;
