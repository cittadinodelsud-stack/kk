
import { AccordoQuadro } from '../../types';
import { formatDate, formatCurrency } from '../../constants';

// CSS STANDARD
export const DOCUMENT_CSS = `
<style>
    body { font-family: 'Times New Roman', Times, serif; line-height: 1.35; color: #000; font-size: 11pt; }
    .doc-container { width: 100%; max-width: 21cm; margin: 0 auto; padding: 10px; }
    
    ai_title { display: none !important; } /* Metadata tag hidden */

    h1, .chapter-title { 
        text-align: center; 
        font-family: Arial, sans-serif;
        font-weight: bold; 
        text-transform: uppercase; 
        font-size: 12pt; 
        margin-top: 24px;
        margin-bottom: 12px;
        border-bottom: none; 
        padding-bottom: 0; 
        background-color: transparent;
        padding-left: 0;
        letter-spacing: normal;
    }

    .doc-subtitle { text-align: center; font-weight: normal; font-style: italic; font-size: 11pt; margin-bottom: 20px; font-family: 'Times New Roman', Times, serif; }
    
    table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 11pt; page-break-inside: auto; border: 1px solid #000; }
    th { border: 1px solid #000; padding: 6px; background-color: #eee; text-align: center; font-weight: bold; vertical-align: middle; }
    td { border: 1px solid #000; padding: 6px; vertical-align: middle; }
    
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .font-bold { font-weight: bold; }
    
    .page-break { page-break-before: always; display: block; height: 1px; width: 100%; }
    
    /* Signature Block Specifics */
    .signatures-section { margin-top: 60px; page-break-inside: avoid; width: 100%; }
    .sig-table { width: 100%; border: none; margin-top: 20px; }
    .sig-table td { border: none; vertical-align: top; padding: 10px; text-align: center; width: 33%; }
    .sig-role { font-weight: bold; font-size: 10pt; text-transform: uppercase; margin-bottom: 5px; color: #000; letter-spacing: 1px; }
    .sig-name { font-weight: bold; font-size: 11pt; margin-bottom: 40px; color: #000; }
    .sig-line { border-bottom: 1px dotted #000; width: 80%; margin: 0 auto; height: 1px; }
    .sig-company { font-size: 10pt; font-weight: normal; margin-top: 2px; font-style: italic; }

    @media print {
        .page-break { border: none; margin: 0; }
    }
</style>
`;

export const generateHeader = (aq: AccordoQuadro) => {
    const sa = aq.stazioneAppaltante || {} as any;
    const config = sa.headerConfig || { allineamento: 'center', grassetto: true, dimensioneLogo: 80 };
    const logoHtml = sa.logoUrl ? `<img src="${sa.logoUrl}" style="height: ${config.dimensioneLogo}px; max-width: 100%; margin-bottom: 10px; display: inline-block;" alt="Logo Ente" />` : '';
    const alignStyle = `text-align: ${config.allineamento || 'center'};`;
    const fontStyle = config.grassetto ? 'font-weight: bold;' : 'font-weight: normal;';
    const enteHtml = (sa.ente || 'ENTE APPALTANTE').split('\n').map((line: string) => `<div>${line}</div>`).join('');
    
    return `<div class="doc-original-header" style="${alignStyle} font-family: 'Times New Roman', serif;">${logoHtml}<div style="margin: 0; text-transform: uppercase; ${fontStyle} font-size: 14pt; line-height: 1.3;">${enteHtml}</div></div>`;
};

export const getContractContext = (aq: AccordoQuadro) => {
    const am = aq.datiAmministrativi || {} as any;
    const op = aq.operatore || {} as any;
    
    return `
    <div style="background: #fff; padding: 10px; border: 1px solid #000; font-size: 11pt; margin-bottom: 20px; font-family: 'Times New Roman', serif;">
        <strong>DATI GENERALI:</strong>
        <ul style="margin: 5px 0; padding-left: 20px;">
            <li><strong>CIG:</strong> ${aq.cig} - <strong>CUP:</strong> ${aq.cup || 'N.D.'}</li>
            <li><strong>Oggetto:</strong> ${aq.oggetto}</li>
            <li><strong>Impresa:</strong> ${op.ragioneSociale}</li>
            <li><strong>Contratto:</strong> Rep. n. ${am.numeroContratto || 'N.D.'} del ${formatDate(am.dataContratto)}</li>
        </ul>
    </div>
    `;
};

// --- NUOVA FUNZIONE STANDARD PER LE FIRME ---
export const generateSignatures = (aq: AccordoQuadro) => {
    const dlName = aq.ufficioDL?.direttoreLavori || aq.stazioneAppaltante?.rup || 'N.D.';
    const rupName = aq.stazioneAppaltante?.rup || 'N.D.';
    const impresaName = aq.operatore?.legaleRappresentante || 'Legale Rappresentante';
    const impresaRagSoc = aq.operatore?.ragioneSociale || '';

    return `
    <div class="signatures-section">
        <table class="sig-table">
            <tr>
                <td>
                    <div class="sig-role">L'Impresa Appaltatrice</div>
                    <div class="sig-name">${impresaName}</div>
                    ${impresaRagSoc ? `<div class="sig-company">per ${impresaRagSoc}</div>` : ''}
                    <div class="sig-line"></div>
                </td>
                <td>
                    <div class="sig-role">Il Direttore dei Lavori</div>
                    <div class="sig-name">${dlName}</div>
                    <div class="sig-line"></div>
                </td>
                <td>
                    <div class="sig-role">Il Responsabile Unico (RUP)</div>
                    <div class="sig-name">${rupName}</div>
                    <div class="sig-line"></div>
                </td>
            </tr>
        </table>
    </div>
    `;
};

// Generatore Tabella QE (Generico per Iniziale)
export const generateQETable = (qe: any, title: string) => {
    const format = (n: number) => formatCurrency(n);
    const titleHTML = title ? `<div class="chapter-title">${title}</div>` : '';
    return `
    ${titleHTML}
    <table>
        <thead>
            <tr>
                <th style="text-align: left;">VOCE DI SPESA</th>
                <th style="width: 120px;">IMPORTO (€)</th>
            </tr>
        </thead>
        <tbody>
            <tr style="background-color: #f9f9f9;"><td colspan="2"><strong>A. LAVORI</strong></td></tr>
            <tr><td>a.1 Lavori a misura (soggetti a ribasso)</td><td class="text-right">${format(qe.importoLavoriSoggettiRibasso)}</td></tr>
            <tr><td style="padding-left: 20px;">a.1.1 Manodopera (non soggetta)</td><td class="text-right">${format(qe.importoManodopera)}</td></tr>
            <tr><td>a.2 Oneri della Sicurezza (non soggetti)</td><td class="text-right">${format(qe.importoSicurezza)}</td></tr>
            <tr style="background-color: #eee;"><td><strong>TOTALE A (Lavori + Sicurezza)</strong></td><td class="text-right font-bold">${format(qe.importoContrattuale)}</td></tr>
            
            <tr style="background-color: #f9f9f9;"><td colspan="2"><strong>B. SOMME A DISPOSIZIONE</strong></td></tr>
            <tr><td>b.1 Oneri DUVRI</td><td class="text-right">${format(qe.importoDuvri)}</td></tr>
            <tr><td>b.2 Spese Discarica / Conferimento</td><td class="text-right">${format(qe.speseDiscarica)}</td></tr>
            <tr><td>b.3 Imprevisti</td><td class="text-right">${format(qe.imprevisti)}</td></tr>
            <tr><td>b.4 Incentivi Funzioni Tecniche (2%)</td><td class="text-right">${format(qe.incentiviFunzioniTecniche)}</td></tr>
            <tr><td>b.5 IVA (${qe.aliquotaIva}%)</td><td class="text-right">${format(qe.calcoloIva)}</td></tr>
            <tr><td>b.6 Contributo ANAC</td><td class="text-right">${format(qe.contributoAnac)}</td></tr>
            <tr style="background-color: #eee;"><td><strong>TOTALE B</strong></td><td class="text-right font-bold">${format(qe.sommeDisposizioneTotale)}</td></tr>
            
            <tr style="background-color: #333; color:white;"><td><strong>TOTALE GENERALE (A + B)</strong></td><td class="text-right font-bold">${format(qe.totaleComplessivo)}</td></tr>
        </tbody>
    </table>`;
};

// Generatore Tabella QE Finale Comparativa
export const generateQEFinalTable = (qeAuth: any, qeFinal: any) => {
    const format = (n: number) => formatCurrency(n);
    return `
    <table>
        <thead>
            <tr>
                <th style="text-align: left;">VOCE DI SPESA</th>
                <th style="width: 110px;">AUTORIZZATO</th>
                <th style="width: 140px;">CONTABILIZZATO (NETTO)</th>
            </tr>
        </thead>
        <tbody>
            <tr style="background-color: #f9f9f9;"><td colspan="3"><strong>A. LAVORI</strong></td></tr>
            <tr>
                <td>a.1 Lavori a misura</td>
                <td class="text-right">${format(qeAuth.importoLavoriSoggettiRibasso)}</td>
                <td class="text-right font-bold">${format(qeFinal.importoLavoriSoggettiRibasso)}</td>
            </tr>
            <tr>
                <td style="padding-left: 20px;">a.1.1 Manodopera</td>
                <td class="text-right">${format(qeAuth.importoManodopera)}</td>
                <td class="text-right font-bold">${format(qeFinal.importoManodopera)}</td>
            </tr>
            <tr>
                <td>a.2 Oneri della Sicurezza</td>
                <td class="text-right">${format(qeAuth.importoSicurezza)}</td>
                <td class="text-right font-bold">${format(qeFinal.importoSicurezza)}</td>
            </tr>
            <tr style="background-color: #eee;">
                <td><strong>TOTALE A</strong></td>
                <td class="text-right font-bold">${format(qeAuth.importoContrattuale)}</td>
                <td class="text-right font-bold">${format(qeFinal.importoContrattuale)}</td>
            </tr>
            
            <tr style="background-color: #f9f9f9;"><td colspan="3"><strong>B. SOMME A DISPOSIZIONE</strong></td></tr>
            <tr>
                <td>b.1 Oneri DUVRI</td>
                <td class="text-right">${format(qeAuth.importoDuvri)}</td>
                <td class="text-right font-bold">${format(qeFinal.importoDuvri)}</td>
            </tr>
            <tr>
                <td>b.2 Spese Discarica</td>
                <td class="text-right">${format(qeAuth.speseDiscarica)}</td>
                <td class="text-right font-bold">${format(qeFinal.speseDiscarica)}</td>
            </tr>
            <tr>
                <td>b.3 Imprevisti</td>
                <td class="text-right">${format(qeAuth.imprevisti)}</td>
                <td class="text-right font-bold">${format(qeFinal.imprevisti)}</td>
            </tr>
            <tr>
                <td>b.4 Incentivi Tecnici</td>
                <td class="text-right">${format(qeAuth.incentiviFunzioniTecniche)}</td>
                <td class="text-right font-bold">${format(qeFinal.incentiviFunzioniTecniche)}</td>
            </tr>
            <tr>
                <td>b.5 IVA</td>
                <td class="text-right">${format(qeAuth.calcoloIva)}</td>
                <td class="text-right font-bold">${format(qeFinal.calcoloIva)}</td>
            </tr>
            <tr>
                <td>b.6 Contributo ANAC</td>
                <td class="text-right">${format(qeAuth.contributoAnac)}</td>
                <td class="text-right font-bold">${format(qeFinal.contributoAnac)}</td>
            </tr>
            <tr style="background-color: #eee;">
                <td><strong>TOTALE B</strong></td>
                <td class="text-right font-bold">${format(qeAuth.sommeDisposizioneTotale)}</td>
                <td class="text-right font-bold">${format(qeFinal.sommeDisposizioneTotale)}</td>
            </tr>
            
            <tr style="background-color: #333; color:white;">
                <td><strong>TOTALE GENERALE</strong></td>
                <td class="text-right font-bold">${format(qeAuth.totaleComplessivo)}</td>
                <td class="text-right font-bold">${format(qeFinal.totaleComplessivo)}</td>
            </tr>
        </tbody>
    </table>`;
};

// HELPER: Wrapper SENZA Intestazioni (solo appunti) con H1
export const wrapNote = (title: string, content: string, aq?: AccordoQuadro) => {
    // Se viene passato AQ, aggiungiamo le firme in fondo, altrimenti solo contenuto
    const signatures = aq ? generateSignatures(aq) : '';
    // Fix: Only render H1 if title is present
    const titleHtml = title ? `<h1>${title}</h1>` : '';
    return `${DOCUMENT_CSS}<div class="doc-container">${titleHtml}${content}${signatures}</div>`;
};
