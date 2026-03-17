
import { AccordoQuadro, PeriziaVariante, StatoVariante } from '../../types';
import { DOCUMENT_CSS, generateHeader, getContractContext, generateSignatures } from './templates';
import { generateWithRetry, cleanAiOutput, MASTER_SYSTEM_INSTRUCTION, serializeAQContext } from './config';
import { formatDate, formatCurrency } from '../../constants';

export const variantiAI = {
  // 3. GENERATORE VARIANTI (CON AI)
  generateVarianteDocumentazione: async (type: 'RELAZIONE' | 'RELAZIONE_VARIANTE' | 'SOTTOMISSIONE', aq: AccordoQuadro, variante: PeriziaVariante, extraContext?: string): Promise<string> => {
    const header = generateHeader(aq);
    const contractContext = getContractContext(aq);
    const signatures = generateSignatures(aq);
    const fullContext = serializeAQContext(aq);
    
    // --- CALCOLO PRECISO INCREMENTI E CONTESTO NORMATIVO ---
    
    // 1. Recupero Importo Contrattuale Attuale (Vigente prima di questa variante)
    const currentContractAmount = aq.quadroEconomico.importoContrattuale;

    // 2. Calcolo Delta della Variante Attuale (Lavori + Sicurezza)
    const currentVariantDelta = (variante.deltaLavori || 0) + (variante.deltaSicurezza || 0);

    // 3. Recupero Delta Storico
    const prevVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA && v.id !== variante.id).sort((a, b) => a.numero - b.numero) || [];
    const cumulativePreviousDelta = prevVariants.reduce((acc, v) => acc + (v.deltaLavori || 0) + (v.deltaSicurezza || 0), 0);

    // 4. Ricostruzione Importo Originario
    const originalContractAmount = currentContractAmount - cumulativePreviousDelta;

    // 5. Calcolo Totali e Percentuali
    const totalCumulativeDelta = cumulativePreviousDelta + currentVariantDelta;
    const newTotalContractAmount = currentContractAmount + currentVariantDelta;
    
    const percentCumulative = originalContractAmount > 0 ? (totalCumulativeDelta / originalContractAmount) * 100 : 0;
    const currentVariantPercent = originalContractAmount > 0 ? (currentVariantDelta / originalContractAmount) * 100 : 0;
    const previousVariantPercent = originalContractAmount > 0 ? (cumulativePreviousDelta / originalContractAmount) * 100 : 0;

    // 6. Costruzione Stringa Storia Varianti per AI
    let historyPrompt = "";
    if (prevVariants.length > 0) {
        historyPrompt = `
        STORIA VARIANTI PRECEDENTI (DA CITARE NELLA NARRAZIONE):
        L'Accordo Quadro ha subito le seguenti modifiche precedenti:
        ${prevVariants.map(v => {
            const vDelta = (v.deltaLavori || 0) + (v.deltaSicurezza || 0);
            const vPerc = originalContractAmount > 0 ? (vDelta / originalContractAmount) * 100 : 0;
            return `- Variante n. ${v.numero} approvata il ${formatDate(v.dataApprovazione)}: Importo ${formatCurrency(vDelta)} (Incidenza: ${vPerc.toFixed(2)}%)`;
        }).join('\n')}
        
        Incidenza Cumulativa Precedente: ${previousVariantPercent.toFixed(2)}%.
        Incidenza Variante Attuale (n. ${variante.numero}): ${currentVariantPercent.toFixed(2)}%.
        INCIDENZA TOTALE CUMULATIVA: ${percentCumulative.toFixed(2)}%.
        
        ISTRUZIONE IMPORTANTE:
        Devi spiegare l'evoluzione. Esempio: "Considerato che la variante n.1 aveva un'incidenza del X% (Quinto d'Obbligo), con la presente variante n.2 del Y%, l'incidenza complessiva raggiunge il Z%, configurandosi come Variante in Corso d'Opera ai sensi dell'Art. 120 c.2".
        `;
    } else {
        historyPrompt = "Questa è la PRIMA variante in corso d'opera. Non ci sono precedenti modifiche contrattuali.";
    }

    // 7. Determinazione Riferimento Normativo Attuale
    let legalFramework = "";
    let legalContextDescription = "";

    if (Math.abs(percentCumulative) <= 20) {
        legalFramework = "Quinto d'Obbligo (Art. 120 c.9 D.Lgs. 36/2023)";
        legalContextDescription = `La variazione cumulativa (${percentCumulative.toFixed(2)}%) rientra nel limite del 20% dell'importo originario.`;
    } else if (Math.abs(percentCumulative) <= 50) {
        legalFramework = "Variante in Corso d'Opera (Art. 120 c.2 D.Lgs. 36/2023)";
        legalContextDescription = `La variazione cumulativa (${percentCumulative.toFixed(2)}%) supera il quinto d'obbligo ma resta entro il 50%.`;
    } else {
        legalFramework = "Superamento Limiti Art. 120";
        legalContextDescription = `ATTENZIONE: Variazione cumulativa (${percentCumulative.toFixed(2)}%) oltre i limiti.`;
    }

    // --- GENERAZIONE TABELLA QE COMPARATIVO (HTML STATICO INIETTATO) ---
    const pre = variante.quadroEconomicoPre;
    const post = variante.quadroEconomicoPost;
    const fmt = formatCurrency;
    const delta = (p: number, a: number) => {
        const val = (p || 0) - (a || 0);
        return val === 0 ? '-' : (val > 0 ? `+${fmt(val)}` : fmt(val));
    };

    const qeTableHTML = `
    <table style="width:100%; border-collapse:collapse; font-size:10pt; margin-top:10px; margin-bottom:10px;">
        <tr style="background-color:#f0f0f0; font-weight:bold;">
            <td style="border:1px solid #000; padding:5px;">VOCE DI SPESA</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">PRE-VARIANTE</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">DELTA</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">POST-VARIANTE</td>
        </tr>
        <tr>
            <td style="border:1px solid #000; padding:5px;"><strong>A. LAVORI</strong></td><td colspan="3" style="border:1px solid #000;"></td>
        </tr>
        <tr>
            <td style="border:1px solid #000; padding:5px; padding-left:15px;">a.1 Lavori a misura</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(pre.importoBaseGara)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${delta(post.importoBaseGara, pre.importoBaseGara)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(post.importoBaseGara)}</td>
        </tr>
        <tr>
            <td style="border:1px solid #000; padding:5px; padding-left:15px;">a.2 Manodopera</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(pre.importoManodopera)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${delta(post.importoManodopera, pre.importoManodopera)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(post.importoManodopera)}</td>
        </tr>
        <tr>
            <td style="border:1px solid #000; padding:5px; padding-left:15px;">a.3 Sicurezza</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(pre.importoSicurezza)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${delta(post.importoSicurezza, pre.importoSicurezza)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(post.importoSicurezza)}</td>
        </tr>
        <tr style="font-weight:bold; background-color:#fafafa;">
            <td style="border:1px solid #000; padding:5px;">TOTALE A (Contratto)</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(pre.importoContrattuale)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${delta(post.importoContrattuale, pre.importoContrattuale)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(post.importoContrattuale)}</td>
        </tr>
        <tr>
            <td style="border:1px solid #000; padding:5px;"><strong>B. SOMME A DISP.</strong></td><td colspan="3" style="border:1px solid #000;"></td>
        </tr>
        <tr>
            <td style="border:1px solid #000; padding:5px; padding-left:15px;">Totale Somme B</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(pre.sommeDisposizioneTotale)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${delta(post.sommeDisposizioneTotale, pre.sommeDisposizioneTotale)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(post.sommeDisposizioneTotale)}</td>
        </tr>
        <tr style="font-weight:bold; background-color:#333; color:#fff;">
            <td style="border:1px solid #000; padding:5px;">TOTALE COMPLESSIVO</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(pre.totaleComplessivo)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${delta(post.totaleComplessivo, pre.totaleComplessivo)}</td>
            <td style="border:1px solid #000; padding:5px; text-align:right;">${fmt(post.totaleComplessivo)}</td>
        </tr>
    </table>`;

    // --- ANALISI SCENARIO E TEMPI ---
    let scenarioPrompt = "";
    if (variante.scenario === 'COMPLETAMENTO_ODS') {
        scenarioPrompt = `
        SCENARIO VARIANTE: COMPLETAMENTO ODS EMESSI
        La variante si rende necessaria per dare copertura finanziaria e contrattuale ad Ordini di Servizio già emessi o lavorazioni resesi indispensabili.
        Se ci sono OdS collegati, citali genericamente come 'disposizioni della D.L.'.
        `;
    } else if (variante.scenario === 'COPERTURA_BOZZE') {
        scenarioPrompt = `
        SCENARIO VARIANTE: COPERTURA NUOVI LAVORI
        La variante serve a contrattualizzare nuovi interventi imprevisti o migliorativi programmati dalla D.L. (Interventi Programmati).
        `;
    } else if (variante.scenario === 'PLAFOND_PONTE') {
        scenarioPrompt = `
        SCENARIO VARIANTE: PONTE PLAFOND / PROROGA TECNICA
        RIFERIMENTO NORMATIVO OBBLIGATORIO: Disciplinato dall'art. 120, comma 11, del D.Lgs. 36/2023.
        La variante non è finalizzata all'esecuzione di nuovi lavori specifici, ma all'estensione della durata temporale dell'Accordo Quadro ("Proroga Tecnica") per il tempo strettamente necessario all'espletamento delle procedure per l'individuazione del nuovo contraente.
        MOTIVAZIONE OBBLIGATORIA: Garantire la continuità del servizio manutentivo essenziale ed evitare interruzioni di pubblico servizio.
        `;
    }

    let timePrompt = "";
    if (variante.scenario === 'PLAFOND_PONTE') {
        timePrompt = `
        ANALISI TEMPI:
        Si dispone l'estensione temporale dell'Accordo Quadro ai sensi dell'art. 120, comma 11, del D.Lgs. 36/2023 (Proroga Tecnica) fino al subentro del nuovo aggiudicatario.
        Non è previsto un numero di giorni fisso ma una condizione risolutiva legata alla nuova aggiudicazione.
        `;
    } else if (variante.impattoTempi > 0) {
        timePrompt = `
        ANALISI TEMPI:
        In relazione alle nuove lavorazioni introdotte, si riconosce un incremento dei tempi contrattuali pari a giorni: ${variante.impattoTempi}.
        La nuova scadenza contrattuale viene ricalcolata di conseguenza.
        `;
    } else {
        timePrompt = `
        ANALISI TEMPI:
        Le lavorazioni di variante non comportano incremento dei tempi contrattuali, in quanto eseguibili contestualmente alle lavorazioni principali o entro i margini temporali vigenti.
        `;
    }

    let promptSpecifics = "";
    let docTitle = "";
    
    // HEADER SPECIFICO VARIANTE (CORRETTO: SOLO TITOLO SU UN RIGO)
    const variantSubHeader = `
        <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="margin: 0; font-size: 14pt;">PERIZIA DI VARIANTE n. ${variante.numero} del ${formatDate(variante.dataPerizia)}</h1>
        </div>
    `;

    switch(type) {
        case 'RELAZIONE':
            docTitle = "RELAZIONE DEL RUP";
            promptSpecifics = `
            Il documento è: ${docTitle}.
            Il RUP esamina la proposta di variante n. ${variante.numero}.
            
            ${historyPrompt}

            ANALISI NORMATIVA E FINANZIARIA OBBLIGATORIA:
            Riporta nel testo che:
            - L'importo originario del contratto era: ${formatCurrency(originalContractAmount)}.
            - L'importo attuale (prima della variante) è: ${formatCurrency(currentContractAmount)}.
            - L'importo della presente variante è: ${formatCurrency(currentVariantDelta)}.
            - Il nuovo importo contrattuale diventa: ${formatCurrency(newTotalContractAmount)}.
            - L'incidenza percentuale cumulativa rispetto all'originario è del: ${percentCumulative.toFixed(2)}%.
            
            CAPITOLO 4. QUADRO ECONOMICO COMPARATIVO:
            Il quadro economico generato deve essere semplicemente quello copiato dalla tabella seguente.
            ATTENZIONE: L'AI DEVE VEDERE I NUMERI MA NON DEVE FARE NESSUN CALCOLO. INSERIRE LA TABELLA HTML ESATTAMENTE COME FORNITA.
            
            ${qeTableHTML}

            CONCLUSIONE:
            Visto che la variante rientra nel ${legalFramework}, il RUP esprime parere favorevole e ne propone l'approvazione.
            `;
            break;

        case 'RELAZIONE_VARIANTE':
            docTitle = "RELAZIONE TECNICA E GIUSTIFICATIVA";
            promptSpecifics = `
            Il documento è: ${docTitle}.
            Il Direttore dei Lavori GIUSTIFICA la necessità della variante n. ${variante.numero}.
            
            DESCRIZIONE TECNICA (INPUT UTENTE): 
            "${variante.descrizioneTecnica}"

            ${scenarioPrompt}
            ${historyPrompt}
            ${timePrompt}
            
            CAPITOLO 4. QUADRO ECONOMICO E CONTABILIZZAZIONE:
            Usa esattamente il seguente testo introduttivo e poi INSERISCI LA TABELLA HTML fornita sotto:
            
            "La presente variante modifica l'importo complessivo dei lavori dell'Accordo Quadro da ${formatCurrency(currentContractAmount)} a ${formatCurrency(newTotalContractAmount)}; pertanto il delta aggiuntivo è pari a ${currentVariantDelta > 0 ? '+' : ''}${formatCurrency(currentVariantDelta)}, portando l'incremento di questa specifica variante al ${currentVariantPercent.toFixed(2)}% rispetto all'importo originario (${formatCurrency(originalContractAmount)}).
            L'incremento cumulativo totale raggiunge il ${percentCumulative.toFixed(2)}%.
            Pertanto si configura una variante nell'ambito del ${legalFramework}, come evincibile dal seguente quadro comparativo:"

            Il quadro economico generato deve essere semplicemente quello copiato dalla tabella seguente.
            ATTENZIONE: L'AI DEVE VEDERE I NUMERI MA NON DEVE FARE NESSUN CALCOLO. INSERIRE LA TABELLA HTML ESATTAMENTE COME FORNITA.

            ${qeTableHTML}

            "Resta inteso che la contabilizzazione delle nuove attività avverrà mediante l'applicazione dei prezzi unitari contrattuali e/o dei nuovi prezzi, con il ribasso d'asta del ${aq.datiAmministrativi.ribassoAsta}%."

            ISTRUZIONI STRUTTURA:
            1. Premessa e Stato di Fatto (descrivi brevemente l'appalto e cita le varianti precedenti se esistono).
            2. Motivazioni della Variante (Usa le informazioni dello scenario sopra).
            3. Descrizione delle nuove lavorazioni.
            4. Quadro Economico e Contabilizzazione (Usa il blocco sopra).
            5. Impatto sui Tempi (Usa il blocco analisi tempi sopra).
            `;
            break;

        case 'SOTTOMISSIONE':
            docTitle = "ATTO DI SOTTOMISSIONE";
            promptSpecifics = `
            Il documento è: ${docTitle}.
            L'Impresa Appaltatrice DICHIARA di accettare i nuovi prezzi e le nuove condizioni derivanti dalla Variante n. ${variante.numero}.
            
            DATI ESSENZIALI DA RIPORTARE:
            - Nuovo Importo Netto Contratto: ${formatCurrency(variante.quadroEconomicoPost.importoContrattuale)}.
            - Proroga concessa: ${variante.impattoTempi} giorni (o specificare se Proroga Tecnica indefinita ex Art. 120 c.11).
            - Inquadramento: ${legalFramework}.
            
            L'Impresa rinuncia a qualsiasi riserva o pretesa economica ulteriore per i fatti oggetto della presente variante.
            `;
            break;
    }

    const prompt = `
      ${MASTER_SYSTEM_INSTRUCTION}
      
      CONTESTO PROGETTO:
      ${fullContext}

      OBIETTIVO: Redigi il documento "${docTitle}" per la Variante n. ${variante.numero}.
      
      ISTRUZIONI SPECIFICHE:
      ${promptSpecifics}
      ${extraContext || ''}
      
      IMPORTANTE:
      - NON inserire l'Ente Appaltante come titolo principale.
      - Inizia con il titolo del documento "${docTitle}".
      - Usa linguaggio tecnico impeccabile.
      - Se è Relazione RUP o Tecnica, Devi INSERIRE la tabella HTML fornita esattamente dove richiesto. NON provare a ricrearla o ricalcolarla.
    `;

    try {
        const response = await generateWithRetry({ 
            model: 'gemini-2.5-flash', // PRIORITY 1
            contents: [{ role: 'user', parts: [{ text: prompt }] }]
        });
        const content = cleanAiOutput(response.text || '');
        return DOCUMENT_CSS + header + '<div class="doc-container">' + variantSubHeader + contractContext + content + signatures + '</div>';
    } catch (e) { 
        return `${DOCUMENT_CSS}${header}<div class="doc-container"><h1 class="text-red-600">Errore Generazione AI</h1><p>Si è verificato un errore. Riprova.</p></div>`; 
    }
  }
};
