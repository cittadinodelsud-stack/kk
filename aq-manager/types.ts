
export enum StatoCantiere {
  NON_INIZIATO = 'Non Iniziato',
  APERTO = 'Attivo', // Rinominato da Aperto ad Attivo
  SOSPESO = 'Sospeso',
  ULTIMATO = 'Ultimato',
  CHIUSO = 'Chiuso / In Liquidazione'
}

export enum StatoOdS {
  BOZZA = 'Bozza',
  EMESSO = 'Emesso',
  COMPLETATO = 'Completato' // Contabilizzato in SAL
}

export enum TipoOdS {
  CONTABILE = 'B - Contabile',
  AMMINISTRATIVO = 'A - Amministrativo'
}

export enum StatoDocumento {
  BOZZA = 'Bozza',
  EMESSO = 'Emesso'
}

export enum StatoVariante {
  BOZZA = 'In Istruttoria',
  APPROVATA = 'Approvata'
}

// Nuovi tipi per gestione Temporale (Verbale)
export enum TipoVerbale {
  CONSEGNA = 'Verbale di Consegna',
  SOSPENSIONE = 'Verbale di Sospensione',
  RIPRESA = 'Verbale di Ripresa',
  PROROGA = 'Verbale di Proroga',
  ULTIMATO = 'Verbale di Ultimazione',
  GENERICO = 'Verbale Generico',
  COMUNICAZIONE = 'Comunicazione Ufficiale' // NUOVO TIPO
}

// --- GESTIONE UTENTI (RBAC) ---
export type UserRole = 'ADMIN' | 'USER';

export interface User {
    username: string;
    password: string; // In chiaro per MVP su Google Sheets
    role: UserRole;
    allowedIds: string[]; // IDs degli AQ visibili a questo utente
    displayName?: string;
    signature?: string; // Base64 image della firma (6x3 ratio)
    stamp?: string;     // NUOVO: Base64 image del timbro (1:1 ratio)
}
// -------------------------------

export interface OnereAccessorio {
    id: string;
    descrizione: string;
    importo: number;
}

export interface SAL {
  id: string;
  numero: number;
  dataRiferimento: string;
  importoLordo: number;
  importoNetto: number; // Somma OdS
  avanzamentoPerc: number;
  
  // Dati Certificato Pagamento
  ritenutaGaranzia: number; // 0.5%
  recuperoAnticipazione: number; // Quota recuperata
  
  // Oneri Accessori Multipli
  oneriAccessori: OnereAccessorio[];
  
  importoCertificato: number; // Netto da pagare
  
  isContoFinale: boolean;
  documentoRef?: string;
  odsInclusi: string[]; // ID degli OdS contabilizzati
}

export type ScenarioVariante = 'STANDARD' | 'COMPLETAMENTO_ODS' | 'COPERTURA_BOZZE' | 'PLAFOND_PONTE';

export interface PeriziaVariante {
  id: string;
  numero: number;
  dataPerizia?: string; // NUOVO CAMPO: Data di redazione degli atti
  dataApprovazione: string; // Se bozza, è vuota
  stato: StatoVariante;
  
  // Dati Descrittivi
  causale: 'IMPREVISTO' | 'ERRORE_PROGETTO' | 'VARIANTE_MIGLIORATIVA' | 'NORMATIVA' | 'NUOVE_TECNOLOGIE';
  descrizioneTecnica: string;
  
  // Nuovi Campi Varianti Avanzate
  impattoTempi: number; // Giorni di proroga
  isProrogaTecnica?: boolean; // Art. 120 c. 11
  scenario?: ScenarioVariante; // Logica guidata
  odsCollegatiIds?: string[]; // IDs degli OdS coinvolti
  
  // Dati Economici (Delta)
  deltaLavori: number;
  deltaManodopera?: number; // NUOVO: Delta specifico manodopera
  deltaSicurezza: number;
  deltaImprevisti: number;
  deltaDuvri: number;
  deltaIncentivi: number;
  deltaDiscarica?: number; // NUOVO: Delta spese discarica
  
  // Snapshot dei QE
  quadroEconomicoPre: QuadroEconomicoData;
  quadroEconomicoPost: QuadroEconomicoData; // Calcolato

  // Documenti
  qeComparativoGenerato?: string; // HTML tabella comparativa
  relazioneGenerata?: string; // Relazione RUP
  relazioneVarianteGenerata?: string; // NUOVO: Relazione del DL e Giustificativa
  attoSottomissioneGenerato?: string;
  estremiAttoApprovazione?: string; // NUOVO: Campo manuale per atto approvazione (Determina n. X del Y)
}

export interface CertificatoRegolareEsecuzione {
  id: string;
  dataEmissione: string;
  stato: StatoDocumento;
  documentoRef: string; // Deprecato, usato come fallback o contenitore generico
  
  // STATI DI BLOCCO PROCESSO
  isDataLocked?: boolean; // Se true, Fase 1 e 2 sono bloccate e Fase 3 è attiva

  // DOCUMENTI SEPARATI (5 Doc Totali - Struttura aggiornata)
  docQeFinale?: string;    // QE Live/Finale
  statoDocQeFinale?: StatoDocumento;

  docAllOds?: string;      // All 1: Elenco OdS emessi
  statoDocAllOds?: StatoDocumento;

  docAllSal?: string;      // All 3: Riepilogo contabile
  statoDocAllSal?: StatoDocumento;

  docAllGen?: string;      // All 4: Dati Generali (Include QE Iniziale)
  statoDocAllGen?: StatoDocumento;

  docAllTime?: string;     // All 5: Tempistiche in fase di esecuzione
  statoDocAllTime?: StatoDocumento;
  
  // Dati Qualitativi
  qualitaLavori: 'OTTIMA' | 'BUONA' | 'SUFFICIENTE' | 'CON_RISERVE';
  
  // Sezione Infortuni & Sicurezza
  infortuni: boolean;
  descrizioneInfortuni?: string;
  
  // Nuovi Campi Assicurativi (Sostituiscono assicurazioneOperai)
  sedeInailInps?: string;
  posInps?: string;
  posInail?: string;
  cassaEdile?: string;
  
  // Sezione Documentale Tecnica
  subappalti: boolean;
  descrizioneSubappalti?: string; // NUOVO
  subaffidamenti: boolean; // NUOVO
  descrizioneSubaffidamenti?: string; // NUOVO
  asbuilt: boolean;
  listaAsbuilt?: string; // NUOVO
  dico: boolean;
  listaDico?: string; // NUOVO
  posaOpera: boolean;
  listaPosaOpera?: string; // NUOVO
  
  // Amministrativa
  congruitaManodopera: boolean; // Flag esistente riutilizzato per DM 143/2021
  dataCongruita?: string; // NUOVO: Data presentazione
  enteCongruita?: string; // NUOVO: Ente emittente
  
  riserveImpresa: boolean;
  descrizioneRiserve?: string; // NUOVO
  
  // Economico Finale (Extra)
  finalDuvri?: number; // NUOVO
  finalOneriDiscarica?: number; // NUOVO
  finalAltreSpese?: number; // NUOVO
  
  importoFinaleLavori: number;
  creditoResiduoImpresa: number;
}

export interface HeaderConfig {
  allineamento: 'left' | 'center' | 'right';
  grassetto: boolean;
  dimensioneLogo: number; // in pixel
  coloreTesto: string;
  dimensioneTesto?: number; // 1 (Small) a 5 (Large)
}

export interface DatiProgetto {
  livelloProgettazione: 'PFTE' | 'ESECUTIVO';
  verifica: {
    isEsterna: boolean;
    soggettoVerificatore?: string; // Se esterna
    dataVerifica: string;
    esito: 'POSITIVO' | 'CON_PRESCRIZIONI';
    attoVerifica?: string; // Protocollo o Report n.
  };
  validazione: {
    dataValidazione: string;
    attoApprovazione: string; // Determina o Verbale n.
    rupValidatore: string; // RUP che valida
  };
}

// Interfaccia per archivio stampe
export interface DocumentoArchivio {
    id: string;
    tipo: 'CRONOPROGRAMMA' | 'ALTRO';
    dataCreazione: string;
    titolo: string;
    contenutoHtml: string;
    autore?: string;
}

// Entità Principale
export interface AccordoQuadro {
  id: string;
  tipo: 'Accordo Quadro';
  cig: string;
  cup?: string;
  oggetto: string;
  titoloBreve?: string; // NUOVO CAMPO: Per la card in dashboard
  luogoEsecuzione: string; // Città / Comune
  indirizzoIntervento?: string; // Via / Località specifica
  anno: number;
  durataGiorni: number;
  durataMesi?: number; // NUOVO CAMPO
  
  inTrash?: boolean; // Flag Cestino (Soft Delete)
  isConfigLocked?: boolean; // NUOVO FLAG: Blocca i dati sensibili (Generali + QE)

  // Entità Coinvolte
  stazioneAppaltante: StazioneAppaltante;
  ufficioDL: UfficioDL;
  sicurezza: SicurezzaData;
  collaudo: CollaudoData;
  operatore: OperatoreEconomico;
  
  datiAmministrativi: DatiAmministrativi;
  datiProgetto?: DatiProgetto; 
  quadroEconomico: QuadroEconomicoData;
  
  stato: StatoCantiere;
  eventi: EventoCantiere[]; // Solo Verbali (Timeline)
  comunicazioni: EventoCantiere[]; // Solo Comunicazioni (Archivio separato)
  
  ods: OrdineDiServizio[];
  sals: SAL[];
  varianti: PeriziaVariante[]; // Array dello storico varianti
  cre?: CertificatoRegolareEsecuzione; // Certificato Regolare Esecuzione
  stampeCronoprogramma?: DocumentoArchivio[]; // NUOVO: Storico stampe Gantt
  
  dataConsegna?: string;
  dataScadenzaRicalcolata?: string;
  giorniSospensioneTotali: number;
  giorniProrogaTotali: number;
  dataUltimaSospensione?: string;
  dataScadenzaTeorica?: string;
  dataUltimazioneLavori?: string;
}

export interface StazioneAppaltante {
  ente: string;
  rup: string;
  supportoRup?: string;
  logoUrl?: string; // URL immagine
  headerConfig?: HeaderConfig; // Configurazione stile
}

export interface UfficioDL { 
  direttoreLavori?: string; // Facoltativo (se manca = RUP)
  
  hasDirettoreOperativo: boolean; // Flag globale per attivare la sezione
  hasIspettoreCantiere: boolean; // Flag globale per attivare la sezione
  
  // Fino a 5 Direttori Operativi
  direttoreOperativo1?: string;
  direttoreOperativo2?: string;
  direttoreOperativo3?: string;
  direttoreOperativo4?: string;
  direttoreOperativo5?: string;

  // Fino a 5 Ispettori Cantiere
  ispettoreCantiere1?: string;
  ispettoreCantiere2?: string;
  ispettoreCantiere3?: string;
  ispettoreCantiere4?: string;
  ispettoreCantiere5?: string;
}

export interface SicurezzaData {
  hasCse: boolean; // Flag per CSE facoltativo
  cse: string;
  csp?: string;
}

export interface CollaudoData {
  collaudatore: string; // Statico o Tecnico Amministrativo
  isInCorso: boolean;
  dataCertificato?: string;
  hasOpereStrutturali?: boolean; // Flag per L. 1086/71
}

export interface EventoCantiere {
  id: string;
  tipo: TipoVerbale; 
  numero?: number; // NUOVO CAMPO: Progressivo per Sospensioni/Riprese/Proroghe
  statoDocumento: StatoDocumento;
  data: string;
  note?: string; // Oggetto per le comunicazioni
  documentoRef?: string;
  giorniProroga?: number;
  causaSospensione?: string;
  dataFineSospensione?: string;
  dataUltimaModifica?: string; 
  firmatari?: string[]; // NUOVO CAMPO: Per comunicazioni
  
  // TRACCIAMENTO UTENTE
  createdBy?: string; // Nome utente creatore
  lastModifiedBy?: string; // Nome utente modificatore
}

export interface OrdineDiServizio {
  id: string;
  numero: number;
  dataEmissione: string;
  oggetto: string;
  tipo: TipoOdS | string;
  
  // Campi contabili spostati al SAL, qui rimangono solo descrittivi/stima
  descrizione: string; // Istruzioni dettagliate
  importoStimato?: number; // Opzionale, solo indicativo
  
  importoLordo: number;
  importoNetto: number;
  importoManodopera?: number;
  importoSicurezza?: number;

  stato: StatoOdS;
  statoDocumento: StatoDocumento;
  contenutoGenerato?: string;
  noteInterne: string;
  salRiferimento?: string; 
  
  premesse?: string;
  disposizioni?: string;
  isRichiestaPreventivo?: boolean; // NUOVO: Se true, è solo una richiesta di preventivo
  
  // TRACCIAMENTO UTENTE
  createdBy?: string;
  lastModifiedBy?: string;
  dataUltimaModifica?: string;
}

export interface DatiAmministrativi {
  categoriaSOA?: string[]; // Modificato da string singola a array di stringhe
  numeroContratto: string;
  dataContratto: string;
  ribassoAsta: number;
  
  determinaIndizione: string; // Numero
  dataDeterminaIndizione?: string; // Data
  
  determinaAggiudicazione: string; // Numero
  dataDeterminaAggiudicazione?: string; // Data
  
  prezzarioContrattuale?: string; // Campo Prezzario Regionale/DEI

  importoMinimoSal?: number; // Nuovo campo soglia SAL
  rifArticoloSal?: string; // NUOVO: Riferimento articolo CSA per soglia SAL
  
  // Flag Normativi D.Lgs 36/2023 (Art. 6 All. I.2)
  isLavoriComplessi?: boolean; // Art. 2 c.1 lett d All I.1
  isBeniCulturali?: boolean; // Titolo IV Parte II Libro II
  isBimRequired?: boolean; // Gestione informativa digitale
  
  // Anticipazione
  anticipazioneErogata: boolean;
  determinaAnticipazione?: string; // Numero
  dataDeterminaAnticipazione?: string; // Data
  importoAnticipazione: number;
  recuperoTotale: number; 
}

export interface QuadroEconomicoData {
  // A. Lavori
  importoBaseGara: number; 
  importoManodopera: number; 
  importoSicurezza: number; 
  importoLavoriSoggettiRibasso: number; 
  
  importoContrattuale: number; 
  
  // B. Somme a Disposizione
  importoDuvri: number; 
  speseDiscarica: number; 
  calcoloIva: number; 
  aliquotaIva: number;
  incentiviFunzioniTecniche: number; 
  contributoAnac: number; 
  imprevisti: number; 
  
  sommeDisposizioneTotale: number; 
  totaleComplessivo: number; 
  
  importoVariante: number; 
  hasVariante: boolean;
  speseTecniche: number;
}

export interface OperatoreEconomico { 
  ragioneSociale: string; 
  sedeLegale: string;
  legaleRappresentante: string;
  piva: string; 
  pec?: string;
  email?: string;
  telefono?: string;
  
  hasDirettoreCantiere?: boolean; // Nuovo flag
  direttoreCantiere?: string;
  telefonoDirettoreCantiere?: string; // Nuovo campo
}

// --- DEFINIZIONE GLOBALE PER GOOGLE APPS SCRIPT ---
declare global {
  interface Window {
    google?: {
      script: {
        run: {
          withSuccessHandler: (callback: (response: any) => void) => {
            withFailureHandler: (callback: (error: any) => void) => any;
          };
          [key: string]: any;
        };
      };
    };
  }
}
