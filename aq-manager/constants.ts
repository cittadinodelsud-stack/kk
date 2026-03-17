
export const IVA_PERCENTUALE = 0.22;
export const SPESE_TECNICHE_PERCENTUALE = 0.02;
export const CONTRIBUTO_ANAC = 225.00;

// --- CONFIGURAZIONE GOOGLE DRIVE & SHEETS ---

// ID Cartella Madre (AQMANAGER) fornito dall'utente
export const DRIVE_ROOT_FOLDER_ID = '15tm6LmNvBWhVMTKazDRy4Qj3a9Z8rXQY';

// Struttura Cartelle
export const FOLDER_CONFIG_NAME = 'CONFIGURAZIONE';
export const FOLDER_ASSETS_NAME = 'ASSETS_UTENTI'; // Sottocartella di CONFIGURAZIONE per firme/timbri
export const FOLDER_CANTIERI_NAME = 'CANTIERI';
export const FOLDER_DOCS_NAME = 'DOCUMENTI'; // Sottocartella dentro ogni CIG

// Nomi File di Sistema
export const SHEET_MASTER_NAME = 'REGISTRO_MASTER_AQ'; // Il registro leggero
export const SHEET_USERS_NAME = 'DB_UTENTI'; // Il DB utenti
export const FILE_DB_AQ_NAME = 'DATABASE_AQ.json'; // Il file JSON "pesante" dentro ogni cartella CIG

export const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch (e) {
    return '-';
  }
};

export const formatCurrency = (amount?: number) => {
  if (amount === undefined || amount === null) return '€ 0,00';
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);
};
