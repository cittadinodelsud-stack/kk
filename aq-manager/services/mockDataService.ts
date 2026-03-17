
import { AccordoQuadro, User, StatoCantiere } from '../types';

// --- CLIENT SIDE CACHE ---
const MEMORY_CACHE = {
    dashboardList: null as AccordoQuadro[] | null,
    aqDetails: new Map<string, AccordoQuadro>(),
    users: null as User[] | null,
    lastFetch: 0
};

const CACHE_TTL = 1000 * 60 * 5; // 5 Minuti di validità cache dashboard

// --- LOADING OBSERVER (BLOCKING) ---
type LoadingListener = (isLoading: boolean) => void;
let loadingListener: LoadingListener | null = null;

export const subscribeToLoading = (listener: LoadingListener) => {
    loadingListener = listener;
    return () => { loadingListener = null; };
};

const notifyLoading = (isLoading: boolean) => {
    if (loadingListener) loadingListener(isLoading);
};

// --- SYNC OBSERVER (NON-BLOCKING / OPTIMISTIC) ---
export type SyncState = 'IDLE' | 'SAVING' | 'SAVED' | 'ERROR';
type SyncListener = (state: SyncState) => void;
let syncListener: SyncListener | null = null;

export const subscribeToSync = (listener: SyncListener) => {
    syncListener = listener;
    return () => { syncListener = null; };
};

const notifySync = (state: SyncState) => {
    if (syncListener) syncListener(state);
};

// --- GAS API BRIDGE ---
const runGAS = async (funcName: string, ...args: any[]): Promise<any> => {
    // Estrai il flag silent dall'ultimo argomento se presente
    let isSilent = false;
    let callArgs = args;
    
    if (args.length > 0 && typeof args[args.length - 1] === 'object' && args[args.length - 1]?.silent === true) {
        isSilent = true;
        callArgs = args.slice(0, -1); // Rimuovi l'oggetto opzioni dagli argomenti passati a GAS
    }

    if (typeof window !== 'undefined' && window.google && window.google.script) {
        return new Promise((resolve, reject) => {
            console.log(`[GAS CALL${isSilent ? ' SILENT' : ''}] ${funcName}...`);
            
            // Logica Loader vs Sync Widget
            const isWriteOp = funcName.startsWith('apiSave') || funcName.startsWith('apiDelete') || funcName.startsWith('apiRestore') || funcName.startsWith('apiPermanent') || funcName.startsWith('apiEmpty');
            
            if (isWriteOp) {
                if (isSilent) {
                    notifySync('SAVING'); // Attiva semaforo giallo
                } else {
                    notifyLoading(true); // Attiva blocco schermo
                }
            }

            window.google!.script.run
                .withSuccessHandler((response: any) => {
                    if (isWriteOp) {
                        if (isSilent) notifySync('SAVED'); // Verde
                        else notifyLoading(false);
                    }
                    console.log(`[GAS SUCCESS] ${funcName}`, response);
                    resolve(response);
                })
                .withFailureHandler((error: any) => {
                    if (isWriteOp) {
                        if (isSilent) notifySync('ERROR'); // Rosso
                        else notifyLoading(false);
                    }
                    console.error(`[GAS ERROR] ${funcName}`, error);
                    reject(error);
                })
                [funcName](...callArgs);
        });
    } else {
        // Fallback Mock
        console.warn("GAS Environment missing. Running in mock mode.");
        return null; 
    }
};

// --- AUTH SERVICE ---
export const AuthService = {
    login: async (username: string, password: string): Promise<User | null> => {
        return await runGAS('apiLogin', username, password);
    },
    getUsers: (): User[] => { return []; },
    fetchUsers: async (): Promise<User[]> => { 
        if (MEMORY_CACHE.users) return MEMORY_CACHE.users; 
        const users = await runGAS('apiGetUsers'); 
        MEMORY_CACHE.users = users;
        return users;
    },
    createUser: async (newUser: User): Promise<void> => { 
        await runGAS('apiSaveUser', newUser); 
        MEMORY_CACHE.users = null; 
    },
    updateUser: async (updatedUser: User): Promise<void> => { 
        await runGAS('apiSaveUser', updatedUser); 
        MEMORY_CACHE.users = null; 
    },
    updateUserFull: async (oldUsername: string, updatedData: User): Promise<void> => { 
        await runGAS('apiSaveUser', updatedData); 
        if (oldUsername !== updatedData.username) await runGAS('apiDeleteUser', oldUsername); 
        MEMORY_CACHE.users = null; 
    },
    deleteUser: async (username: string): Promise<void> => { 
        await runGAS('apiDeleteUser', username); 
        MEMORY_CACHE.users = null; 
    }
};

// --- DATA SERVICE ---
export const DataService = {
  
  getAllAQs: async (currentUser: User | null): Promise<AccordoQuadro[]> => {
    const now = Date.now();
    if (MEMORY_CACHE.dashboardList && (now - MEMORY_CACHE.lastFetch < CACHE_TTL)) {
        console.log("[CACHE] Dashboard loaded from memory");
        return MEMORY_CACHE.dashboardList;
    }

    const data = await runGAS('apiGetAllAQs', currentUser);
    const mapped = data.map((row: any) => ({
        id: row.id,
        cig: row.cig,
        oggetto: row.oggetto,
        titoloBreve: row.titoloBreve,
        stato: row.stato,
        luogoEsecuzione: row.luogoEsecuzione,
        inTrash: row.inTrash,
        quadroEconomico: { importoContrattuale: row.quadroEconomico?.importoContrattuale || 0 },
        datiAmministrativi: { categoriaSOA: row.datiAmministrativi?.categoriaSOA || [] }, 
        operatore: { ragioneSociale: row.operatore?.ragioneSociale || 'Impresa N.D.' },
        sals: [], 
        varianti: []
    }));
    
    MEMORY_CACHE.dashboardList = mapped;
    MEMORY_CACHE.lastFetch = now;
    return mapped;
  },

  getAQById: async (id: string): Promise<AccordoQuadro | undefined> => {
    if (MEMORY_CACHE.aqDetails.has(id)) {
        console.log(`[CACHE] AQ ${id} loaded from memory`);
        return MEMORY_CACHE.aqDetails.get(id);
    }
    
    const aq = await runGAS('apiGetAQById', id);
    if (aq) {
        MEMORY_CACHE.aqDetails.set(id, aq);
    }
    return aq;
  },

  saveAQ: async (aq: AccordoQuadro, isSilent: boolean = false): Promise<AccordoQuadro> => {
    // 1. Aggiorna immediatamente la cache locale (Optimistic UI)
    MEMORY_CACHE.aqDetails.set(aq.id, aq);
    
    if (MEMORY_CACHE.dashboardList) {
        MEMORY_CACHE.dashboardList = MEMORY_CACHE.dashboardList.map(item => 
            item.id === aq.id 
            ? { ...item, oggetto: aq.oggetto, stato: aq.stato, titoloBreve: aq.titoloBreve } 
            : item
        );
    }

    // 2. Invia al server (Silent mode attiva il widget semaforo)
    await runGAS('apiSaveAQ', aq, { silent: isSilent });
    return aq;
  },

  deleteAQ: async (id: string, isSilent: boolean = false): Promise<void> => { 
      // OPTIMISTIC UPDATE: Aggiorna cache prima della chiamata
      if (MEMORY_CACHE.dashboardList) {
          MEMORY_CACHE.dashboardList = MEMORY_CACHE.dashboardList.map(item => 
              item.id === id ? { ...item, inTrash: true } : item
          );
      }
      if (MEMORY_CACHE.aqDetails.has(id)) {
          const detail = MEMORY_CACHE.aqDetails.get(id);
          if (detail) MEMORY_CACHE.aqDetails.set(id, { ...detail, inTrash: true });
      }

      await runGAS('apiDeleteAQ', id, { silent: isSilent }); 
  },

  restoreAQ: async (id: string, isSilent: boolean = false): Promise<void> => { 
      // OPTIMISTIC UPDATE
      if (MEMORY_CACHE.dashboardList) {
          MEMORY_CACHE.dashboardList = MEMORY_CACHE.dashboardList.map(item => 
              item.id === id ? { ...item, inTrash: false } : item
          );
      }
      if (MEMORY_CACHE.aqDetails.has(id)) {
          const detail = MEMORY_CACHE.aqDetails.get(id);
          if (detail) MEMORY_CACHE.aqDetails.set(id, { ...detail, inTrash: false });
      }

      await runGAS('apiRestoreAQ', id, { silent: isSilent }); 
  },

  permanentDeleteAQ: async (id: string, isSilent: boolean = false): Promise<void> => { 
      // OPTIMISTIC UPDATE: Remove from list completely
      if (MEMORY_CACHE.dashboardList) {
          MEMORY_CACHE.dashboardList = MEMORY_CACHE.dashboardList.filter(item => item.id !== id);
      }
      MEMORY_CACHE.aqDetails.delete(id);

      await runGAS('apiPermanentDeleteAQ', id, { silent: isSilent }); 
  },

  emptyTrash: async (isSilent: boolean = false): Promise<void> => { 
      if (MEMORY_CACHE.dashboardList) {
          MEMORY_CACHE.dashboardList = MEMORY_CACHE.dashboardList.filter(item => !item.inTrash);
      }
      await runGAS('apiEmptyTrash', { silent: isSilent }); 
  },

  restoreAllTrash: async (isSilent: boolean = false): Promise<void> => { 
      // In questo caso complesso, meglio invalidare e ricaricare, o fare chiamata normale
      // Per semplicità qui invalidiamo
      await runGAS('apiRestoreAllTrash', { silent: isSilent }); // Requires backend implementation or iteration
      // Workaround: Iteriamo lato client se backend non supporta batch
      const all = await DataService.getAllAQs({ role: 'ADMIN' } as User); 
      const trashed = all.filter(a => a.inTrash); 
      for (const aq of trashed) { await DataService.restoreAQ(aq.id, true); }
      MEMORY_CACHE.dashboardList = null; 
  },

  // --- LOCKING METHODS ---
  acquireLock: async (aqId: string, username: string): Promise<{ success: boolean, lockedBy?: string, expiresAt?: string }> => {
      return await runGAS('apiAcquireLock', aqId, username, { silent: true }); // Always silent
  },

  releaseLock: async (aqId: string, username: string): Promise<void> => {
      await runGAS('apiReleaseLock', aqId, username, { silent: true });
  }
};
