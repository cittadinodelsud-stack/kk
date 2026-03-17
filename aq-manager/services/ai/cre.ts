
import { AccordoQuadro, TipoVerbale, StatoVariante, StatoDocumento } from '../../types';
import { formatDate, formatCurrency } from '../../constants';
import { generateQETable, generateQEFinalTable, wrapNote } from './templates';

// Helper per ridurre interlinea tabelle QE
const compactQE = (html: string) => {
    return html
        .replace(/padding: 6px;/g, 'padding: 2px 4px; font-size: 9pt; line-height: 1.1;')
        .replace(/font-size: 11pt;/g, 'font-size: 9pt;');
};

// Mappa Causali per narrativa discorsiva
const causaleMap: Record<string, string> = {
    'IMPREVISTO': 'circostanze impreviste e imprevedibili',
    'ERRORE_PROGETTO': 'rettifica di errori o omissioni progettuali',
    'VARIANTE_MIGLIORATIVA': 'migliorie tecniche funzionali all\'opera',
    'NORMATIVA': 'sopravvenute disposizioni normative',
    'NUOVE_TECNOLOGIE': 'l\'impiego di nuovi materiali o tecnologie'
};

// Helper date
const addDays = (date: Date, days: number) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

// Generatore Ex All. 1: OdS
const generateOdsTableHTML = (odsList: any[]) => {
    const validOds = odsList.filter(o => o.numero > 0).sort((a,b) => a.numero - b.numero);
    
    if (validOds.length === 0) return "<p><i>Nessun Ordine di Servizio emesso.</i></p>";
    
    const count = validOds.length;
    const totalNetto = validOds.reduce((acc, o) => acc + o.importoNetto, 0);

    const rows = validOds.map(o => `
            <tr>
                <td class="text-center"><strong>${o.numero}</strong></td>
                <td class="text-center">${formatDate(o.dataEmissione)}</td>
                <td>${o.oggetto}</td>
                <td class="text-right font-bold">${formatCurrency(o.importoNetto)}</td>
                <td class="text-right" style="font-size: 8pt;">${formatCurrency(o.importoManodopera)}</td>
                <td class="text-right" style="font-size: 8pt;">${formatCurrency(o.importoSicurezza)}</td>
            </tr>
        `).join('');

    return `
    <p style="margin-bottom: 10px;">Sono stati emessi n. <strong>${count}</strong> Ordini di Servizio per un importo complessivo netto di <strong>${formatCurrency(totalNetto)}</strong>.</p>
    <table>
        <thead>
            <tr>
                <th width="5%">N.</th>
                <th width="12%">Data</th>
                <th width="38%">Oggetto</th>
                <th width="15%">Imp. Netto</th>
                <th width="15%">Di cui Mano.</th>
                <th width="15%">Di cui Sic.</th>
            </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
            <tr style="background-color: #eee; font-weight: bold;">
                <td colspan="3" class="text-right">TOTALE</td>
                <td class="text-right">${formatCurrency(totalNetto)}</td>
                <td class="text-right">${formatCurrency(validOds.reduce((acc, o) => acc + (o.importoManodopera || 0), 0))}</td>
                <td class="text-right">${formatCurrency(validOds.reduce((acc, o) => acc + (o.importoSicurezza || 0), 0))}</td>
            </tr>
        </tfoot>
    </table>`;
};

// Generatore Ex All. 3: SAL + Anticipazione
const generateSalTableHTML = (aq: AccordoQuadro) => {
    // Anticipazione
    let anticipazioneHTML = "";
    if (aq.datiAmministrativi?.anticipazioneErogata) {
        const detNum = aq.datiAmministrativi.determinaAnticipazione || 'N.D.';
        const detData = formatDate(aq.datiAmministrativi.dataDeterminaAnticipazione);
        const imp = formatCurrency(aq.datiAmministrativi.importoAnticipazione);
        
        anticipazioneHTML = `
        <div class="chapter-title" style="text-align: left;">ANTICIPAZIONE</div>
        <p style="margin-bottom: 10px;">Con determina n. <strong>${detNum}</strong> del <strong>${detData}</strong> è stata emessa anticipazione per un importo pari a <strong>${imp}</strong>.</p>
        <table>
            <thead>
                <tr>
                    <th>Atto Approvazione</th>
                    <th>Data Erogazione</th>
                    <th>Importo</th>
                    <th>Percentuale</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="text-center">${aq.datiAmministrativi.determinaAnticipazione || '-'}</td>
                    <td class="text-center">${formatDate(aq.datiAmministrativi.dataDeterminaAnticipazione)}</td>
                    <td class="text-right font-bold">${formatCurrency(aq.datiAmministrativi.importoAnticipazione)}</td>
                    <td class="text-center">20%</td> 
                </tr>
            </tbody>
        </table>`;
    } else {
        anticipazioneHTML = `
        <div class="chapter-title" style="text-align: left;">ANTICIPAZIONE</div>
        <p>Durante la fase di esecuzione non è stata richiesta ed emessa alcuna anticipazione.</p>
        `;
    }

    // SAL Ordinari
    const salOrdinari = (aq.sals || []).filter(s => !s.isContoFinale);
    const countSal = salOrdinari.length;
    const totalSal = salOrdinari.reduce((acc, s) => acc + s.importoCertificato, 0);

    let salContentHTML = "";
    if (countSal > 0) {
        const rows = salOrdinari.map(s => {
            const includedOds = aq.ods.filter(o => s.odsInclusi.includes(o.id));
            const manoSal = includedOds.reduce((acc, o) => acc + (o.importoManodopera || 0), 0);
            const sicSal = includedOds.reduce((acc, o) => acc + (o.importoSicurezza || 0), 0);
            const trattenute = (s.ritenutaGaranzia || 0) + (s.recuperoAnticipazione || 0);

            return `
            <tr>
                <td class="text-center">${s.numero}</td>
                <td class="text-center">${formatDate(s.dataRiferimento)}</td>
                <td class="text-right font-bold">${formatCurrency(s.importoNetto)}</td>
                <td class="text-right" style="font-size: 8pt;">${formatCurrency(manoSal)}</td>
                <td class="text-right" style="font-size: 8pt;">${formatCurrency(sicSal)}</td>
                <td class="text-right text-red-600">-${formatCurrency(trattenute)}</td>
                <td class="text-right font-bold">${formatCurrency(s.importoCertificato)}</td>
            </tr>`;
        }).join('');

        salContentHTML = `
        <p style="margin-bottom: 10px;">Durante la fase di esecuzione sono stati emessi n. <strong>${countSal}</strong> Certificati di Pagamento per un totale pari a <strong>${formatCurrency(totalSal)}</strong>.</p>
        <table>
            <thead>
                <tr>
                    <th width="5%">N.</th>
                    <th width="12%">Data</th>
                    <th width="18%">Lavori Netti</th>
                    <th width="15%">Di cui Mano.</th>
                    <th width="15%">Di cui Sic.</th>
                    <th width="15%">Trattenute</th>
                    <th width="20%">Certificato</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>`;
    } else {
        salContentHTML = "<p><i>Nessun Certificato di Pagamento ordinario emesso.</i></p>";
    }

    return `
    ${anticipazioneHTML}
    <div class="chapter-title" style="text-align: left;">RIEPILOGO STATI AVANZAMENTO LAVORI</div>
    ${salContentHTML}
    `;
};

// Generatore NUOVO: Somma Crediti Conto Finale
const generateFinalCreditsHTML = (aq: AccordoQuadro, qeFinal: any) => {
    // Recupera l'ultimo SAL (Stato Finale)
    const sortedSals = [...(aq.sals || [])].sort((a,b) => a.numero - b.numero);
    const lastSal = sortedSals.length > 0 ? sortedSals[sortedSals.length - 1] : null;
    
    // Importo Netto Certificato dell'ultimo SAL
    const salAmount = lastSal ? lastSal.importoCertificato : 0;
    const salDate = lastSal ? formatDate(lastSal.dataRiferimento) : "-";
    // Se è Conto Finale lo chiamiamo così, altrimenti genericamente Ultimo SAL
    const salLabel = (lastSal?.isContoFinale) ? "Stato Finale Lavori" : `Ultimo SAL (n. ${lastSal?.numero})`;

    // Oneri da QE Final
    const duvriAmount = qeFinal.importoDuvri || 0;
    const discaricaAmount = qeFinal.speseDiscarica || 0;

    // Totale Crediti
    const totalCredit = salAmount + duvriAmount + discaricaAmount;

    let rows = `
        <tr>
            <td>${salLabel} del ${salDate} (Netto Certificato)</td>
            <td class="text-right">${formatCurrency(salAmount)}</td>
        </tr>
    `;

    if (duvriAmount > 0.001) {
        rows += `
        <tr>
            <td>Oneri DUVRI (a consuntivo)</td>
            <td class="text-right">${formatCurrency(duvriAmount)}</td>
        </tr>`;
    }

    if (discaricaAmount > 0.001) {
        rows += `
        <tr>
            <td>Oneri Discarica (a consuntivo)</td>
            <td class="text-right">${formatCurrency(discaricaAmount)}</td>
        </tr>`;
    }

    rows += `
        <tr style="font-weight: bold; background-color: #eee;">
            <td class="text-right">TOTALE A CREDITO</td>
            <td class="text-right">${formatCurrency(totalCredit)}</td>
        </tr>
    `;

    return `
    <div class="chapter-title" style="text-align: left; margin-top: 30px;">SOMMA CREDITI CONTO FINALE</div>
    <table>
        <thead>
            <tr>
                <th>Descrizione</th>
                <th width="150px">Importo</th>
            </tr>
        </thead>
        <tbody>
            ${rows}
        </tbody>
    </table>
    
    <p style="margin-top: 20px; text-align: justify;">
        Per quanto sopra, visto i Certificati di pagamento in acconto già emessi, considerato il Conto Finale dei Lavori che l’Impresa ha firmato senza riserve, restano a Credito dell’Impresa <strong>${formatCurrency(totalCredit)}</strong>.
    </p>
    <p style="margin-top: 10px; text-align: justify;">
        Dell’importo sopra richiamato si propone il pagamento alla Ditta a tacitazione di ogni suo diritto ed avere per i lavori di cui all’oggetto, a condizione che non risultino occupazioni permanenti o temporanee di suoli né che si siano verificati danneggiamenti a stabili privati.
    </p>
    `;
};

// --- NUOVA LOGICA CRONOLOGIA EVENTI (Con Ipotesi 1 e 2) ---
const generateTimelineHTML = (aq: AccordoQuadro) => {
    // 1. Dati Base
    const consegna = aq.eventi?.find(e => e.tipo === TipoVerbale.CONSEGNA && e.statoDocumento === StatoDocumento.EMESSO);
    const ultimazione = aq.eventi?.find(e => e.tipo === TipoVerbale.ULTIMATO && e.statoDocumento === StatoDocumento.EMESSO);
    
    if (!consegna) return "<p><i>Verbale di Consegna non presente.</i></p>";

    const dataConsegna = new Date(consegna.data);
    const durataMesi = aq.durataMesi || 0;
    const durataGiorni = (durataMesi * 30) || aq.durataGiorni || 0;
    
    // Calcolo Scadenza Iniziale
    const scadenzaIniziale = addDays(dataConsegna, durataGiorni);

    // Check Riserva di Legge (Data contratto vs Data Consegna)
    let testoConsegna = `Il verbale di inizio lavori è stato emesso in data <strong>${formatDate(consegna.data)}</strong>.`;
    if (aq.datiAmministrativi?.dataContratto && new Date(aq.datiAmministrativi.dataContratto) > dataConsegna) {
        testoConsegna = `Il verbale di inizio lavori è stato emesso in via d'urgenza sotto riserva di legge (art. 17 c.8 D.Lgs 36/2023) in data <strong>${formatDate(consegna.data)}</strong>.`;
    }

    const testoIniziale = `
    <p>${testoConsegna} Pertanto, la data prevista di fine accordo quadro, inizialmente era: <strong>${formatDate(scadenzaIniziale.toISOString())}</strong>.</p>
    `;

    // 2. Analisi Estensioni (Proroghe, Varianti, Sospensioni)
    interface ExtensionEvent {
        id: string;
        date: string;
        type: string;
        desc: string;
        addedDays: number;
        newDeadline: Date;
    }

    const extensions: ExtensionEvent[] = [];
    let runningDeadline = new Date(scadenzaIniziale);

    // A. PROROGHE
    aq.eventi?.filter(e => e.tipo === TipoVerbale.PROROGA && e.statoDocumento === StatoDocumento.EMESSO).forEach(e => {
        const days = e.giorniProroga || 0;
        if (days > 0) {
            runningDeadline = addDays(runningDeadline, days);
            extensions.push({
                id: e.id, date: e.data, type: 'Proroga', 
                desc: `Verbale di Proroga n. ${e.numero || '-'}`,
                addedDays: days, newDeadline: new Date(runningDeadline)
            });
        }
    });

    // B. VARIANTI (Con impatto tempi)
    aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA).forEach(v => {
        const days = v.impattoTempi || 0;
        if (days > 0) {
            runningDeadline = addDays(runningDeadline, days);
            extensions.push({
                id: v.id, date: v.dataApprovazione, type: 'Variante', 
                desc: `Perizia di Variante n. ${v.numero || '-'}`,
                addedDays: days, newDeadline: new Date(runningDeadline)
            });
        }
    });

    // C. SOSPENSIONI (Calcolate su Ripresa)
    const sospensioni = aq.eventi?.filter(e => e.tipo === TipoVerbale.SOSPENSIONE && e.statoDocumento === StatoDocumento.EMESSO) || [];
    const riprese = aq.eventi?.filter(e => e.tipo === TipoVerbale.RIPRESA && e.statoDocumento === StatoDocumento.EMESSO) || [];

    // Accoppia sospensioni e riprese (logica semplificata cronologica)
    const sortedSusp = sospensioni.sort((a,b) => new Date(a.data).getTime() - new Date(b.data).getTime());
    const sortedRes = riprese.sort((a,b) => new Date(a.data).getTime() - new Date(b.data).getTime());

    sortedSusp.forEach((susp, idx) => {
        // Trova la prima ripresa successiva a questa sospensione
        const res = sortedRes.find(r => new Date(r.data) > new Date(susp.data));
        if (res) {
            const diffTime = Math.abs(new Date(res.data).getTime() - new Date(susp.data).getTime());
            const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            runningDeadline = addDays(runningDeadline, days);
            extensions.push({
                id: res.id, date: res.data, type: 'Sospensione', 
                desc: `Sospensione dal ${formatDate(susp.data)} al ${formatDate(res.data)}`,
                addedDays: days, newDeadline: new Date(runningDeadline)
            });
        }
    });

    // Ordina per data evento
    extensions.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // 3. Generazione Contenuto (Ipotesi 1 vs Ipotesi 2)
    let bodyHTML = "";
    let esitoHTML = "";
    
    // Nomi soggetti
    const dlName = aq.ufficioDL.direttoreLavori || "N.D.";
    const rupName = aq.stazioneAppaltante.rup || "N.D.";

    // Data Fine Lavori Effettiva
    const dataFineEffettiva = ultimazione ? formatDate(ultimazione.data) : "N.D.";
    
    // Verifica Ritardo
    let ritardoMsg = "si dichiara che l'Accordo Quadro è stato ultimato in tempo utile.";
    if (ultimazione && new Date(ultimazione.data) > runningDeadline) {
        const ritardoDays = Math.ceil((new Date(ultimazione.data).getTime() - runningDeadline.getTime()) / (1000 * 60 * 60 * 24));
        ritardoMsg = `si dichiara che l'Accordo Quadro è stato ultimato con un ritardo di <strong>${ritardoDays} giorni</strong> rispetto alla scadenza contrattuale.`;
    }

    if (extensions.length > 0) {
        // IPOTESI 01
        const rows = extensions.map(e => `
            <tr>
                <td class="text-center">${formatDate(e.date)}</td>
                <td>${e.desc}</td>
                <td class="text-center">+${e.addedDays} gg</td>
                <td class="text-center font-bold">${formatDate(e.newDeadline.toISOString())}</td>
            </tr>
        `).join('');

        bodyHTML = `
        <p style="margin-top:10px;">Successivamente, in fase di esecuzione, il Direttore dei Lavori <strong>${dlName}</strong>, sentito il RUP <strong>${rupName}</strong>, ha emesso i seguenti documenti che hanno incrementato la durata dell'accordo quadro:</p>
        
        <table>
            <thead>
                <tr>
                    <th width="15%">Data Atto</th>
                    <th width="45%">Descrizione Atto</th>
                    <th width="15%">Proroga</th>
                    <th width="25%">Nuova Scadenza</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        
        <p>In funzione degli atti sopra citati, l'ultimazione lavori contrattuale è stata modificata in data <strong>${formatDate(runningDeadline.toISOString())}</strong>.</p>
        `;
    } else {
        // IPOTESI 02
        bodyHTML = `
        <p style="margin-top:10px;">Si evidenzia che in fase di esecuzione non vi sono stati atti da parte dell'ufficio direzione lavori che hanno incrementato il tempo contrattuale inizialmente previsto.</p>
        `;
    }

    esitoHTML = `
    <div style="margin-top: 20px; padding: 10px; border: 1px solid #000; background: #f9f9f9;">
        <strong>ESITO VERIFICA TEMPI:</strong><br/>
        Visto quanto sopra, considerato che il verbale di fine lavori è stato emesso in data <strong>${dataFineEffettiva}</strong>, ${ritardoMsg}
    </div>
    `;

    return `
    <div class="chapter-title" style="text-align: left;">CRONOLOGIA EVENTI</div>
    ${testoIniziale}
    ${bodyHTML}
    ${esitoHTML}
    `;
};

// --- NUOVI CAPITOLI INTEGRATI ---

const generateSafetyHTML = (cre: any) => {
    const title = `<div class="chapter-title" style="text-align: left;">EVENTI SIGNIFICATIVI E INFORTUNI</div>`;
    const subTitle = `<p style="margin-bottom:5px; font-weight:bold;">Andamento dei lavori e sicurezza</p>`;
    
    let content = "";
    if (cre?.infortuni) {
        // Esito Positivo (Ci sono infortuni)
        const desc = cre.descrizioneInfortuni ? cre.descrizioneInfortuni.replace(/\n/g, "<br/>") : "Si rimanda alla documentazione specifica allegata.";
        content = `<p>Si riporta che in data odierna si attesta che durante l'esecuzione si sono verificati i seguenti eventi infortunistici:<br/>${desc}</p>
                   <p>L'evento è stato regolarmente denunciato agli enti competenti (INAIL) e non ha pregiudicato la regolare prosecuzione delle opere previa verifica delle condizioni di sicurezza.</p>`; 
    } else {
        // Esito Negativo
        content = `<p>Si dà atto che, durante l’intero arco temporale di esecuzione dell’appalto, non si sono verificati infortuni a danno delle maestranze dell’Impresa affidataria né dei subappaltatori autorizzati, come risultante dai verbali di sopralluogo e dal registro del coordinatore per la sicurezza in fase di esecuzione.</p>`;
    }
    return `${title}${subTitle}${content}`;
};

const generateReservesHTML = (cre: any) => {
    const title = `<div class="chapter-title" style="text-align: left;">RISERVE SUL REGISTRO DI CONTABILITÀ</div>`;
    
    let content = "";
    if (cre?.riserveImpresa) {
        const desc = cre.descrizioneRiserve ? cre.descrizioneRiserve.replace(/\n/g, "<br/>") : "";
        content = `<p>L’Appaltatore ha confermato le riserve già iscritte nel Registro di Contabilità. Tali riserve sono state oggetto di apposita Relazione Riservata del Direttore dei Lavori.<br/>${desc}</p>`;
    } else {
        content = `<p>L’Appaltatore ha sottoscritto gli atti contabili (Libretto delle misure e Registro di contabilità) e il Conto Finale senza apporre riserve o eccezioni di sorta, accettando le risultanze economiche determinate dalla Direzione Lavori.</p>`;
    }
    return `${title}${content}`;
};

const generateInsuranceHTML = (cre: any) => {
    const title = `<div class="chapter-title" style="text-align: left;">POSIZIONI PREVIDENZIALI E ASSICURATIVE (DURC)</div>`;
    const subTitle = `<p style="margin-bottom:5px; font-weight:bold;">Regolarità contributiva, previdenziale ed assicurativa</p>`;
    
    const inps = cre?.posInps || "N.D.";
    const inail = cre?.posInail || "N.D.";
    const cassa = cre?.cassaEdile || "N.D.";

    const list = `
    <ul>
        <li><strong>INPS:</strong> ${inps}</li>
        <li><strong>INAIL:</strong> ${inail}</li>
        <li><strong>Cassa Edile:</strong> ${cassa}</li>
    </ul>
    `;
    return `${title}${subTitle}${list}`;
};

const generateExecutorsHTML = (cre: any) => {
    const title = `<div class="chapter-title" style="text-align: left;">ALTRI SOGGETTI ESECUTORI</div>`;
    
    // Subappalto
    let subappaltoHTML = "";
    if (cre?.subappalti) {
        const list = cre.descrizioneSubappalti ? cre.descrizioneSubappalti.replace(/\n/g, '<br/>') : "";
        subappaltoHTML = `<p>L’Impresa durante la fase di esecuzione del presente accordo quadro, ha presentato istanza di subappalto, regolarmente approvata dall’ente in favore di:<br/>${list}</p>`;
    } else {
        subappaltoHTML = `<p>L’Impresa durante la fase di esecuzione del presente accordo quadro, non ha presentato istanza di subappalto.</p>`;
    }

    // Subaffidamento
    let subaffidamentoHTML = "";
    if (cre?.subaffidamenti) {
        const list = cre.descrizioneSubaffidamenti ? cre.descrizioneSubaffidamenti.replace(/\n/g, '<br/>') : "";
        subaffidamentoHTML = `<p>L’Impresa durante la fase di esecuzione del presente accordo quadro, ha presentato comunicazione di subaffidamento in favore di:<br/>${list}</p>`;
    } else {
        subaffidamentoHTML = `<p>L’Impresa durante la fase di esecuzione del presente accordo quadro, non ha presentato comunicazione di subaffidamento.</p>`;
    }

    return `${title}
    <p style="font-weight:bold; margin-bottom:5px;">Subappalto</p>
    ${subappaltoHTML}
    <p style="font-weight:bold; margin-top:10px; margin-bottom:5px;">Subaffidamento</p>
    ${subaffidamentoHTML}`;
};

const generateCongruityHTML = (cre: any) => {
    const title = `<div class="chapter-title" style="text-align: left;">REGOLARITÀ CONTRIBUTIVA</div>`;
    
    let content = "";
    if (cre?.congruitaManodopera) {
        const data = cre.dataCongruita ? formatDate(cre.dataCongruita) : "[Data]";
        const ente = cre.enteCongruita || "[Provincia]";
        content = `<p>Si dà atto che l'Impresa ha prodotto in data ${data} l’Attestazione di Congruità della manodopera, emessa dalla Cassa Edile/Edilcassa di ${ente} ai sensi del D.M. n. 143 del 25/06/2021, risultando congrua nell'incidenza della manodopera impiegata per l’esecuzione delle opere del presente Accordo Quadro.</p>`;
    } else {
        content = `<p>Non è stata prodotta l'Attestazione di Congruità della manodopera ai sensi del D.M. n. 143 del 25/06/2021.</p>`;
    }
    return `${title}${content}`;
};

const generateTechnicalDocsHTML = (cre: any) => {
    const title = `<div class="chapter-title" style="text-align: left;">DOCUMENTAZIONE TECNICA</div>`;
    let content = "<ul>";
    let hasContent = false;

    if (cre?.asbuilt && cre.listaAsbuilt) {
        content += `<li><strong>Elaborati As-Built:</strong><br/>${cre.listaAsbuilt.replace(/\n/g, "<br/>")}</li>`;
        hasContent = true;
    }
    if (cre?.dico && cre.listaDico) {
        content += `<li><strong>Dichiarazioni di Conformità (Di.Co.):</strong><br/>${cre.listaDico.replace(/\n/g, "<br/>")}</li>`;
        hasContent = true;
    }
    if (cre?.posaOpera && cre.listaPosaOpera) {
        content += `<li><strong>Certificazioni Posa / Manuali:</strong><br/>${cre.listaPosaOpera.replace(/\n/g, "<br/>")}</li>`;
        hasContent = true;
    }
    content += "</ul>";

    // Se non ci sono dati, non mostriamo nulla o un messaggio placeholder
    if (!hasContent) return "";
    
    return `${title}${content}`;
};

// NUOVI CAPITOLI RICHIESTI: DUVRI e DISCARICA
const generateDuvriHTML = (qeFinal: any, dlName: string) => {
    const amount = qeFinal.importoDuvri || 0;
    const title = `<div class="chapter-title" style="text-align: left;">ONERI DUVRI</div>`;
    let content = "";
    if (amount <= 0.001) { // Tolleranza floating point
        content = `<p>Si dà atto che l'Impresa affidataria non ha presentato documentazione fiscale relativa agli oneri della sicurezza interferenziale, determinati in conformità all'art. 26, comma 3 del D.Lgs. 81/2008 e quantificati nel DUVRI. Pertanto, l'importo relativo a tali oneri risulterà pari a 0,00 € nelle somme a disposizione del Quadro Economico del presente Conto Finale.</p>`;
    } else {
        content = `<p>Si certifica che l'Impresa ha presentato le fatture relative alle prestazioni eseguite, le quali sono state puntualmente verificate dalla Direzione Lavori <strong>${dlName}</strong> sotto il profilo della rispondenza alle quantità misurate e ai prezzi di fattura. L'importo totale risulta pari a <strong>${formatCurrency(amount)}</strong>. Pertanto, l'importo relativo a tali oneri risulterà pari a <strong>${formatCurrency(amount)}</strong> nelle somme a disposizione del Quadro Economico del presente Conto Finale.</p>`;
    }
    return `${title}${content}`;
};

const generateDiscaricaHTML = (qeFinal: any) => {
    const amount = qeFinal.speseDiscarica || 0;
    const title = `<div class="chapter-title" style="text-align: left;">ONERI DISCARICA</div>`;
    let content = "";
    if (amount <= 0.001) {
        content = `<p>Si dà atto che l'Operatore Economico durante l'esecuzione del presente Accordo Quadro, non ha prodotto rifiuti o materiali di risulta derivanti da scavi o demolizioni. Pertanto, non si è reso necessario l'apprestamento di oneri per lo smaltimento presso impianti autorizzati, né la produzione dei relativi formulari.</p>`;
    } else {
        content = `<p>In relazione agli oneri per lo smaltimento dei rifiuti prodotti in cantiere, la Direzione Lavori ha preso visione dei FIR. Constatata la corrispondenza tra i volumi autorizzati e i quantitativi effettivamente conferiti in impianti autorizzati, si procede al ribaltamento degli oneri documentati per un importo complessivo di <strong>${formatCurrency(amount)}</strong>. Tale importo è comprensivo di IVA al 22% e del 10% quale utile d'impresa.</p>`;
    }
    return `${title}${content}`;
};

// Generatore PARTE 01: Dati Generali (Include Narrative + QE Iniziale + Varianti + Cronistoria + OdS + SAL)
const generateGeneralDataHTML = (aq: AccordoQuadro, qeFinal: any) => {
    const am = aq.datiAmministrativi || {} as any;
    const op = aq.operatore || {} as any;
    const qe = aq.quadroEconomico || {} as any;
    const sa = aq.stazioneAppaltante || {} as any;
    const dl = aq.ufficioDL || {} as any;

    // TITOLO E GRIGLIA INIZIALE (NUOVA RICHIESTA)
    const header = `
    <h1 style="text-align: center; margin-bottom: 8px; font-size: 14pt;">CERTIFICATO DI REGOLARE ESECUZIONE<br/>E RELAZIONE SUL CONTO FINALE</h1>
    <p style="text-align: center; font-style: italic; font-size: 11pt; margin-bottom: 24px;">ai sensi dell'art. 115 e dell'allegato II.14 del D.Lgs. 36/2023</p>

    <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
        <tr>
            <td style="width: 20%; font-weight: bold; background-color: #f2f2f2; border: 1px solid #000; padding: 8px;">OGGETTO</td>
            <td style="border: 1px solid #000; padding: 8px;">${aq.oggetto}</td>
        </tr>
        <tr>
            <td style="font-weight: bold; background-color: #f2f2f2; border: 1px solid #000; padding: 8px;">CUP</td>
            <td style="border: 1px solid #000; padding: 8px;">${aq.cup || 'N.D.'}</td>
        </tr>
        <tr>
            <td style="font-weight: bold; background-color: #f2f2f2; border: 1px solid #000; padding: 8px;">CONTRATTO</td>
            <td style="border: 1px solid #000; padding: 8px;">Rep. n. ${am.numeroContratto || 'N.D.'} del ${formatDate(am.dataContratto)}</td>
        </tr>
    </table>
    `;

    // 1. Dati Generali e QE Iniziale
    const narrative = `
    <div class="doc-body" style="margin-bottom: 20px;">
        <p>Con Determina di indizione n. <strong>${am.determinaIndizione || 'N.D.'}</strong> del <strong>${formatDate(am.dataDeterminaIndizione)}</strong> veniva indetta la gara relativa all’ “<strong>${aq.oggetto}</strong>” e, successivamente, con Determina di aggiudicazione n. <strong>${am.determinaAggiudicazione || 'N.D.'}</strong> del <strong>${formatDate(am.dataDeterminaAggiudicazione)}</strong> e successivo Contratto <strong>${am.numeroContratto || 'N.D.'}</strong> del <strong>${formatDate(am.dataContratto)}</strong>, veniva affidato detto Accordo Quadro all’Operatore Economico <strong>${op.ragioneSociale || 'N.D.'}</strong> con sede in <strong>${op.sedeLegale || 'N.D.'}</strong> con P.IVA <strong>${op.piva || 'N.D.'}</strong>, pec: <strong>${op.pec || 'N.D.'}</strong> di cui al presente Quadro Economico post-gara:</p>
    </div>
    `;

    const qeTable = compactQE(generateQETable(qe, ""));

    const figures = `
    <div class="doc-body" style="margin-top: 20px;">
        <ul>
            <li>La figura del RUP è stata svolta da <strong>${sa.rup || 'N.D.'}</strong>;</li>
            <li>La figura del DL è stata svolta da <strong>${dl.direttoreLavori || 'N.D.'}</strong>;</li>
        </ul>
    </div>
    `;
    
    // 2. Generazione Sezioni Varianti
    let variantiHTML = "";
    const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA).sort((a,b) => a.numero - b.numero) || [];

    if (approvedVariants.length > 0) {
        const baseAmount = qe.importoContrattuale || 1; 

        variantiHTML = approvedVariants.map(v => {
            const deltaNetto = (v.deltaLavori || 0) + (v.deltaSicurezza || 0);
            const percent = (deltaNetto / baseAmount) * 100;
            const normReference = Math.abs(percent) <= 20 ? "Art. 120 c.9 (Quinto d'Obbligo)" : "Art. 120 c.2 (Variante in corso d'opera)";
            const descTecnica = v.descrizioneTecnica ? v.descrizioneTecnica.replace(/\n/g, " ") : "Modifiche tecniche in corso d'opera.";
            const causaleReadable = causaleMap[v.causale] || "esigenze tecniche sopravvenute";
            
            let approvazioneSentence = "";
            if (v.estremiAttoApprovazione && v.estremiAttoApprovazione.length > 3 && !v.estremiAttoApprovazione.toLowerCase().includes("perfezionamento")) {
                approvazioneSentence = ` La stessa è stata regolarmente autorizzata con atto <strong>${v.estremiAttoApprovazione}</strong>.`;
            }

            let tempiText = "";
            if (v.impattoTempi > 0) {
                tempiText = `comportando un incremento dei tempi contrattuali pari a <strong>${v.impattoTempi} giorni</strong>${v.scenario === 'PLAFOND_PONTE' ? ' (Proroga Tecnica)' : ''}`;
            } else {
                tempiText = "senza comportare variazioni ai tempi contrattuali";
            }

            const qePost = v.quadroEconomicoPost || {
                importoLavoriSoggettiRibasso: 0,
                importoManodopera: 0,
                importoSicurezza: 0,
                importoContrattuale: 0,
                importoDuvri: 0,
                speseDiscarica: 0,
                imprevisti: 0,
                incentiviFunzioniTecniche: 0,
                calcoloIva: 0,
                contributoAnac: 0,
                sommeDisposizioneTotale: 0,
                totaleComplessivo: 0
            };

            const variantQE = compactQE(generateQETable(qePost, ""));

            return `
            <div style="page-break-before: always;"></div>
            <h1 style="text-align: left; margin-bottom: 20px; font-size: 14pt;">VARIANTE ${v.numero.toString().padStart(2, '0')}</h1>
            
            <div class="doc-body" style="margin-bottom: 20px;">
                <p style="text-align: justify; margin-bottom: 10px;">
                    In corso d'opera si è reso necessario apportare modifiche alle lavorazioni contrattuali per ${causaleReadable}.
                    Nello specifico, con Perizia di Variante n. ${v.numero} redatta in data ${formatDate(v.dataApprovazione)}, si è provveduto a: ${descTecnica}.${approvazioneSentence}
                </p>
                <p style="text-align: justify; margin-bottom: 10px;">
                    La variante è stata approvata ${tempiText} e con una variazione economica del <strong>${percent.toFixed(2)}%</strong> rispetto all'importo originario, rientrando nella fattispecie normativa: <strong>${normReference}</strong>.
                </p>
                <p style="margin-bottom: 5px;">Di seguito si riporta il Quadro Economico aggiornato (Post-Variante n. ${v.numero}):</p>
            </div>
            ${variantQE}
            `;
        }).join('');
    }

    // 3. Generazione Cronistoria (AGGIORNATA)
    const cronistoriaHTML = generateTimelineHTML(aq);

    // 4. Nuovi Capitoli Integrati
    const safetyHTML = generateSafetyHTML(aq.cre);
    const reservesHTML = generateReservesHTML(aq.cre);
    const insuranceHTML = generateInsuranceHTML(aq.cre);
    const executorsHTML = generateExecutorsHTML(aq.cre);
    const congruityHTML = generateCongruityHTML(aq.cre);
    const techDocsHTML = generateTechnicalDocsHTML(aq.cre); 

    // NUOVI CAPITOLI (DUVRI & DISCARICA)
    const dlName = dl.direttoreLavori || "N.D.";
    const duvriHTML = generateDuvriHTML(qeFinal, dlName);
    const discaricaHTML = generateDiscaricaHTML(qeFinal);

    // 5. Generazione Elenco OdS (Inclusa)
    const elencoOdsHTML = generateOdsTableHTML(aq.ods);

    // 6. Testo Certificazione
    const opName = aq.operatore.ragioneSociale || "N.D.";
    const opSede = aq.operatore.sedeLegale || "N.D.";
    const opPiva = aq.operatore.piva || "N.D.";

    const certificationHTML = `
    <p style="margin-top: 20px; text-align: justify;">Per quanto sopra richiamato, considerato che nel corso dell'esecuzione dei lavori non sono stati eseguiti lavori in economia, Il sottoscritto Direttore dei Lavori, <strong>${dlName}</strong>,</p>
    
    <div style="text-align: center; font-weight: bold; margin: 15px 0;">CERTIFICA</div>
    
    <p style="text-align: justify;">che i lavori sopra descritti, eseguiti dall’Impresa <strong>${opName}</strong> con sede in <strong>${opSede}</strong> p.iva <strong>${opPiva}</strong></p>
    
    <div style="text-align: center; font-weight: bold; margin: 15px 0;">SONO REGOLARMENTE ESEGUITI</div>
    
    <p style="text-align: justify;">pertanto, si procede a definire il credito da corrispondere all'impresa.</p>
    `;

    return `
    ${header}
    <div class="chapter-title" style="text-align: left;">DATI GENERALI</div>
    ${narrative}
    ${qeTable}
    ${figures}
    ${variantiHTML}
    
    <div style="page-break-before: always;"></div>
    ${cronistoriaHTML}
    
    <div style="page-break-before: always;"></div>
    ${safetyHTML}
    ${reservesHTML}
    ${insuranceHTML}
    ${executorsHTML}
    ${congruityHTML}

    <div style="page-break-before: always;"></div>
    <div class="chapter-title" style="text-align: left;">ELENCO ORDINI DI SERVIZIO</div>
    ${elencoOdsHTML}

    ${duvriHTML}
    ${discaricaHTML}

    ${techDocsHTML}
    ${certificationHTML}
    `;
};

// Calcolatore QE Finale (Live)
export const calculateQEFinal = (aq: AccordoQuadro) => {
    // Replica logica LiveEconomicFramework
    const certifiedOdsIds = aq.sals.flatMap(s => s.odsInclusi);
    const pendingOds = aq.ods.filter(o => o.stato === 'Emesso' && !o.salRiferimento && o.importoNetto > 0);
    const allActiveOds = aq.ods.filter(o => certifiedOdsIds.includes(o.id) || pendingOds.includes(o));

    const totalNettoSpent = allActiveOds.reduce((acc, o) => acc + o.importoNetto, 0);
    const spentSicurezza = allActiveOds.reduce((acc, o) => acc + (o.importoSicurezza || 0), 0);
    const spentManodopera = allActiveOds.reduce((acc, o) => acc + (o.importoManodopera || 0), 0);
    const spentLavori = totalNettoSpent - spentSicurezza; // Include manodopera

    const qe = aq.quadroEconomico || {} as any; // Safe fallback
    const importoContrattuale = qe.importoContrattuale || 0;
    const workProgressPercent = importoContrattuale > 0 ? totalNettoSpent / importoContrattuale : 0;

    // Se ci sono override manuali nel CRE, usali, altrimenti calcola
    const duvriSpent = (aq.cre?.finalDuvri !== undefined) ? aq.cre.finalDuvri : (qe.importoDuvri || 0) * workProgressPercent;
    const discaricaSpent = (aq.cre?.finalOneriDiscarica !== undefined) ? aq.cre.finalOneriDiscarica : aq.sals.reduce((acc, s) => {
        if (Array.isArray(s.oneriAccessori)) return acc + s.oneriAccessori.reduce((sub, oa) => sub + oa.importo, 0);
        return acc + (s.oneriAccessori as unknown as number || 0);
    }, 0);
    const imprevistiSpent = (aq.cre?.finalAltreSpese !== undefined) ? aq.cre.finalAltreSpese : 0;
    
    const incentiviSpent = totalNettoSpent * 0.02;
    const ivaSpent = totalNettoSpent * ((qe.aliquotaIva || 22) / 100);
    const anacSpent = qe.contributoAnac || 0;

    const totalB_Spent = duvriSpent + discaricaSpent + imprevistiSpent + incentiviSpent + ivaSpent + anacSpent;
    const totalSpent = totalNettoSpent + totalB_Spent;

    return {
        importoLavoriSoggettiRibasso: spentLavori, // Semplificazione: Netto - Sicurezza
        importoManodopera: spentManodopera,
        importoSicurezza: spentSicurezza,
        importoContrattuale: totalNettoSpent, // Totale A Consuntivo
        
        importoDuvri: duvriSpent,
        speseDiscarica: discaricaSpent,
        imprevisti: imprevistiSpent,
        incentiviFunzioniTecniche: incentiviSpent,
        calcoloIva: ivaSpent,
        aliquotaIva: qe.aliquotaIva,
        contributoAnac: anacSpent,
        sommeDisposizioneTotale: totalB_Spent,
        
        totaleComplessivo: totalSpent
    };
};

export const creAI = {
  // 5. CRE: GENERAZIONE DETERMINISTICA (SENZA AI)
  generateCRE_Documents: async (aq: AccordoQuadro, inputQualitativi: any): Promise<{
      qe_finale: string;
      all_ods: string;
      all_sal: string;
      all_gen: string;
      all_time: string;
  }> => {
      
      // Calcolo dati
      const qeStart = aq.quadroEconomico || {}; // QE Contrattuale (usato come Iniziale)
      const qeFinal = calculateQEFinal(aq); // QE Consuntivo Live

      // Generazione Documenti (Wrapper Note Semplici) - Aggiungo aq per firme
      
      // PARTE 02: QE FINALE (Ora integrata)
      const qeFinalContent = `
        <h1 style="text-align: left; margin-top: 24px; margin-bottom: 12px; font-size: 12pt; text-transform: uppercase;">QUADRO ECONOMICO FINALE</h1>
        <p style="margin-bottom: 20px;">Per quanto sopra esposto, vista la contabilità e l'andamento della fase di esecuzione, si definisce il Quadro Economico del presente Conto Finale come di seguito riportato:</p>
      ` + generateQEFinalTable(qeStart, qeFinal);
      
      // UNIONE PARTE 01 (DATI GENERALI) E PARTE 03 (RIEPILOGO CONTABILE)
      // Ora passiamo qeFinal per gestire i nuovi capitoli DUVRI e DISCARICA
      const generalDataContent = generateGeneralDataHTML(aq, qeFinal);
      const salContent = generateSalTableHTML(aq);
      
      // NUOVO CAPITOLO: SOMMA CREDITI CONTO FINALE
      // Recupera l'ultimo SAL (Stato Finale)
      const sortedSals = [...(aq.sals || [])].sort((a,b) => a.numero - b.numero);
      const lastSal = sortedSals.length > 0 ? sortedSals[sortedSals.length - 1] : null;
      
      // Importo Netto Certificato dell'ultimo SAL
      const salAmount = lastSal ? lastSal.importoCertificato : 0;
      const salDate = lastSal ? formatDate(lastSal.dataRiferimento) : "-";
      // Etichetta specifica per Stato Finale
      const salLabel = (lastSal?.isContoFinale) ? "Stato Finale Lavori" : `Ultimo SAL (n. ${lastSal?.numero})`;

      // Oneri da QE Final
      const duvriAmount = qeFinal.importoDuvri || 0;
      const discaricaAmount = qeFinal.speseDiscarica || 0;

      // Totale Crediti
      const totalCredit = salAmount + duvriAmount + discaricaAmount;

      let creditRows = `
          <tr>
              <td>${salLabel} del ${salDate} (Netto Certificato)</td>
              <td class="text-right">${formatCurrency(salAmount)}</td>
          </tr>
      `;

      if (duvriAmount > 0.001) {
          creditRows += `
          <tr>
              <td>Oneri DUVRI (a consuntivo)</td>
              <td class="text-right">${formatCurrency(duvriAmount)}</td>
          </tr>`;
      }

      if (discaricaAmount > 0.001) {
          creditRows += `
          <tr>
              <td>Oneri Discarica (a consuntivo)</td>
              <td class="text-right">${formatCurrency(discaricaAmount)}</td>
          </tr>`;
      }

      creditRows += `
          <tr style="font-weight: bold; background-color: #eee;">
              <td class="text-right">TOTALE A CREDITO</td>
              <td class="text-right">${formatCurrency(totalCredit)}</td>
          </tr>
      `;

      const finalCreditsHTML = `
      <div class="chapter-title" style="text-align: left; margin-top: 30px;">SOMMA CREDITI CONTO FINALE</div>
      <table>
          <thead>
              <tr>
                  <th>Descrizione</th>
                  <th width="150px">Importo</th>
              </tr>
          </thead>
          <tbody>
              ${creditRows}
          </tbody>
      </table>
      
      <p style="margin-top: 20px; text-align: justify;">
          Per quanto sopra, visto i Certificati di pagamento in acconto già emessi, considerato il Conto Finale dei Lavori che l’Impresa ha firmato senza riserve, restano a Credito dell’Impresa <strong>${formatCurrency(totalCredit)}</strong>.
      </p>
      <p style="margin-top: 10px; text-align: justify;">
          Dell’importo sopra richiamato si propone il pagamento alla Ditta a tacitazione di ogni suo diritto ed avere per i lavori di cui all’oggetto, a condizione che non risultino occupazioni permanenti o temporanee di suoli né che si siano verificati danneggiamenti a stabili privati.
      </p>
      `;
      
      // Concatenazione con interruzione di pagina
      // Ordine: 
      // 1. Dati Generali (con certificazione finale "si procede a definire il credito")
      // 2. Riepilogo SAL
      // 3. Somma Crediti Conto Finale
      // 4. QE Finale (integrato)
      const combinedContent = `
        ${generalDataContent}
        <div style="page-break-before: always;"></div>
        ${salContent}
        ${finalCreditsHTML}
        <div style="page-break-before: always;"></div>
        ${qeFinalContent}
      `;
      
      // Assegnazione al documento principale (docAllGen)
      const docAllGen = wrapNote("", combinedContent, aq);
      
      // Documenti ormai integrati, restituiamo stringa vuota
      const docQeFinale = ""; 
      const docAllOds = ""; 
      const docAllSal = ""; // Ora vuoto perché integrato in docAllGen
      const docAllTime = "";
      
      return {
          qe_finale: docQeFinale,
          all_ods: docAllOds,
          all_sal: docAllSal,
          all_gen: docAllGen,
          all_time: docAllTime
      };
  }
};
