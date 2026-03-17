
import { generateWithRetry, cleanAiOutput, MASTER_SYSTEM_INSTRUCTION, serializeAQContext } from './config';
import { DOCUMENT_CSS, generateHeader, generateSignatures } from './templates';
import { AccordoQuadro } from '../../types';

export const documentsAI = {
  // 2. GENERATORE VERBALI & ODS (CON AI)
  generateDocument: async (tipoDoc: string, aq: AccordoQuadro, specificData: any): Promise<string> => {
    const header = generateHeader(aq); // Intestazione grafica (Logo + Ente) gestita dal codice, NON dall'AI
    const signatures = generateSignatures(aq);
    
    const fullContext = serializeAQContext(aq);

    const prompt = `
      ${MASTER_SYSTEM_INSTRUCTION}
      
      CONTESTO DATI PROGETTO:
      ${fullContext}

      OBIETTIVO:
      Scrivi il contenuto HTML per il documento: "${tipoDoc}".
      
      DATI SPECIFICI DA INSERIRE NEL TESTO: 
      ${JSON.stringify(specificData, null, 2)}

      ISTRUZIONI DI STILE:
      - Il documento deve essere formattato in HTML puro.
      - Usa Font Arial 12pt per i titoli (<h1>).
      - Usa Font Times New Roman 11pt per il corpo.
      - Non inserire CSS o tag <style>, usa solo tag HTML semantici (p, ul, li, strong).
      - ASSOLUTAMENTE NON inserire intestazioni, loghi, nomi dell'ente o "carta intestata" all'inizio del documento. L'intestazione è già gestita automaticamente dal sistema. Inizia direttamente con il titolo del documento.

      SCHEMA OBBLIGATORIO OUTPUT (Segui rigorosamente):
      
      <ai_title>[QUI SCRIVI UN OGGETTO SINTETICO E PROFESSIONALE PER IL REGISTRO (Max 10 parole, es: "Impermeabilizzazione copertura Ala Nord")]</ai_title>

      <table style="width: 100%; border: none; margin-bottom: 0px;">
        <tr>
          <td style="text-align: center; border: none; padding: 0;">
             <div style="font-weight: bold; font-size: 14pt; line-height: 1.2;">${tipoDoc.toUpperCase()}</div>
             <div style="font-style: italic; font-size: 10pt; line-height: 1.2;">ai sensi dell'Art. [INSERISCI QUI L'ARTICOLO DI LEGGE SPECIFICO PER QUESTO TIPO DI ATTO] del D.Lgs 36/2023</div>
          </td>
        </tr>
      </table>
      
      <h1 style="text-align: center; font-size: 12pt; margin-top: 10px;">${aq.oggetto} - CIG: ${aq.cig}</h1>
      
      <p>L'anno <strong>...</strong>, il giorno <strong>...</strong> del mese di <strong>...</strong>...</p>
      
      [INSERISCI QUI IL CORPO DEL VERBALE DIVISO IN PARAGRAFI <p>]
      [USA ELENCHI PUNTATI <ul> PER I DETTAGLI]
      
      <p style="margin-top: 20px;">Redatto, letto e sottoscritto.</p>
      <p style="text-align: right;">[Luogo], lì [Data]</p>
    `;

    try {
        const response = await generateWithRetry({ 
            model: 'gemini-2.5-flash', // PRIORITY 1
            contents: [{ role: 'user', parts: [{ text: prompt }] }]
        });
        
        let content = cleanAiOutput(response.text || '');
        
        // --- PULIZIA CHIRURGICA INTESTAZIONE ENTE E TESTO SPURIO ---
        // Cerchiamo l'inizio del VERO titolo all'interno della tabella (come da schema prompt).
        // Tutto ciò che è prima (escluso ai_title) viene rimosso.
        
        const docTitle = tipoDoc.toUpperCase();
        // Regex che cerca il titolo principale nel corpo (dentro tabella o div)
        const safeTitle = docTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        
        // Regex migliorata: cerca il titolo anche se ci sono tag in mezzo (es. <div><b>TITOLO</b></div>)
        // Cerca l'apertura della tabella che contiene il titolo.
        const tableRegex = new RegExp(`<table[^>]*>.*?(?:<div[^>]*>\\s*)?${safeTitle}.*?<\/table>`, 'is');
        
        const match = content.match(tableRegex);
        
        if (match && match.index !== undefined && match.index > 0) {
            // Se c'è <ai_title> all'inizio, lo preserviamo (serve ai metadati).
            const aiTitleMatch = content.match(/<ai_title>.*?<\/ai_title>/is);
            let aiTitlePart = "";
            if (aiTitleMatch) {
                aiTitlePart = aiTitleMatch[0];
            }

            // Tagliamo tutto ciò che c'è prima della tabella del titolo, mantenendo solo ai_title.
            // Questo rimuove intestazioni ente, loghi testuali o riassunti oggetto inseriti erroneamente dall'AI prima del titolo.
            const htmlBody = content.substring(match.index);
            content = aiTitlePart + htmlBody;

        } else if (!match) {
            // Fallback: Se il titolo non è stato trovato nella struttura attesa (tabella),
            // proviamo a rimuovere solo le intestazioni ente note.
            content = content.replace(/<h1[^>]*>(COMUNE|AZIENDA|REGIONE|ENTE|DIREZIONE|STAZIONE).*?<\/h1>/gi, '');
        }

        return DOCUMENT_CSS + header + '<div class="doc-container">' + content + signatures + '</div>';
    } catch (e) { return "Errore Generazione Documento"; }
  }
};
