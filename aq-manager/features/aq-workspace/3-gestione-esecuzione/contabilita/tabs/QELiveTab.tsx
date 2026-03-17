
import React from 'react';
import LiveEconomicFramework from '../components/LiveEconomicFramework';
import { AccordoQuadro } from '../../../../../types';

interface QELiveTabProps {
    aq: AccordoQuadro;
}

const QELiveTab: React.FC<QELiveTabProps> = ({ aq }) => {
    return (
        <div className="animate-in fade-in slide-in-from-bottom-2">
            <LiveEconomicFramework aq={aq} hideHeader={true} />
        </div>
    );
};

export default QELiveTab;
