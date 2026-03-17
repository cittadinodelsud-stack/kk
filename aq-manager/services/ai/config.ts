
import { GoogleGenAI } from "@google/genai";
import { AccordoQuadro, StatoVariante, StatoDocumento, TipoVerbale } from '../../types';
import { formatDate, formatCurrency } from '../../constants';

// --- FIX CRITICO: Lettura chiave da variabile globale iniettata da GAS ---
// In ambiente GAS (browser), process.env non esiste.
const apiKey = (window as any).ENV?.API_KEY || 'MISSING_KEY';

if (apiKey === 'MISSING_KEY' || apiKey.includes('INSERISCI')) {
    console.error("FATAL ERROR: API Key non configurata in Code.gs.");
}

export const ai = new GoogleGenAI({ apiKey: apiKey });

// HELPER: Retry logic con Diagnostica Migliorata e Fallback Modello
export const generateWithRetry = async (params: any, retries = 3, delay = 2000): Promise<any> => {
    try {
        const result = await ai.models.generateContent(params);
        
        // Verifica risposta vuota
        if (!result || !result.text) {
             throw new Error("Risposta vuota dal modello (Response is null or text is empty).");
        }
        
        return result;
    } catch (error: any) {
        console.error("AI GENERATION ERROR DETAILED:", error);

        // Gestione Errori Specifici Google GenAI
        const status = error?.status || error?.response?.status;
        const msg = error?.message || error?.toString();

        if (status === 401 || status === 403 || msg.includes('API key')) {
            throw new Error(`Errore Autorizzazione (${status}): Chiave API non valida o permessi insufficienti. Verifica Code.gs.`);
        }
        
        // FIX 404: Modello non trovato o deprecato -> Fallback Chain
        if (status === 404 || msg.includes('not found') || msg.includes('not supported') || status === 400) {
            console.warn(`Model ${params.model} not found/supported. Trying fallback...`);
            
            // Priority 1: 2.5 -> Fallback to 2.0
            if (params.model.includes('2.5')) {
                console.log("Fallback: gemini-2.5 -> gemini-2.0-flash");
                params.model = 'gemini-2.0-flash';
                return generateWithRetry(params, retries, delay);
            }
            // Priority 2: 2.0 -> Fallback to 1.5 (Stable)
            else if (params.model.includes('2.0')) {
                console.log("Fallback: gemini-2.0 -> gemini-1.5-flash");
                params.model = 'gemini-1.5-flash';
                return generateWithRetry(params, retries, delay);
            }
            
            throw new Error(`Modello non trovato (${params.model}) e fallback falliti. Riprova o verifica la chiave.`);
        }

        if (status === 429 || msg.includes('quota') || msg.includes('limit')) {
            throw new Error("Quota Esaurita (429). Hai superato il limite di richieste o token per questo minuto.");
        }

        const isOverloaded = status === 503 || (msg && msg.toLowerCase().includes('overloaded'));
        if (isOverloaded && retries > 0) {
            console.warn(`Model Overloaded. Retrying in ${delay}ms... (${retries} attempts left)`);
            await new Promise(resolve => setTimeout(resolve, delay));
            return generateWithRetry(params, retries - 1, delay * 2);
        }
        
        // Rilancia l'errore con un messaggio pulito per l'UI
        throw new Error(`Errore AI (${status || 'Unknown'}): ${msg.substring(0, 100)}...`);
    }
};

// --- CONTEXT SERIALIZER: LA MEMORIA DEL PROGETTO ---
export const serializeAQContext = (aq: AccordoQuadro): string => {
    const qe = aq.quadroEconomico;
    const am = aq.datiAmministrativi;
    
    // Storia Eventi
    const eventsHistory = aq.eventi
        ?.filter(e => e.statoDocumento === StatoDocumento.EMESSO)
        .sort((a,b) => new Date(a.data).getTime() - new Date(b.data).getTime())
        .map(e => `- ${formatDate(e.data)}: ${e.tipo} (n.${e.numero || '-'})`)
        .join('\n') || "Nessun evento pregresso.";

    // Storia Varianti
    const variantsHistory = aq.varianti
        ?.filter(v => v.stato === StatoVariante.APPROVATA)
        .map(v => `- Var. n.${v.numero} del ${formatDate(v.dataApprovazione)}: Delta ${formatCurrency((v.deltaLavori||0)+(v.deltaSicurezza||0))}`)
        .join('\n') || "Nessuna variante precedente.";

    // Calcolo Avanzamento Economico
    const totalLiquidato = aq.sals.reduce((acc, s) => acc + s.importoNetto, 0);
    const percAvanzamento = qe.importoContrattuale > 0 ? (totalLiquidato / qe.importoContrattuale) * 100 : 0;

    return `
    DATI GENERALI ACCORDO QUADRO:
    - CIG (Codice Identificativo Gara): ${aq.cig}
    - CUP: ${aq.cup || 'N.D.'}
    - Oggetto: ${aq.oggetto}
    - Luogo Esecuzione: ${aq.luogoEsecuzione}
    - Contratto: Rep. ${am.numeroContratto} del ${formatDate(am.dataContratto)}
    - Durata: ${aq.durataMesi} Mesi
    - Stato Attuale: ${aq.stato}

    DATI AMMINISTRATIVI E CONTRATTUALI:
    - Prezzario di Riferimento: ${am.prezzarioContrattuale || 'Prezzario Ufficiale di Riferimento'}
    - Ribasso d'Asta: ${am.ribassoAsta}%
    - Determina Aggiudicazione: ${am.determinaAggiudicazione} del ${formatDate(am.dataDeterminaAggiudicazione)}

    SOGGETTI (NON INVENTARE NOMI, USA QUESTI):
    - RUP: ${aq.stazioneAppaltante.rup}
    - Direttore dei Lavori (DL): ${aq.ufficioDL.direttoreLavori || aq.stazioneAppaltante.rup}
    - Coordinatore Sicurezza (CSE): ${aq.sicurezza.cse || 'Non previsto'}
    - Impresa Appaltatrice: ${aq.operatore.ragioneSociale}
      * Sede Legale: ${aq.operatore.sedeLegale}
      * P.IVA: ${aq.operatore.piva}
      * Legale Rappresentante: ${aq.operatore.legaleRappresentante}

    QUADRO ECONOMICO VIGENTE:
    - Importo Contrattuale (Lavori + Sicurezza): ${formatCurrency(qe.importoContrattuale)}
    - Somme a Disposizione: ${formatCurrency(qe.sommeDisposizioneTotale)}
    - Totale Complessivo: ${formatCurrency(qe.totaleComplessivo)}
    - Avanzamento Lavori: ${percAvanzamento.toFixed(2)}%

    STORIA ESECUZIONE (CRONOLOGIA):
    ${eventsHistory}

    STORIA VARIANTI:
    ${variantsHistory}
    `;
};

// --- MASTER POWER PROMPT ---
export const MASTER_SYSTEM_INSTRUCTION = `
Sei un Tecnico Esperto (Direttore dei Lavori) e stai redigendo un atto amministrativo formale.

REGOLA AUREA N.1 (STRUTTURA HTML OBBLIGATORIA):
Devi restituire SOLO ED ESCLUSIVAMENTE codice HTML puro per il corpo del documento.
NON usare Markdown (niente **, #, -). Usa solo tag HTML.
NON includere \`\`\`html o altri blocchi di codice.

!!! IMPORTANTE: DIVIETO ASSOLUTO DI INTESTAZIONI ENTE !!!
Il documento generato verrà stampato su carta intestata.
QUINDI:
- NON scrivere "COMUNE DI...", "AZIENDA..." o il nome dell'ente come prima riga.
- NON inserire loghi o placeholder di loghi.
- INIZIA SUBITO con il titolo del verbale (es. <h1>VERBALE...</h1>).

REGOLA DI CORRETTEZZA TECNICA (CRITICA):
- I materiali, le forniture e i cicli applicativi devono essere definiti conformi al "Capitolato Speciale d'Appalto" (CSA), alle Schede Tecniche approvate e alla "Perfetta Regola d'Arte".
- NON SCRIVERE MAI "conformi al Prezzario" o "previsti dal Prezzario" riferito a specifiche tecniche di materiali o posa. Il Prezzario definisce solo i prezzi.
- Se nel contesto è indicato un "Prezzario di Riferimento" specifico (es. "Prezzario Regione Lazio 2024"), DEVI citarlo per esteso. NON scrivere solo "Prezzario di riferimento".
- Se devi citare il Prezzario, fallo solo in riferimento alla contabilizzazione economica (es. "voci desunte dal Prezzario").

REGOLA AUREA N.2 (FORMATTAZIONE TESTO):
- Usa <p style="margin-bottom: 10px; text-align: justify;"> per ogni paragrafo.
- Usa <br> per andare a capo.
- Usa <strong>Testo</strong> per i grassetti (nomi, date, importi).
- Usa <ul><li>...</li></ul> per gli elenchi puntati.

REGOLA AUREA N.3 (LOGICA ACCORDO QUADRO):
Stai gestendo un ACCORDO QUADRO DI MANUTENZIONE (Art. 59 D.Lgs. 36/2023).
- NON scrivere "Visto il progetto esecutivo". Scrivi "Visti gli elaborati contrattuali, il Prezzario e il Capitolato Speciale d'Appalto".
- NON scrivere "Consegna delle aree" come se fosse un cantiere chiuso. Scrivi "Disponibilità delle aree oggetto di intervento puntuale".
- L'Accordo Quadro è un contenitore ("Cornice") che viene attuato tramite Ordini di Servizio (OdS).
- Non esiste un "termine lavori" unico fisso, ma una "scadenza dell'Accordo Quadro".

REGOLA AUREA N.4 (NO FIRME):
NON generare spazi per le firme alla fine. Il documento deve terminare con data e luogo.
`;

export const cleanAiOutput = (text: string) => {
    if (!text) return '';
    // Rimuove markdown code blocks e pulisce eventuali spazi iniziali
    return text
        .replace(/^```html\s*/i, '') // Rimuove ```html all'inizio
        .replace(/^```\s*/i, '')     // Rimuove ``` all'inizio
        .replace(/```$/g, '')        // Rimuove ``` alla fine
        .trim();
};
