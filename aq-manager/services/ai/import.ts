
import { generateWithRetry, cleanAiOutput } from './config';

export const importAI = {
  // 1. SMART IMPORT (Vision)
  analyzeDocumentForForm: async (base64Data: string, mimeType: string): Promise<any> => {
    try {
        const response = await generateWithRetry({
            model: 'gemini-2.5-flash', // PRIORITY 1
            contents: [
                { role: 'user', parts: [
                    { inlineData: { mimeType: mimeType, data: base64Data } },
                    { text: `
                        Sei un esperto analista di contratti pubblici (D.Lgs 36/2023). Analizza questo documento (Determina, Contratto o Quadro Economico).
                        Estrai i seguenti dati e restituisci SOLO un JSON valido con questa struttura esatta:
                        {
                            "cig": "Codice CIG (10 caratteri)",
                            "cup": "Codice CUP (15 caratteri)",
                            "oggetto": "Oggetto/Descrizione COMPLETA ed ESATTA come riportata nel documento (NON riassumere)",
                            "titoloBreve": "Titolo BREVE e riassuntivo per la dashboard (es. 'AQ Manutenzione OG1 presso P.O. Aversa')",
                            "luogoEsecuzione": "Città/Indirizzo esatto (se non esplicito, deducilo dall'oggetto)",
                            "durataMesi": numero (se indicata in mesi),
                            "durataGiorni": numero (se indicata in giorni, o converti: mesi * 30),
                            "stazioneAppaltante": { 
                                "ente": "Nome Ente", 
                                "rup": "Nome RUP completo di titolo professionale (Arch./Ing./Geom./Dott.) se presente" 
                            },
                            "ufficioDL": { 
                                "direttoreLavori": "Nome DL completo di titolo professionale (Arch./Ing./Geom.) se presente" 
                            },
                            "operatore": { 
                                "ragioneSociale": "Nome Impresa", 
                                "piva": "Partita IVA",
                                "sedeLegale": "Indirizzo completo Sede Legale (Via, Città, CAP)",
                                "legaleRappresentante": "Nome e Cognome Legale Rappresentante"
                            },
                            "datiAmministrativi": {
                                "numeroContratto": "Rep. N.",
                                "dataContratto": "YYYY-MM-DD",
                                "determinaAggiudicazione": "N. Det",
                                "dataDeterminaAggiudicazione": "YYYY-MM-DD",
                                "ribassoAsta": numero_percentuale,
                                "categoriaSOA": ["OG1", "OG11", "OS6"]
                            },
                            "quadroEconomico": {
                                "importoBaseGara": numero,
                                "importoSicurezza": numero,
                                "importoManodopera": numero,
                                "importoContrattuale": numero (Somma A),
                                "sommeDisposizioneTotale": numero (Somma B),
                                "totaleComplessivo": numero (A+B)
                            }
                        }
                        
                        ISTRUZIONI IMPORTANTI:
                        1. Per RUP e Direttore Lavori, cerca attentamente i titoli (Arch., Ing., Geom.) prima del nome e includili SEMPRE.
                        2. Cerca esplicitamente la "Sede Legale" dell'impresa aggiudicataria nel contratto o nella visura allegata.
                        3. Cerca il "Legale Rappresentante" che firma per l'impresa.
                        4. Cerca la "Durata" dei lavori/accordo quadro. Se in anni, converti in mesi.
                        5. Cerca le Categorie SOA (es. OG1, OG11, OS6) menzionate e inseriscile nell'array "categoriaSOA".
                        6. Il campo 'oggetto' deve essere la TRASCRIZIONE FEDELE del titolo completo.
                        7. Il campo 'titoloBreve' deve essere una SINTESI INTELLIGENTE (es. "AQ Manutenzione OG1 presso P.O. di Aversa").
                        8. Se un campo non è presente, lascialo null o stringa vuota. Non inventare dati.
                    `}
                ]}
            ],
            config: { responseMimeType: "application/json" }
        });
        
        const cleanJson = cleanAiOutput(response.text || '{}');
        return JSON.parse(cleanJson);
    } catch (e) { 
        console.error("AI Import Error:", e);
        return null; 
    }
  }
};
