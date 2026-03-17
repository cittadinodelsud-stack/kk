
import React, { useState, useEffect } from 'react';
import { Cloud, RefreshCw, CheckCircle2, AlertTriangle, CloudOff } from 'lucide-react';
import { subscribeToSync, SyncState } from '../../services/mockDataService';

const SyncStatusWidget: React.FC = () => {
  const [status, setStatus] = useState<SyncState>('IDLE');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout>;

    const unsubscribe = subscribeToSync((newStatus) => {
      setStatus(newStatus);
      
      if (newStatus === 'SAVING' || newStatus === 'ERROR') {
        setVisible(true);
        if (hideTimer) clearTimeout(hideTimer);
      } else if (newStatus === 'SAVED') {
        // Mostra "Salvato" per 2 secondi poi nascondi
        setVisible(true);
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => setVisible(false), 2000);
      }
    });

    return () => {
      unsubscribe();
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  if (!visible && status !== 'ERROR') return null;

  return (
    <div className={`fixed bottom-6 right-6 z-[10000] transition-all duration-300 transform ${visible ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
      <div className={`
        flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-md border border-white/20
        ${status === 'SAVING' ? 'bg-slate-900/90 text-blue-200' : ''}
        ${status === 'SAVED' ? 'bg-emerald-600/90 text-white' : ''}
        ${status === 'ERROR' ? 'bg-red-600/95 text-white' : ''}
      `}>
        {status === 'SAVING' && (
          <>
            <RefreshCw size={18} className="animate-spin text-blue-400" />
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-wider">Sincronizzazione</span>
              <span className="text-[10px] opacity-80">Salvataggio in corso...</span>
            </div>
          </>
        )}

        {status === 'SAVED' && (
          <>
            <CheckCircle2 size={18} className="text-emerald-200" />
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-wider">Cloud Sync</span>
              <span className="text-[10px] opacity-90">Tutte le modifiche salvate</span>
            </div>
          </>
        )}

        {status === 'ERROR' && (
          <>
            <CloudOff size={18} className="text-red-200" />
            <div className="flex flex-col">
              <span className="text-xs font-black uppercase tracking-wider">Errore Salvataggio</span>
              <span className="text-[10px] opacity-90">Controlla la connessione</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SyncStatusWidget;
