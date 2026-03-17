
/**
 * AQ-MANAGER - BACKEND GOOGLE APPS SCRIPT
 * Architettura: Ibrida (Master su Sheet / Dettagli su JSON Drive)
 * VERSIONE OTTIMIZZATA: Caching ID e Lazy Loading
 */

// --- CONFIGURAZIONE COSTANTI ---
const DRIVE_ROOT_ID = '15tm6LmNvBWhVMTKazDRy4Qj3a9Z8rXQY'; // ID Cartella Madre Fornito
const HARDCODED_API_KEY = 'AIzaSyDUezQNDAJW7jiNAl8y99Ys5TkRSqUXN00'; 

const FOLDERS = {
  CONFIG: 'CONFIGURAZIONE',
  ASSETS: 'ASSETS_UTENTI',
  CANTIERI: 'CANTIERI',
  DOCS_SUBFOLDER: 'DOCUMENTI'
};

const FILES = {
  DB_UTENTI: 'DB_UTENTI',
  MASTER_REGISTRY: 'REGISTRO_MASTER_AQ',
  DETAIL_JSON: 'DATABASE_AQ.json'
};

// --- SERVING HTML ---
function doGet() {
  const template = HtmlService.createTemplateFromFile('index');
  const scriptProperties = PropertiesService.getScriptProperties();
  const keyFromProps = scriptProperties.getProperty('GEMINI_API_KEY') || scriptProperties.getProperty('GOOGLE_API_KEY');
  template.apiKey = keyFromProps || HARDCODED_API_KEY;

  return template
    .evaluate()
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .setTitle('AQ-Manager');
}

// --- HELPER DI SISTEMA VELOCI (LAZY & CACHED) ---

// Ottimizzazione: Cerca il foglio Master. Se l'ID è in cache properties, usa quello.
// Altrimenti cerca in Drive e salva in cache. Evita getFoldersByName multipli.
function _getMasterSheet() {
  const props = PropertiesService.getScriptProperties();
  const cachedId = props.getProperty('MASTER_SHEET_ID');
  
  if (cachedId) {
    try {
      return SpreadsheetApp.openById(cachedId).getActiveSheet();
    } catch(e) {
      console.warn("Cached Master Sheet ID invalid, refreshing...");
    }
  }

  // Fallback lento (solo prima volta)
  const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
  const files = root.getFilesByName(FILES.MASTER_REGISTRY);
  
  if (files.hasNext()) {
    const file = files.next();
    const id = file.getId();
    props.setProperty('MASTER_SHEET_ID', id);
    return SpreadsheetApp.openById(id).getActiveSheet();
  }

  // Se non esiste, inizializza tutto
  _initSystem();
  return _getMasterSheet(); // Riprova
}

// Inizializza la struttura (Lento - Solo se necessario)
function _initSystem() {
  try {
    const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
    
    // 1. Configurazione
    const configFolder = _getOrCreateFolder(root, FOLDERS.CONFIG);
    _getOrCreateFolder(configFolder, FOLDERS.ASSETS);
    
    // 2. DB Utenti
    const usersSheet = _getOrCreateSheet(configFolder, FILES.DB_UTENTI, ['Username', 'Password', 'Role', 'DisplayName', 'AllowedIds', 'SigFileId', 'StampFileId']);
    if (usersSheet.getLastRow() === 1) {
      usersSheet.appendRow(['admin', 'admin', 'ADMIN', 'Amministratore Sistema', '[]', '', '']);
    }
    
    // 3. Registro Master
    const masterSheet = _getOrCreateSheet(root, FILES.MASTER_REGISTRY, ['ID', 'CIG', 'Oggetto', 'Stato', 'Importo', 'Luogo', 'InTrash', 'FolderId', 'TitoloBreve', 'LockedBy', 'LockTimestamp']);
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', masterSheet.getParent().getId());

    // 4. Cartella Cantieri
    _getOrCreateFolder(root, FOLDERS.CANTIERI);
    
    return true;
  } catch (e) {
    Logger.log("Errore Init: " + e.toString());
    throw "Errore inizializzazione.";
  }
}

function _getOrCreateFolder(parentFolder, folderName) {
  const folders = parentFolder.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return parentFolder.createFolder(folderName);
}

function _getOrCreateSheet(folder, fileName, headerRow) {
  const files = folder.getFilesByName(fileName);
  if (files.hasNext()) return SpreadsheetApp.open(files.next()).getActiveSheet();
  
  const ss = SpreadsheetApp.create(fileName);
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  const sheet = ss.getActiveSheet();
  if (headerRow) {
    sheet.appendRow(headerRow);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headerRow.length).setFontWeight('bold');
  }
  return sheet;
}

// --- API VELOCI ---

function apiGetAllAQs(currentUser) {
  // USA METODO VELOCE - Niente _initSystem()
  const sheet = _getMasterSheet();
  const data = sheet.getDataRange().getValues();
  
  const aqs = [];
  const allowedIds = Array.isArray(currentUser.allowedIds) ? currentUser.allowedIds : [];
  const isAdmin = currentUser.role === 'ADMIN';

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const aqId = row[0];
    
    if (!isAdmin && !allowedIds.includes(aqId)) continue;

    aqs.push({
      id: row[0],
      cig: row[1],
      oggetto: row[2],
      stato: row[3],
      quadroEconomico: { importoContrattuale: row[4] },
      luogoEsecuzione: row[5],
      inTrash: row[6] === true || row[6] === 'TRUE',
      folderId: row[7],
      titoloBreve: row[8],
      operatore: { ragioneSociale: row[11] || '' }
    });
  }
  return aqs;
}

function apiGetAQById(id) {
  // Recupera il FolderID dal Master Sheet (veloce perché è in memoria dopo apiGetAllAQs spesso, oppure usa cache sheet)
  const sheet = _getMasterSheet();
  const data = sheet.getDataRange().getValues();
  
  let folderId = null;
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === id) {
      folderId = data[i][7];
      break;
    }
  }

  if (!folderId) return null;

  try {
    // Ottimizzazione: DriveApp.getFolderById è lento, ma necessario.
    // Cerchiamo direttamente il file JSON.
    const folder = DriveApp.getFolderById(folderId);
    const files = folder.getFilesByName(FILES.DETAIL_JSON);
    if (files.hasNext()) {
      return JSON.parse(files.next().getBlob().getDataAsString());
    }
  } catch (e) {
    Logger.log("Errore lettura AQ: " + e.toString());
  }
  return null;
}

function apiSaveAQ(aq) {
  // Questa operazione è di scrittura, quindi usiamo _initSystem per sicurezza solo se fallisce qualcosa
  let sheet;
  try {
     sheet = _getMasterSheet();
  } catch(e) {
     _initSystem();
     sheet = _getMasterSheet();
  }
  
  const data = sheet.getDataRange().getValues();
  let rowIndex = -1;
  let existingFolderId = null;

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === aq.id) {
      rowIndex = i + 1;
      existingFolderId = data[i][7];
      break;
    }
  }

  let aqFolder;
  if (existingFolderId) {
    try {
      aqFolder = DriveApp.getFolderById(existingFolderId);
    } catch(e) { 
      // Se la cartella è persa, rigenera struttura
      const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
      const cantieri = _getOrCreateFolder(root, FOLDERS.CANTIERI);
      aqFolder = cantieri.createFolder(aq.cig); 
    }
  } else {
    const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
    const cantieri = _getOrCreateFolder(root, FOLDERS.CANTIERI);
    aqFolder = cantieri.createFolder(aq.cig);
    _getOrCreateFolder(aqFolder, FOLDERS.DOCS_SUBFOLDER);
  }

  // WRITE JSON (Heavy op)
  const jsonString = JSON.stringify(aq);
  const existingFiles = aqFolder.getFilesByName(FILES.DETAIL_JSON);
  if (existingFiles.hasNext()) {
    existingFiles.next().setContent(jsonString);
  } else {
    aqFolder.createFile(FILES.DETAIL_JSON, jsonString, MimeType.PLAIN_TEXT);
  }

  // UPDATE SHEET (Light op)
  const rowData = [
    aq.id, aq.cig, aq.oggetto, aq.stato,
    aq.quadroEconomico ? aq.quadroEconomico.importoContrattuale : 0,
    aq.luogoEsecuzione, aq.inTrash, aqFolder.getId(), aq.titoloBreve || aq.oggetto,
    '', '', aq.operatore?.ragioneSociale || ''
  ];

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, 12).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }

  return aq;
}

// --- ALTRE API DI SCRITTURA (Invariate ma usano _getMasterSheet) ---

function apiDeleteAQ(id) {
  const aq = apiGetAQById(id);
  if (aq) { aq.inTrash = true; apiSaveAQ(aq); }
}

function apiRestoreAQ(id) {
  const aq = apiGetAQById(id);
  if (aq) { aq.inTrash = false; apiSaveAQ(aq); }
}

function apiPermanentDeleteAQ(id) {
  const sheet = _getMasterSheet();
  const data = sheet.getDataRange().getValues();
  let folderId = null;
  let rowIndex = -1;

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === id) {
      folderId = data[i][7];
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex > 0) sheet.deleteRow(rowIndex);
  if (folderId) { try { DriveApp.getFolderById(folderId).setTrashed(true); } catch(e) {} }
}

function apiEmptyTrash() {
  const sheet = _getMasterSheet();
  const data = sheet.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (data[i][6] === true || data[i][6] === 'TRUE') { 
      const folderId = data[i][7];
      if (folderId) { try { DriveApp.getFolderById(folderId).setTrashed(true); } catch(e){} }
      sheet.deleteRow(i + 1);
    }
  }
}

// --- LOCKING SYSTEM (OTTIMIZZATO) ---
const LOCK_TIMEOUT_MS = 5 * 60 * 1000;

function apiAcquireLock(aqId, username) {
  const sheet = _getMasterSheet();
  const data = sheet.getDataRange().getValues();
  const now = new Date().getTime();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(aqId)) {
      const lockedBy = data[i][9];
      const lockTime = new Date(data[i][10]).getTime();

      if (lockedBy && lockedBy !== username && (now - lockTime < LOCK_TIMEOUT_MS)) {
        return { success: false, lockedBy: lockedBy, expiresAt: new Date(lockTime + LOCK_TIMEOUT_MS).toLocaleTimeString() };
      }
      sheet.getRange(i + 1, 10).setValue(username);
      sheet.getRange(i + 1, 11).setValue(new Date().toISOString());
      return { success: true };
    }
  }
  return { success: false, error: 'AQ non trovato' };
}

function apiReleaseLock(aqId, username) {
  const sheet = _getMasterSheet();
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(aqId)) {
      const lockedBy = data[i][9];
      if (lockedBy === username || !lockedBy) {
        sheet.getRange(i + 1, 10).setValue('');
        sheet.getRange(i + 1, 11).setValue('');
        return true;
      }
    }
  }
  return false;
}

// --- AUTH (USA FOGLIO DB UTENTI) ---
function apiLogin(username, password) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
  const configFolder = _getOrCreateFolder(root, FOLDERS.CONFIG);
  const sheet = _getOrCreateSheet(configFolder, FILES.DB_UTENTI);
  
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).toLowerCase() === String(username).toLowerCase() && String(data[i][1]) === String(password)) {
      return _mapUserRowToObj(data[i]);
    }
  }
  return null;
}

function apiGetUsers() {
  const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
  const configFolder = _getOrCreateFolder(root, FOLDERS.CONFIG);
  const sheet = _getOrCreateSheet(configFolder, FILES.DB_UTENTI);
  const data = sheet.getDataRange().getValues();
  const users = [];
  for (let i = 1; i < data.length; i++) {
    users.push(_mapUserRowToObj(data[i]));
  }
  return users;
}

function apiSaveUser(user) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
  const configFolder = _getOrCreateFolder(root, FOLDERS.CONFIG);
  const assetsFolder = _getOrCreateFolder(configFolder, FOLDERS.ASSETS);
  const sheet = _getOrCreateSheet(configFolder, FILES.DB_UTENTI);
  
  let sigId = user.signatureFileId || ''; 
  let stampId = user.stampFileId || '';

  if (user.signature && user.signature.startsWith('data:image')) {
    sigId = _saveBase64Image(assetsFolder, `SIG_${user.username}`, user.signature);
  }
  if (user.stamp && user.stamp.startsWith('data:image')) {
    stampId = _saveBase64Image(assetsFolder, `STAMP_${user.username}`, user.stamp);
  }

  const data = sheet.getDataRange().getValues();
  let rowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(user.username)) { rowIndex = i + 1; break; }
  }

  const rowData = [user.username, user.password, user.role, user.displayName, JSON.stringify(user.allowedIds || []), sigId, stampId];
  if (rowIndex > 0) sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  else sheet.appendRow(rowData);
  return user;
}

function apiDeleteUser(username) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_ID);
  const configFolder = _getOrCreateFolder(root, FOLDERS.CONFIG);
  const sheet = _getOrCreateSheet(configFolder, FILES.DB_UTENTI);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === username) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

// --- UTILS ---
function _mapUserRowToObj(row) {
  let signatureBase64 = row[5] ? _getFileBase64(row[5]) : undefined;
  let stampBase64 = row[6] ? _getFileBase64(row[6]) : undefined;
  return { username: row[0], password: row[1], role: row[2], displayName: row[3], allowedIds: row[4] ? JSON.parse(row[4]) : [], signature: signatureBase64, stamp: stampBase64, signatureFileId: row[5], stampFileId: row[6] };
}

function _saveBase64Image(folder, filename, base64String) {
  const contentType = base64String.split(',')[0].split(':')[1].split(';')[0];
  const decoded = Utilities.base64Decode(base64String.split(',')[1]);
  const blob = Utilities.newBlob(decoded, contentType, filename);
  const existing = folder.getFilesByName(filename);
  while (existing.hasNext()) existing.next().setTrashed(true);
  return folder.createFile(blob).getId();
}

function _getFileBase64(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    return `data:${blob.getContentType()};base64,${Utilities.base64Encode(blob.getBytes())}`;
  } catch (e) { return undefined; }
}
