
import React, { useMemo, useState, useRef } from 'react';
import { Calendar, Clock, PlayCircle, PauseCircle, CheckCircle2, Hourglass, TrendingUp, FileText, LayoutList, Euro, ZoomIn, ZoomOut, Maximize, MousePointer2, Briefcase, Gavel, Hammer, Infinity as InfinityIcon, GitBranch, Printer, History, X, Eye, FileSearch, Flag, AlertCircle } from 'lucide-react';
import { AccordoQuadro, TipoVerbale, StatoVariante, StatoDocumento, StatoCantiere } from '../../../types';
import { formatDate, formatCurrency } from '../../../constants';
import DocumentEditor from '../../../components/shared/DocumentEditor';
import { DataService } from '../../../services/mockDataService';

interface TempiContrattualiProps {
  aq: AccordoQuadro;
}

type TimelineBlockType = 'ACTIVE' | 'SUSPENDED' | 'EXTENSION' | 'VARIANT' | 'INFINITE';

interface TimelineBlock {
    id: string;
    type: TimelineBlockType;
    startDate: Date;
    endDate: Date;
    durationDays: number;
    startPercent: number;
    widthPercent: number;
    label?: string;
    colorClass: string;
    pattern?: boolean;
    isFuture?: boolean;
    isInfinite?: boolean;
    // Data for popup
    details?: string;
    docRef?: string;
}

interface TimelineMarker {
    id: string;
    date: Date;
    positionPercent: number;
    type: 'SAL' | 'ODS' | 'VERBALE' | 'TODAY' | 'VARIANTE';
    subType?: string;
    label: string;
    details: string;
    number?: number;
    icon?: React.ElementType;
    colorClass: string;
    lane: 'ACCOUNTING' | 'LEGAL' | 'EXECUTIVE' | 'MAIN';
    // Data for popup
    amount?: number;
    docRef?: string;
}

// Unified Type for Popup
interface PopupData {
    type: 'BLOCK' | 'MARKER';
    markerType?: string;
    title: string;
    subtitle: string;
    dateLabel: string;
    dateValue: string;
    description?: string;
    amount?: number;
    docRef?: string;
    icon?: React.ElementType;
    colorClass: string;
    isFinished?: boolean;
}

const safeIso = (date?: Date) => {
    if (date && !isNaN(date.getTime())) return date.toISOString();
    return undefined;
};

const TempiContrattuali: React.FC<TempiContrattualiProps> = ({ aq }) => {
  // STATE PER INTERAZIONE
  const [zoom, setZoom] = useState(1); // 1 = 100%, 20 = 2000%
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  const [hoveredItem, setHoveredItem] = useState<{ x: number, y: number, data: any } | null>(null);

  // STATE PER STAMPA (VOLATILE)
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [printContent, setPrintContent] = useState('');

  // STATE PER PREVIEW CLICK (Unified)
  const [selectedItem, setSelectedItem] = useState<PopupData | null>(null);
  const [docToView, setDocToView] = useState<{title: string, content: string} | null>(null);

  // STATUS CHECK
  const isWorkEnded = aq.stato === StatoCantiere.ULTIMATO || aq.stato === StatoCantiere.CHIUSO;

  // DATA PROCESSING
  const ganttData = useMemo(() => {
      // NOTE: dataConsegna comes from AQ state, which is now computed only from EMITTED events.
      if (!aq.dataConsegna) return null;

      const start = new Date(aq.dataConsegna);
      if (isNaN(start.getTime())) return null;

      const today = new Date();
      today.setHours(0,0,0,0);

      // --- ANALISI VARIANTI ---
      const approvedVariants = aq.varianti?.filter(v => v.stato === StatoVariante.APPROVATA) || [];
      const infiniteVariant = approvedVariants.find(v => v.scenario === 'PLAFOND_PONTE');
      const variantDays = approvedVariants.reduce((acc, v) => acc + (v.impattoTempi || 0), 0);

      // CORREZIONE CALCOLO DURATA: Priorità ai Mesi se definiti
      const durationDaysInitial = (aq.durataMesi && aq.durataMesi > 0) 
          ? (aq.durataMesi * 30) 
          : (aq.durataGiorni || 0);
          
      const theoreticalEnd = new Date(start.getTime() + (durationDaysInitial * 24 * 60 * 60 * 1000));

      // Use ONLY EMITTED events for calculation blocks
      const effectiveEvents = [...(aq.eventi || [])]
          .filter(e => e.statoDocumento === StatoDocumento.EMESSO)
          .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
      
      const rawBlocks: { type: TimelineBlockType, start: Date, end: Date, label: string, isExtension?: boolean, details?: string, docRef?: string }[] = [];
      
      let cursorDate = new Date(start);
      let isSuspended = false;
      let totalExtensionDays = 0; 
      let totalSuspensionDays = 0;
      let lastEventDocRef = '';

      effectiveEvents.forEach((ev) => {
          const evDate = new Date(ev.data);
          if (isNaN(evDate.getTime())) return;
          if (evDate < cursorDate) return;

          if (evDate.getTime() > cursorDate.getTime()) {
              rawBlocks.push({
                  type: isSuspended ? 'SUSPENDED' : 'ACTIVE',
                  start: new Date(cursorDate),
                  end: new Date(evDate),
                  label: isSuspended ? 'Sospensione' : 'Lavori',
                  details: isSuspended ? (ev.tipo === TipoVerbale.RIPRESA ? `Ripresa Lavori. Periodo sospeso: ${Math.ceil((evDate.getTime() - cursorDate.getTime()) / (1000 * 60 * 60 * 24))} giorni` : 'Sospensione') : 'Esecuzione lavori in corso',
                  docRef: lastEventDocRef // Associate start document
              });
              
              if (isSuspended) {
                  const days = Math.ceil((evDate.getTime() - cursorDate.getTime()) / (1000 * 60 * 60 * 24));
                  totalSuspensionDays += days;
              }
              cursorDate = new Date(evDate);
          }

          if (ev.tipo === TipoVerbale.SOSPENSIONE) {
              isSuspended = true;
              lastEventDocRef = ev.documentoRef || '';
          }
          else if (ev.tipo === TipoVerbale.RIPRESA) {
              isSuspended = false;
              lastEventDocRef = ev.documentoRef || '';
          }
          else if (ev.tipo === TipoVerbale.PROROGA) totalExtensionDays += (ev.giorniProroga || 0);
      });

      let contractEndDate = new Date(theoreticalEnd);
      contractEndDate.setDate(contractEndDate.getDate() + totalSuspensionDays);

      let endOfTimeline = new Date(contractEndDate);
      
      // Handle active suspension or ongoing work
      if (isSuspended) {
          const suspendedUntil = isWorkEnded && aq.dataUltimazioneLavori ? new Date(aq.dataUltimazioneLavori) : new Date(today.getTime() + (30 * 24 * 60 * 60 * 1000));
          rawBlocks.push({ 
              type: 'SUSPENDED', 
              start: new Date(cursorDate), 
              end: suspendedUntil, 
              label: 'Sospensione',
              details: 'Sospensione attualmente in corso',
              docRef: lastEventDocRef
          });
          endOfTimeline = suspendedUntil;
          cursorDate = suspendedUntil;
      } else {
          // If work is ended, truncate active block to end date
          if (isWorkEnded && aq.dataUltimazioneLavori) {
              const ultimazioneDate = new Date(aq.dataUltimazioneLavori);
              if (ultimazioneDate > cursorDate) {
                  rawBlocks.push({ type: 'ACTIVE', start: new Date(cursorDate), end: ultimazioneDate, label: 'Esecuzione' });
                  cursorDate = ultimazioneDate;
              }
              endOfTimeline = ultimazioneDate;
          } else {
              // Ongoing work prediction
              if (contractEndDate < cursorDate) contractEndDate = cursorDate;
              if (cursorDate < contractEndDate) {
                  rawBlocks.push({ type: 'ACTIVE', start: new Date(cursorDate), end: new Date(contractEndDate), label: 'Esecuzione' });
                  cursorDate = new Date(contractEndDate);
              }
          }
      }

      if (totalExtensionDays > 0) {
          const extensionEnd = new Date(cursorDate);
          extensionEnd.setDate(extensionEnd.getDate() + totalExtensionDays);
          rawBlocks.push({ type: 'EXTENSION', start: new Date(cursorDate), end: extensionEnd, label: 'Proroga', isExtension: true, details: `Proroga termini concessa di ${totalExtensionDays} giorni` });
          cursorDate = extensionEnd;
      }

      if (variantDays > 0 && !infiniteVariant) {
          const variantEnd = new Date(cursorDate);
          variantEnd.setDate(variantEnd.getDate() + variantDays);
          rawBlocks.push({ type: 'VARIANT', start: new Date(cursorDate), end: variantEnd, label: 'Variante', isExtension: true, details: `Estensione per Variante in corso d'opera: +${variantDays} giorni` });
          cursorDate = variantEnd;
      }

      if (infiniteVariant) {
          const infiniteVisualEnd = new Date(today);
          infiniteVisualEnd.setMonth(infiniteVisualEnd.getMonth() + 6);
          if (cursorDate > infiniteVisualEnd) infiniteVisualEnd.setTime(cursorDate.getTime() + (30 * 24 * 60 * 60 * 1000));
          rawBlocks.push({ type: 'INFINITE', start: new Date(cursorDate), end: infiniteVisualEnd, label: 'Proroga Tecnica', isExtension: true, details: "Estensione tecnica indeterminata per nuovo affidamento (Plafond Ponte)" });
          cursorDate = infiniteVisualEnd;
      }

      endOfTimeline = cursorDate;
      if (!isWorkEnded && today > endOfTimeline && !infiniteVariant) endOfTimeline = new Date(today);
      
      const bufferDays = 30;
      const displayEnd = new Date(endOfTimeline);
      displayEnd.setDate(displayEnd.getDate() + bufferDays);

      const totalTimelineDays = Math.max(1, Math.ceil((displayEnd.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

      const createBlock = (id: string | number, type: TimelineBlockType, blkStart: Date, blkEnd: Date, duration: number, isFuture: boolean, isExtension: boolean = false, details?: string, docRef?: string): TimelineBlock => {
          const startDelta = Math.ceil((blkStart.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
          const sPercent = (startDelta / totalTimelineDays) * 100;
          const wPercent = (duration / totalTimelineDays) * 100;

          let colorClass = '';
          if (type === 'SUSPENDED') {
              colorClass = 'bg-slate-800 border-slate-600 repeating-linear-gradient(45deg,rgba(255,255,255,0.05)_0,rgba(255,255,255,0.05)_10px,transparent_10px,transparent_20px)';
          } else if (type === 'EXTENSION') {
              colorClass = 'bg-gradient-to-r from-purple-600 to-indigo-600 shadow-lg shadow-purple-900/20';
          } else if (type === 'VARIANT') {
              colorClass = 'bg-gradient-to-r from-blue-600 to-indigo-600 shadow-lg shadow-blue-900/20';
          } else if (type === 'INFINITE') {
              colorClass = 'bg-gradient-to-r from-indigo-500 via-purple-500 to-transparent opacity-80 border-l-2 border-indigo-400 border-dashed';
          } else {
              colorClass = isFuture
                ? 'bg-emerald-900/30 border-2 border-dashed border-emerald-700/50'
                : 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-lg shadow-emerald-900/20';
          }

          return {
              id: `BLK-${id}`,
              type, startDate: blkStart, endDate: blkEnd, durationDays: duration,
              startPercent: Math.max(0, sPercent),
              widthPercent: Math.max(0, wPercent),
              label: type === 'ACTIVE' ? 'Lavori' : (type === 'EXTENSION' ? 'Proroga' : (type === 'VARIANT' ? 'Variante' : (type === 'INFINITE' ? 'Ponte' : 'Sosp.'))),
              colorClass, isFuture, pattern: type === 'SUSPENDED',
              isInfinite: type === 'INFINITE',
              details, docRef
          };
      };

      const blocks: TimelineBlock[] = [];
      rawBlocks.forEach((rb, idx) => {
          if (rb.end <= today || isWorkEnded) {
              const duration = Math.ceil((rb.end.getTime() - rb.start.getTime()) / (1000 * 60 * 60 * 24));
              if (duration > 0) blocks.push(createBlock(idx, rb.type, rb.start, rb.end, duration, false, rb.isExtension, rb.details, rb.docRef));
          } else if (rb.start >= today) {
              const duration = Math.ceil((rb.end.getTime() - rb.start.getTime()) / (1000 * 60 * 60 * 24));
              if (duration > 0) blocks.push(createBlock(idx, rb.type, rb.start, rb.end, duration, true, rb.isExtension, rb.details, rb.docRef));
          } else {
              const durationPast = Math.ceil((today.getTime() - rb.start.getTime()) / (1000 * 60 * 60 * 24));
              if (durationPast > 0) blocks.push(createBlock(`${idx}-past`, rb.type, rb.start, today, durationPast, false, rb.isExtension, rb.details, rb.docRef));
              
              const durationFuture = Math.ceil((rb.end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              if (durationFuture > 0) blocks.push(createBlock(`${idx}-fut`, rb.type, today, rb.end, durationFuture, true, rb.isExtension, rb.details, rb.docRef));
          }
      });

      const markers: TimelineMarker[] = [];
      if (!isWorkEnded && today >= start && today <= displayEnd) {
          const percentage = ((today.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
          markers.push({ id: 'TODAY', date: today, positionPercent: percentage, type: 'TODAY', lane: 'MAIN', label: 'Oggi', details: formatDate(safeIso(today)), colorClass: 'bg-rose-500' });
      }

      // MARKERS INCLUDE DRAFTS FOR VISIBILITY
      const allEvents = [...(aq.eventi || [])].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
      
      allEvents.forEach(ev => {
          const evDate = new Date(ev.data);
          if (isNaN(evDate.getTime())) return;
          const percentage = ((evDate.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
          let icon = FileText; let color = 'bg-slate-600'; let details = ev.note || '';
          let numSuffix = '';
          const isDraft = ev.statoDocumento === StatoDocumento.BOZZA;
          
          if (!['Verbale di Consegna', 'Verbale di Ultimazione'].includes(ev.tipo)) numSuffix = ev.numero ? ` ${ev.numero}` : '';
          const label = `${ev.tipo.replace('Verbale di ', '')}${numSuffix}`;
          
          if (isDraft) {
              color = 'bg-amber-400 opacity-80 border-amber-300 border-dashed'; // Draft Style
              details = `BOZZA - ${details}`;
          } else {
              switch(ev.tipo) {
                  case TipoVerbale.CONSEGNA: icon = PlayCircle; color = 'bg-emerald-500'; details = 'Avvio Termini'; break;
                  case TipoVerbale.SOSPENSIONE: icon = PauseCircle; color = 'bg-amber-500'; details = ev.causaSospensione || ''; break;
                  case TipoVerbale.RIPRESA: icon = PlayCircle; color = 'bg-blue-500'; details = 'Riavvio Termini'; break;
                  case TipoVerbale.PROROGA: icon = Hourglass; color = 'bg-purple-500'; details = `+${ev.giorniProroga} giorni`; break;
                  case TipoVerbale.ULTIMATO: icon = CheckCircle2; color = 'bg-slate-800 text-white'; details = 'Fine Lavori'; break;
              }
          }
          markers.push({ id: ev.id, date: evDate, positionPercent: percentage, type: 'VERBALE', subType: ev.tipo, lane: 'LEGAL', label: label, number: ev.numero, details: details, icon: icon, colorClass: color, docRef: ev.documentoRef });
      });

      approvedVariants.forEach(v => {
          const vDate = new Date(v.dataApprovazione);
          if (isNaN(vDate.getTime())) return;
          const percentage = ((vDate.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
          const isInfinite = v.scenario === 'PLAFOND_PONTE';
          markers.push({ id: v.id, date: vDate, positionPercent: percentage, type: 'VARIANTE', lane: 'LEGAL', label: isInfinite ? 'VARIANTE PONTE' : `VARIANTE ${v.numero}`, number: v.numero, details: isInfinite ? 'Proroga Tecnica Indeterminata' : `Impatto: +${v.impattoTempi}gg`, icon: isInfinite ? InfinityIcon : GitBranch, colorClass: 'bg-indigo-600 text-white border-indigo-400', docRef: v.attoSottomissioneGenerato });
      });

      aq.ods?.forEach(ods => {
          const odsDate = new Date(ods.dataEmissione);
          if (isNaN(odsDate.getTime())) return;
          const percentage = ((odsDate.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
          
          // Genera fallback HTML se mancante, per abilitare il tasto nel popup
          const fallbackHtml = `
            <div style="font-family: Arial, sans-serif; padding: 20px;">
                <h1 style="text-align: center; text-transform: uppercase;">Ordine di Servizio n. ${ods.numero}</h1>
                <p style="text-align: center; font-size: 0.9em; margin-bottom: 30px;">Data: ${formatDate(ods.dataEmissione)}</p>
                <div style="border: 1px solid #ccc; padding: 15px; margin-bottom: 20px;">
                    <strong>Oggetto:</strong> ${ods.oggetto}
                </div>
                <div style="margin-bottom: 20px;">
                    <h3>Disposizioni:</h3>
                    <p>${ods.descrizione || "Nessun dettaglio aggiuntivo disponibile."}</p>
                </div>
                ${ods.importoNetto ? `<p><strong>Importo Netto:</strong> ${formatCurrency(ods.importoNetto)}</p>` : ''}
            </div>
          `;

          markers.push({ 
              id: ods.id, 
              date: odsDate, 
              positionPercent: percentage, 
              type: 'ODS', 
              lane: 'EXECUTIVE', 
              label: `OdS ${ods.numero}`, 
              number: ods.numero, 
              details: ods.oggetto, 
              colorClass: 'bg-indigo-500 border border-indigo-400 text-white', 
              amount: ods.importoNetto, 
              docRef: ods.contenutoGenerato || fallbackHtml 
          });
      });

      aq.sals?.forEach(sal => {
          const salDate = new Date(sal.dataRiferimento);
          if (isNaN(salDate.getTime())) return;
          const percentage = ((salDate.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
          markers.push({ id: sal.id, date: salDate, positionPercent: percentage, type: 'SAL', lane: 'ACCOUNTING', label: `SAL ${sal.numero}`, number: sal.numero, details: `Importo Certificato`, colorClass: 'bg-amber-400 border border-amber-300 text-amber-950', amount: sal.importoCertificato, docRef: sal.documentoRef });
      });

      const months = [];
      const days = [];
      const monthCursor = new Date(start);
      monthCursor.setDate(1); 
      const dayCursor = new Date(start);

      // Render Days only if Zoom > 3
      if (zoom > 3) {
          while (dayCursor <= displayEnd) {
              const leftP = ((dayCursor.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
              days.push({ label: dayCursor.getDate(), left: leftP });
              dayCursor.setDate(dayCursor.getDate() + 1);
          }
      }
      
      while (monthCursor <= displayEnd) {
          const mStart = new Date(monthCursor);
          if (mStart < start) mStart.setTime(start.getTime()); 
          const nextMonth = new Date(monthCursor);
          nextMonth.setMonth(nextMonth.getMonth() + 1);
          const mEnd = new Date(nextMonth);
          if (mEnd > displayEnd) mEnd.setTime(displayEnd.getTime());
          if (mEnd > mStart) {
              const leftP = ((mStart.getTime() - start.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
              const widthP = ((mEnd.getTime() - mStart.getTime()) / (displayEnd.getTime() - start.getTime())) * 100;
              months.push({ label: monthCursor.toLocaleString('it-IT', { month: 'short' }).toUpperCase(), year: monthCursor.getFullYear(), left: leftP, width: widthP });
          }
          monthCursor.setMonth(monthCursor.getMonth() + 1);
      }

      const calcDate = (today > contractEndDate && !infiniteVariant && !isWorkEnded) ? contractEndDate : today;
      const daysElapsed = isWorkEnded && aq.dataUltimazioneLavori 
          ? Math.max(0, Math.ceil((new Date(aq.dataUltimazioneLavori).getTime() - start.getTime()) / (1000 * 60 * 60 * 24)))
          : Math.max(0, Math.ceil((calcDate.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

      const daysTotal = Math.ceil((contractEndDate.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const daysRemaining = Math.max(0, daysTotal - daysElapsed);
      const progressPercent = Math.min(100, (daysElapsed / daysTotal) * 100);
      const isInfiniteTime = !!infiniteVariant;

      return { blocks, rawBlocks, markers, start, end: displayEnd, months, days, stats: { daysElapsed, daysRemaining, progressPercent, contractEndDate, daysTotal, isInfiniteTime } };
  }, [aq, zoom, isWorkEnded]);

  // REPORT GENERATOR
  const generateReportHTML = () => {
      if (!ganttData) return '';

      const rows = ganttData.rawBlocks.map(b => {
          const start = formatDate(safeIso(b.start));
          const end = b.type === 'INFINITE' ? 'Indeterminata' : formatDate(safeIso(b.end));
          const dur = b.type === 'INFINITE' ? '-' : Math.ceil((b.end.getTime() - b.start.getTime()) / (1000 * 60 * 60 * 24));
          
          let barStyle = "border: 1px solid #000; height: 10px; margin-top: 5px;";
          if (b.type === 'SUSPENDED') barStyle += " background: repeating-linear-gradient(45deg, #ccc, #ccc 2px, #fff 2px, #fff 4px);";
          else if (b.type === 'VARIANT' || b.type === 'EXTENSION') barStyle += " background: #999;";
          else if (b.type === 'INFINITE') barStyle += " background: linear-gradient(to right, #ccc, white); border-right: none; border-style: dashed;";
          else barStyle += " background: #333;";

          return `
            <tr>
                <td style="width: 25%; font-weight: bold;">${b.label}</td>
                <td style="width: 15%; text-align: center;">${start}</td>
                <td style="width: 15%; text-align: center;">${end}</td>
                <td style="width: 10%; text-align: center;">${dur} gg</td>
                <td style="width: 35%;">
                    <div style="${barStyle}"></div>
                </td>
            </tr>
          `;
      }).join('');

      return `
        <h1 class="doc-title">CRONOPROGRAMMA ANALITICO</h1>
        <div class="doc-ref">Aggiornato al ${formatDate(new Date().toISOString())}</div>
        
        <div class="doc-body">
            <h3>Dati Contrattuali</h3>
            <table>
                <tr><td style="width:30%"><strong>Inizio Lavori (Consegna)</strong></td><td>${formatDate(safeIso(ganttData.start))}</td></tr>
                <tr><td><strong>Scadenza Prevista</strong></td><td>${ganttData.stats.isInfiniteTime ? 'Indeterminata (Proroga Tecnica)' : formatDate(safeIso(ganttData.stats.contractEndDate))}</td></tr>
                <tr><td><strong>Durata Totale</strong></td><td>${ganttData.stats.isInfiniteTime ? 'N.D.' : ganttData.stats.daysTotal + ' giorni'}</td></tr>
                <tr><td><strong>Giorni Trascorsi</strong></td><td>${ganttData.stats.daysElapsed} giorni</td></tr>
                <tr><td><strong>Stato</strong></td><td>${isWorkEnded ? 'CONCLUSO' : 'IN CORSO'}</td></tr>
            </table>

            <h3>Analisi Temporale</h3>
            <p>Di seguito si riporta la sequenza cronologica degli stati contrattuali (Lavori, Sospensioni, Proroghe, Varianti).</p>
            
            <table style="font-size: 10pt;">
                <tr style="background-color: #f0f0f0;">
                    <th>Fase</th>
                    <th>Inizio</th>
                    <th>Fine</th>
                    <th>Durata</th>
                    <th>Grafico</th>
                </tr>
                ${rows}
            </table>

            <h3>Verbali ed Eventi Registrati</h3>
            <ul>
                ${ganttData.markers.filter(m => m.type === 'VERBALE' || m.type === 'VARIANTE').sort((a,b) => a.date.getTime() - b.date.getTime()).map(m => `
                    <li><strong>${formatDate(safeIso(m.date))}</strong> - ${m.label} (${m.details})</li>
                `).join('')}
            </ul>
        </div>
      `;
  };

  const handlePrintClick = () => {
      setPrintContent(generateReportHTML());
      setShowPrintPreview(true);
  };

  // INTERACTION HANDLERS
  const handleWheel = (e: React.WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
          e.preventDefault();
          e.stopPropagation();
          const delta = e.deltaY > 0 ? 0.9 : 1.1;
          setZoom(prev => Math.min(Math.max(prev * delta, 1), 20)); 
      }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
      setIsDragging(true);
      setStartX(e.pageX - (scrollContainerRef.current?.offsetLeft || 0));
      setScrollLeft(scrollContainerRef.current?.scrollLeft || 0);
  };

  const handleMouseLeave = () => {
      setIsDragging(false);
      setHoveredItem(null);
  };

  const handleMouseUp = () => {
      setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!isDragging) return;
      e.preventDefault();
      const x = e.pageX - (scrollContainerRef.current?.offsetLeft || 0);
      const walk = (x - startX) * 1.5; 
      if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollLeft = scrollLeft - walk;
      }
  };

  const handleMouseEnterItem = (e: React.MouseEvent, data: any) => {
      const rect = e.currentTarget.getBoundingClientRect();
      setHoveredItem({ x: rect.left + rect.width / 2, y: rect.top, data });
  };

  const handleBlockClick = (block: TimelineBlock) => {
      setSelectedItem({
          type: 'BLOCK',
          title: block.label || block.type,
          subtitle: block.type === 'ACTIVE' ? 'Fase Esecutiva' : (block.type === 'SUSPENDED' ? 'Fase di Sospensione' : 'Proroga/Variante'),
          dateLabel: 'Periodo',
          dateValue: `${formatDate(safeIso(block.startDate))} - ${formatDate(safeIso(block.endDate))}`,
          description: block.details || `Durata: ${block.durationDays} giorni`,
          docRef: block.docRef,
          colorClass: block.colorClass
      });
  };

  const handleMarkerClick = (marker: TimelineMarker) => {
      setSelectedItem({
          type: 'MARKER',
          markerType: marker.type,
          title: marker.label,
          subtitle: marker.type === 'VERBALE' ? (marker.subType || 'Verbale') : marker.type,
          dateLabel: 'Data',
          dateValue: formatDate(safeIso(marker.date)),
          description: marker.details,
          amount: marker.amount,
          docRef: marker.docRef,
          icon: marker.icon,
          colorClass: marker.colorClass,
          isFinished: marker.date < new Date()
      });
  };

  const handleOpenDoc = () => {
      if (selectedItem?.docRef) {
          setDocToView({ content: selectedItem.docRef, title: selectedItem.title });
          setSelectedItem(null);
      }
  };

  // --- STICKY ICON HEADER ---
  const StickyIcon = ({ icon: Icon, top, height, color }: any) => (
      <div 
          className={`absolute left-0 z-30 flex items-center justify-center border-r border-slate-800/50 backdrop-blur-md shadow-lg transition-all ${color}`}
          style={{ top: top, height: height, width: '40px' }}
      >
          <Icon size={18} className="opacity-90"/>
      </div>
  );

  const renderTooltip = () => {
      if (!hoveredItem) return null;
      const { x, y, data } = hoveredItem;
      const isFuture = data.isFuture || (data.date && data.date > new Date());
      const style: React.CSSProperties = { left: x, top: y, transform: 'translate(-50%, -110%)' };
      return (
          <div className="fixed z-[9999] pointer-events-none animate-in fade-in zoom-in-95 duration-150" style={style}>
              <div className="bg-slate-900/95 backdrop-blur text-white p-4 rounded-2xl shadow-2xl border border-white/10 max-w-xs relative">
                  <div className="absolute bottom-[-6px] left-1/2 -translate-x-1/2 w-3 h-3 bg-slate-900 rotate-45 border-r border-b border-white/10"></div>
                  <div className="flex items-center gap-2 mb-2 border-b border-white/10 pb-2">
                      {data.type === 'SAL' && <div className="w-6 h-6 bg-amber-400 text-amber-900 rounded-full flex items-center justify-center font-black text-xs">€</div>}
                      {data.type === 'ODS' && <div className="w-6 h-6 bg-indigo-500 text-white rounded-full flex items-center justify-center font-black text-xs">!</div>}
                      {data.type === 'VARIANTE' && <div className="w-6 h-6 bg-indigo-500 text-white rounded-full flex items-center justify-center font-black text-xs"><GitBranch size={12}/></div>}
                      {data.type === 'VERBALE' && data.icon && <data.icon size={16} className="text-slate-300"/>}
                      <span className="font-bold uppercase text-xs tracking-wider text-slate-300 flex-1">{data.label || data.type}</span>
                      {isFuture && <span className="text-[9px] bg-slate-800 px-2 py-0.5 rounded border border-slate-600 text-slate-300">PREVISIONE</span>}
                  </div>
                  <div className="space-y-1">
                      {data.details && <p className="text-sm font-medium leading-tight opacity-90">{data.details}</p>}
                      <p className="text-lg font-black leading-tight mt-1">{formatDate(safeIso(data.date || data.startDate))}</p>
                      {data.startDate && (
                          <div className="text-xs text-slate-400 mt-1 pt-1 border-t border-white/5">
                              Dal {formatDate(safeIso(data.startDate))} al {formatDate(safeIso(data.endDate))}
                              <br/>
                              {data.isInfinite ? <span className="text-indigo-400 font-bold flex items-center gap-1"><InfinityIcon size={12}/> Durata Indeterminata</span> : <span className="text-emerald-400 font-bold">Durata: {data.durationDays} gg</span>}
                          </div>
                      )}
                  </div>
                  <div className="mt-2 text-[9px] text-slate-500 uppercase font-bold text-center">Clicca per i dettagli</div>
              </div>
          </div>
      );
  };

  if (!aq.dataConsegna || !ganttData) {
      return (
        <div className="bg-white rounded-[2.5rem] p-10 border-2 border-dashed border-slate-200 text-center flex flex-col items-center justify-center h-full min-h-[400px]">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4 text-slate-400"><Calendar size={32}/></div>
            <h3 className="text-lg font-bold text-slate-500 uppercase">Cronoprogramma non disponibile</h3>
            <p className="text-sm text-slate-400">Effettua la Consegna Lavori per attivare la timeline.</p>
        </div>
      );
  }

  const HEADER_HEIGHT = 40;
  const LANE_HEIGHT = 70;
  
  // --- RICH DETAILS POPUP ---
  const DetailsPopup = ({ item, onClose, onOpenDoc }: { item: PopupData, onClose: () => void, onOpenDoc: () => void }) => {
      const Icon = item.icon || FileText;
      return (
          <div className="fixed inset-0 z-[1000] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
              <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl relative animate-in zoom-in-95 border-4 border-white overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-24 bg-slate-50 border-b border-slate-100 -z-10"></div>
                  <button onClick={onClose} className="absolute top-6 right-6 p-2 bg-white hover:bg-slate-100 rounded-full transition-colors border border-slate-200 shadow-sm"><X size={20} className="text-slate-400"/></button>
                  
                  <div className="flex flex-col items-center text-center pt-4">
                      <div className={`w-24 h-24 rounded-[2rem] flex items-center justify-center mb-6 shadow-xl border-4 border-white ${item.type === 'BLOCK' ? item.colorClass : item.colorClass.replace('text-', 'bg-').replace('border-', 'ring-4 ring-')}`}>
                          <Icon size={48} className={item.type === 'BLOCK' ? 'text-white drop-shadow-md' : 'text-white'}/>
                      </div>
                      
                      <div className="mb-6">
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 bg-slate-100 px-3 py-1 rounded-full border border-slate-200 mb-3 inline-block">
                              {item.subtitle}
                          </span>
                          <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight leading-none mb-2">{item.title}</h3>
                          <div className="flex items-center justify-center gap-2 text-slate-500 font-medium text-sm">
                              <Calendar size={14}/>
                              <span>{item.dateValue}</span>
                          </div>
                      </div>
                      
                      <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 w-full mb-6 text-left">
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Dettagli</p>
                          <p className="text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line">
                              {item.description || "Nessun dettaglio disponibile."}
                          </p>
                          {item.amount !== undefined && (
                              <div className="mt-4 pt-4 border-t border-slate-200 flex justify-between items-center">
                                  <span className="text-xs font-bold text-slate-500">Importo</span>
                                  <span className="text-lg font-black text-slate-900">{formatCurrency(item.amount)}</span>
                              </div>
                          )}
                      </div>

                      <div className="flex gap-3 w-full">
                          <button onClick={onClose} className="flex-1 py-3.5 bg-slate-100 text-slate-500 font-bold rounded-xl text-xs uppercase tracking-widest hover:bg-slate-200 transition-colors">
                              Chiudi
                          </button>
                          {item.docRef && (
                              <button onClick={onOpenDoc} className="flex-[1.5] py-3.5 bg-slate-900 text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-xl hover:bg-black transition-all hover:-translate-y-1 flex items-center justify-center gap-2">
                                  <FileSearch size={16}/> {item.markerType === 'ODS' ? 'Visualizza OdS' : 'Apri Documento'}
                              </button>
                          )}
                      </div>
                  </div>
              </div>
          </div>
      );
  };

  return (
    <div className="h-full w-full flex flex-col bg-slate-900 overflow-hidden animate-in fade-in group/container">
        {renderTooltip()}
        
        {/* HEADER STATS */}
        <div className={`p-8 pb-12 text-white relative overflow-hidden shrink-0 transition-colors duration-500 ${isWorkEnded ? 'bg-emerald-950 border-b border-emerald-900' : 'bg-slate-900'}`}>
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                {isWorkEnded ? <Flag size={200}/> : <TrendingUp size={200}/>}
            </div>
            
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                <div>
                    {isWorkEnded ? (
                        <div className="animate-in slide-in-from-left-4">
                            <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest mb-2">
                                <CheckCircle2 size={12}/> Cantiere Chiuso
                            </div>
                            <h3 className="text-4xl font-black uppercase tracking-tighter text-white mb-1">Lavori Ultimati</h3>
                            <p className="text-emerald-200/60 text-sm font-medium">Timeline Definitiva di Commessa</p>
                        </div>
                    ) : (
                        <div>
                            <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400 mb-1">
                                {ganttData.stats.daysElapsed} / {ganttData.stats.isInfiniteTime ? <InfinityIcon size={20} className="inline"/> : ganttData.stats.daysTotal} gg
                            </div>
                            <h3 className="text-3xl font-black uppercase tracking-tighter mb-1">Stato Avanzamento</h3>
                            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest flex items-center gap-2"><Clock size={12}/> Analisi Temporale Commessa</p>
                        </div>
                    )}
                </div>
                
                {/* TOOLBAR ZOOM & PRINT */}
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-white/10 p-1.5 rounded-xl border border-white/10 shadow-lg backdrop-blur-md">
                        <button onClick={() => setZoom(Math.max(1, zoom - 0.5))} className="p-2 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white transition-colors"><ZoomOut size={18}/></button>
                        <span className="text-xs font-mono font-bold text-slate-200 w-12 text-center">{(zoom * 100).toFixed(0)}%</span>
                        <button onClick={() => setZoom(Math.min(20, zoom + 0.5))} className="p-2 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white transition-colors"><ZoomIn size={18}/></button>
                        <div className="w-px h-6 bg-white/10 mx-1"></div>
                        <button onClick={() => setZoom(1)} className="p-2 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white transition-colors" title="Reset"><Maximize size={16}/></button>
                    </div>
                    
                    <button 
                        onClick={handlePrintClick}
                        className="bg-white text-slate-900 px-4 py-2.5 rounded-xl font-bold text-xs uppercase flex items-center gap-2 shadow-lg hover:bg-slate-200 transition-colors"
                    >
                        <Printer size={16}/> Report
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
                <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-4 rounded-2xl">
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2 flex items-center gap-2"><PlayCircle size={10}/> Data Consegna</p>
                    <p className="text-lg font-bold text-white">{formatDate(safeIso(ganttData.start))}</p>
                </div>
                
                {isWorkEnded ? (
                    <div className="bg-emerald-500/10 backdrop-blur-sm border border-emerald-500/30 p-4 rounded-2xl">
                        <p className="text-[10px] text-emerald-400 font-black uppercase tracking-widest mb-2 flex items-center gap-2"><Flag size={10}/> Data Ultimazione</p>
                        <p className="text-lg font-bold text-white">{formatDate(aq.dataUltimazioneLavori)}</p>
                    </div>
                ) : (
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-4 rounded-2xl">
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2 flex items-center gap-2"><CheckCircle2 size={10}/> Scadenza Prevista</p>
                        <p className="text-lg font-bold text-white flex items-center gap-2">
                            {ganttData.stats.isInfiniteTime ? <><InfinityIcon size={18}/> (Proroga Tecnica)</> : formatDate(safeIso(ganttData.stats.contractEndDate))}
                        </p>
                    </div>
                )}

                {isWorkEnded ? (
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-4 rounded-2xl">
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2">Durata Effettiva</p>
                        <p className="text-2xl font-black text-emerald-400">{ganttData.stats.daysElapsed} gg</p>
                    </div>
                ) : (
                    <div className="bg-gradient-to-br from-blue-600 to-blue-800 border border-blue-500 p-4 rounded-2xl shadow-lg transform hover:-translate-y-1 transition-transform">
                        <p className="text-[10px] text-blue-200 font-black uppercase tracking-widest mb-2">Avanzamento Temporale</p>
                        <div className="flex justify-between items-end">
                            <p className="text-2xl font-black text-white">{ganttData.stats.isInfiniteTime ? '-' : `${ganttData.stats.progressPercent.toFixed(0)}%`}</p>
                            <Clock size={20} className="text-blue-300 mb-1"/>
                        </div>
                        {!ganttData.stats.isInfiniteTime && (
                            <div className="h-1 bg-blue-900/50 rounded-full mt-2 overflow-hidden"><div className="h-full bg-white rounded-full" style={{width: `${ganttData.stats.progressPercent}%`}}></div></div>
                        )}
                    </div>
                )}

                {!isWorkEnded && (
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 p-4 rounded-2xl">
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2 flex items-center gap-2"><Hourglass size={10}/> Giorni Residui</p>
                        <p className="text-2xl font-black text-white">{ganttData.stats.isInfiniteTime ? <InfinityIcon size={24}/> : ganttData.stats.daysRemaining}</p>
                    </div>
                )}
            </div>
        </div>

        {/* TIMELINE INTERATTIVA */}
        <div className="relative flex-1 overflow-hidden bg-slate-900">
            {/* LEFT STICKY ICONS */}
            <div className="absolute top-0 left-0 bottom-0 w-[40px] z-30 pointer-events-none bg-slate-900 shadow-xl border-r border-slate-800">
                <StickyIcon icon={Briefcase} top={`${HEADER_HEIGHT}px`} height={`${LANE_HEIGHT}px`} color="bg-slate-800/50 text-slate-400" />
                <StickyIcon icon={Euro} top={`${HEADER_HEIGHT + LANE_HEIGHT}px`} height={`${LANE_HEIGHT}px`} color="bg-amber-900/40 text-amber-400" />
                <StickyIcon icon={Gavel} top={`${HEADER_HEIGHT + LANE_HEIGHT * 2}px`} height={`${LANE_HEIGHT}px`} color="bg-purple-900/40 text-purple-400" />
                <StickyIcon icon={Hammer} top={`${HEADER_HEIGHT + LANE_HEIGHT * 3}px`} height={`${LANE_HEIGHT}px`} color="bg-indigo-900/40 text-indigo-400" />
            </div>

            <div 
                className="relative bg-slate-900 border-t border-slate-800 overflow-hidden cursor-grab active:cursor-grabbing select-none h-full"
                ref={scrollContainerRef}
                onWheel={handleWheel}
                onMouseDown={handleMouseDown}
                onMouseLeave={handleMouseLeave}
                onMouseUp={handleMouseUp}
                onMouseMove={handleMouseMove}
            >
                {/* HINT FOR INTERACTION */}
                <div className="absolute top-4 right-4 z-50 pointer-events-none opacity-0 group-hover/container:opacity-100 transition-opacity bg-black/60 text-white text-[10px] px-3 py-1.5 rounded-full backdrop-blur-sm flex items-center gap-2 border border-white/10">
                    <MousePointer2 size={12}/> {zoom > 1 ? 'Trascina per muoverti' : 'Usa rotellina per zoomare'}
                </div>

                <div 
                    className="relative h-full transition-all duration-75 ease-out ml-[40px]"
                    style={{ width: `${zoom * 100}%` }}
                >
                    {/* 1. GRIGLIA SFONDO & RIGHELLO MESI */}
                    <div className="absolute inset-0 z-0">
                        <div className="h-[40px] border-b border-slate-700 bg-slate-800/50 relative overflow-hidden">
                            {/* Days Grid (Zoom Level > 3) - BOTTOM HALF */}
                            {zoom > 3 && ganttData.days.map((d, idx) => (
                                <div 
                                    key={`d-${idx}`}
                                    className="absolute bottom-0 border-l border-slate-700/30 text-[9px] font-mono text-slate-500 pl-1 pb-1 flex items-end"
                                    style={{ left: `${d.left}%`, height: '20px', top: '20px' }}
                                >
                                    {d.label}
                                </div>
                            ))}

                            {/* Months Grid - TOP HALF if zoomed, FULL if not */}
                            {ganttData.months.map((m, idx) => (
                                <div 
                                    key={idx} 
                                    className="absolute border-l border-slate-700 pl-2 pt-1 whitespace-nowrap overflow-hidden text-ellipsis z-10 flex items-start text-[10px] font-bold text-slate-400 uppercase tracking-widest"
                                    style={{ 
                                        left: `${m.left}%`, 
                                        width: `${m.width}%`,
                                        height: zoom > 3 ? '20px' : '100%',
                                        top: 0,
                                        borderBottom: zoom > 3 ? '1px solid rgba(51, 65, 85, 0.5)' : 'none'
                                    }}
                                >
                                    {m.label} <span className="opacity-50 font-normal ml-1">{m.year}</span>
                                </div>
                            ))}
                        </div>
                        
                        {/* Vertical Grid Lines */}
                        {zoom > 3 && ganttData.days.map((d, idx) => (
                            <div key={`gd-${idx}`} className="absolute top-[40px] bottom-0 border-l border-slate-800/30" style={{ left: `${d.left}%` }}></div>
                        ))}
                        {ganttData.months.map((m, idx) => (
                            <div key={`gm-${idx}`} className="absolute top-[40px] bottom-0 border-l border-slate-800/50" style={{ left: `${m.left}%` }}></div>
                        ))}
                    </div>

                    {/* 2. TODAY LINE */}
                    {ganttData.markers.find(m => m.type === 'TODAY') && (
                        <div 
                            className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-40 shadow-[0_0_15px_rgba(244,63,94,0.6)]" 
                            style={{ left: `${ganttData.markers.find(m => m.type === 'TODAY')?.positionPercent}%` }}
                        >
                            <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-rose-600 text-white text-[9px] font-black px-2 py-1 rounded shadow-md whitespace-nowrap z-50">Oggi</div>
                        </div>
                    )}

                    {/* 3. LANE 1: MAIN BARS (FASI) */}
                    <div className="absolute left-0 right-0 z-10" style={{ top: `${HEADER_HEIGHT}px`, height: `${LANE_HEIGHT}px` }}>
                        <div className="h-full w-full relative flex items-center px-0">
                            {ganttData.blocks.map(block => (
                                <div 
                                    key={block.id} 
                                    onMouseEnter={(e) => handleMouseEnterItem(e, block)} 
                                    onMouseLeave={() => setHoveredItem(null)}
                                    onClick={() => handleBlockClick(block)}
                                    className={`absolute h-[60%] cursor-pointer flex items-center justify-center overflow-hidden transition-all hover:brightness-110 hover:shadow-lg rounded-md ${block.colorClass}`} 
                                    style={{ left: `${block.startPercent}%`, width: `${block.widthPercent}%` }}
                                >
                                    {block.pattern && (
                                        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #000 0, #000 1px, transparent 0, transparent 50%)', backgroundSize: '8px 8px' }}></div>
                                    )}
                                    {block.isInfinite && (
                                        <div className="absolute inset-0 flex items-center justify-center opacity-30">
                                            <InfinityIcon size={32} className="text-white"/>
                                        </div>
                                    )}
                                    {(block.widthPercent > (5 / zoom)) && (
                                        <span className={`text-[10px] font-black uppercase truncate px-2 ${block.isFuture ? 'text-emerald-300' : 'text-white drop-shadow-md'}`}>
                                            {block.label}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* 4. LANE 2: ACCOUNTING (SAL) */}
                    <div className="absolute left-0 right-0 z-20 border-t border-slate-800/50 bg-amber-900/5" style={{ top: `${HEADER_HEIGHT + LANE_HEIGHT}px`, height: `${LANE_HEIGHT}px` }}>
                        {(() => {
                            const laneMarkers = ganttData.markers.filter(m => m.lane === 'ACCOUNTING');
                            const grouped: Record<number, typeof laneMarkers> = {};
                            laneMarkers.forEach(m => {
                                const key = Math.round(m.positionPercent * 100);
                                if (!grouped[key]) grouped[key] = [];
                                grouped[key].push(m);
                            });
                            
                            return Object.values(grouped).flatMap(group => {
                                return group.map((marker, idx) => {
                                    const offset = (idx - (group.length - 1) / 2) * 20;
                                    return (
                                        <div 
                                            key={marker.id} 
                                            className="absolute top-1/2 -translate-y-1/2 cursor-pointer z-20 group/marker hover:z-50" 
                                            style={{ left: `calc(${marker.positionPercent}% + ${offset}px)`, transform: 'translate(-50%, -50%)' }} 
                                            onMouseEnter={(e) => handleMouseEnterItem(e, marker)} 
                                            onMouseLeave={() => setHoveredItem(null)}
                                            onClick={() => handleMarkerClick(marker)}
                                        >
                                            <div className="w-8 h-8 rotate-45 bg-amber-400 border-2 border-slate-900 shadow-lg shadow-black/50 rounded-lg flex items-center justify-center hover:scale-125 transition-transform hover:bg-white">
                                                <span className="-rotate-45 text-[10px] font-black text-amber-900">
                                                    {marker.number || '€'}
                                                </span>
                                            </div>
                                            <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 h-4 w-px bg-amber-500/30"></div>
                                        </div>
                                    );
                                });
                            });
                        })()}
                    </div>

                    {/* 5. LANE 3: LEGAL (VERBALI) */}
                    <div className="absolute left-0 right-0 z-20 border-t border-slate-800/50 bg-purple-900/5" style={{ top: `${HEADER_HEIGHT + LANE_HEIGHT * 2}px`, height: `${LANE_HEIGHT}px` }}>
                        {(() => {
                            const laneMarkers = ganttData.markers.filter(m => m.lane === 'LEGAL');
                            const grouped: Record<number, typeof laneMarkers> = {};
                            laneMarkers.forEach(m => {
                                const key = Math.round(m.positionPercent * 100);
                                if (!grouped[key]) grouped[key] = [];
                                grouped[key].push(m);
                            });
                            
                            return Object.values(grouped).flatMap(group => {
                                return group.map((marker, idx) => {
                                    const offset = (idx - (group.length - 1) / 2) * 20;
                                    const isFuture = marker.date > new Date(); 
                                    return (
                                        <div 
                                            key={marker.id} 
                                            className={`absolute top-1/2 -translate-y-1/2 cursor-pointer z-20 group/marker hover:z-50 ${isFuture ? 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100' : ''}`} 
                                            style={{ left: `calc(${marker.positionPercent}% + ${offset}px)`, transform: 'translate(-50%, -50%)' }} 
                                            onMouseEnter={(e) => handleMouseEnterItem(e, marker)} 
                                            onMouseLeave={() => setHoveredItem(null)}
                                            onClick={() => handleMarkerClick(marker)}
                                        >
                                            <div className={`flex items-center justify-center shadow-lg shadow-black/30 transition-transform group-hover/marker:scale-125 group-hover/marker:-translate-y-2 border-2 border-slate-800 w-8 h-8 rounded-xl ${marker.colorClass} relative`}>
                                                {marker.icon && <marker.icon size={14} className="text-white"/>}
                                                {marker.number && (
                                                    <div className="absolute -top-2 -right-2 w-4 h-4 bg-white border border-slate-200 rounded-full flex items-center justify-center text-[8px] font-black text-slate-800 shadow-sm">
                                                        {marker.number}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 w-px h-full bg-slate-700 -z-10 group-hover/marker:bg-white/50"></div>
                                        </div>
                                    ); 
                                });
                            });
                        })()}
                    </div>

                    {/* 6. LANE 4: EXECUTIVE (ODS) */}
                    <div className="absolute left-0 right-0 z-20 border-t border-slate-800/50 bg-indigo-900/5" style={{ top: `${HEADER_HEIGHT + LANE_HEIGHT * 3}px`, height: `${LANE_HEIGHT}px` }}>
                        {(() => {
                            const laneMarkers = ganttData.markers.filter(m => m.lane === 'EXECUTIVE');
                            const grouped: Record<number, typeof laneMarkers> = {};
                            laneMarkers.forEach(m => {
                                const key = Math.round(m.positionPercent * 100);
                                if (!grouped[key]) grouped[key] = [];
                                grouped[key].push(m);
                            });
                            
                            return Object.values(grouped).flatMap(group => {
                                return group.map((marker, idx) => {
                                    const offset = (idx - (group.length - 1) / 2) * 20;
                                    const isFuture = marker.date > new Date(); 
                                    return (
                                        <div 
                                            key={marker.id} 
                                            className={`absolute top-1/2 -translate-y-1/2 cursor-pointer z-20 group/marker hover:z-50 ${isFuture ? 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100' : ''}`} 
                                            style={{ left: `calc(${marker.positionPercent}% + ${offset}px)`, transform: 'translate(-50%, -50%)' }} 
                                            onMouseEnter={(e) => handleMouseEnterItem(e, marker)} 
                                            onMouseLeave={() => setHoveredItem(null)}
                                            onClick={() => handleMarkerClick(marker)}
                                        >
                                            <div className={`flex items-center justify-center shadow-lg shadow-black/30 transition-transform group-hover/marker:scale-125 group-hover/marker:-translate-y-2 border-2 border-slate-800 w-6 h-6 rounded-full ${marker.colorClass}`}>
                                                <span className="text-[9px] font-black">{marker.number || '!'}</span>
                                            </div>
                                            <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 w-px h-full bg-slate-700 -z-10 group-hover/marker:bg-white/50"></div>
                                        </div>
                                    ); 
                                });
                            });
                        })()}
                    </div>

                </div>
            </div>
        </div>

        {/* LEGEND FOOTER (Small strip at bottom) */}
        <div className="bg-slate-900 p-3 border-t border-slate-800 flex items-center justify-center gap-6 text-xs shrink-0 text-slate-400">
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-emerald-500"></div><span className="font-bold">Esecuzione</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-slate-700 repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(255,255,255,0.2)_2px,rgba(255,255,255,0.2)_4px)"></div><span className="font-bold">Sospensione</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded border-2 border-dashed border-emerald-300 bg-emerald-900/50"></div><span className="font-bold">Previsione</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rotate-45 bg-amber-400 rounded-sm"></div><span className="font-bold">SAL</span></div>
            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-indigo-500"></div><span className="font-bold">OdS</span></div>
        </div>

        {/* RICH DETAIL POPUP */}
        {selectedItem && (
            <DetailsPopup 
                item={selectedItem} 
                onClose={() => setSelectedItem(null)} 
                onOpenDoc={handleOpenDoc}
            />
        )}

        {/* DOCUMENT VIEWER/EDITOR */}
        {docToView && (
            <DocumentEditor
                title={docToView.title}
                initialContent={docToView.content}
                onClose={() => setDocToView(null)}
                onSave={() => setDocToView(null)} 
                initialStatus={StatoDocumento.EMESSO} // Read Only Mode usually
                isReport={true}
                printHeaderData={aq.stazioneAppaltante}
            />
        )}

        {/* PRINT PREVIEW MODAL */}
        {showPrintPreview && (
            <DocumentEditor
                title="Cronoprogramma Analitico"
                initialContent={printContent}
                onClose={() => setShowPrintPreview(false)}
                onSave={() => setShowPrintPreview(false)} 
                initialStatus={undefined} 
                isReport={true} 
                printHeaderData={aq.stazioneAppaltante}
            />
        )}
    </div>
  );
};

export default TempiContrattuali;
