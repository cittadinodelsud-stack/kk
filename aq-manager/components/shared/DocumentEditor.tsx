
// Fix: Added missing React import to resolve namespace and component creation errors
import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { createPortal } from 'react-dom';
import { Save, X, Printer, CheckCircle2, Bold, Italic, Underline, Strikethrough, AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Stamp, PenTool, Heading1, Type, Files, UserCircle, Table, PlusSquare, MinusSquare, Columns, Rows, Trash2, AlertTriangle, Download, FileText } from 'lucide-react';
import { StatoDocumento, StazioneAppaltante } from '../../types';

interface DocumentEditorProps {
  title: string;
  docNumber?: string;
  initialContent: string;
  initialStatus?: StatoDocumento;
  emissionDate?: string;
  onClose: () => void;
  onSave: (content: string, status?: StatoDocumento) => Promise<void> | void;
  printHeaderData?: StazioneAppaltante;
  editorName?: string;
  currentUsername?: string;
  userAssets?: { signature?: string, stamp?: string };
  isReport?: boolean;
}

interface DraggableAsset {
    id: string;
    type: 'SIG' | 'STAMP';
    src: string;
    x: number;
    y: number;
    owner: string; 
    width?: number;
    rotation?: number; 
}

const MM_TO_PX = 3.7795;
const A4_HEIGHT_MM = 297;
const A4_HEIGHT_PX = Math.ceil(A4_HEIGHT_MM * MM_TO_PX); 
const A4_WIDTH_PX = Math.ceil(210 * MM_TO_PX);
const SIG_WIDTH_PX = Math.round(60 * MM_TO_PX); // 6cm ~ 227px

const PageGuides = ({ totalHeight }: { totalHeight: number }) => {
    const pages = Math.max(1, Math.ceil(totalHeight / A4_HEIGHT_PX)) + 1; 
    return (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden no-print">
            {Array.from({ length: pages }).map((_, i) => {
                const pageTop = i * A4_HEIGHT_PX;
                if (i === 0) return null; 
                return (
                    <div key={i} style={{ position: 'absolute', top: `${pageTop}px`, left: 0, right: 0, height: '2px', zIndex: 5 }} className="flex items-center justify-center pointer-events-none">
                        <div className="w-full border-b-2 border-dashed border-slate-300"></div>
                        <div className="absolute bg-slate-200 text-slate-500 text-[9px] font-bold px-3 py-0.5 rounded-full uppercase tracking-widest shadow-sm border border-slate-300">
                            Fine Pagina {i}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const PageSideLabels = ({ totalHeight }: { totalHeight: number }) => {
    const pages = Math.max(1, Math.ceil(totalHeight / A4_HEIGHT_PX));
    return (
        <div className="absolute inset-0 pointer-events-none z-50">
            {Array.from({ length: pages }).map((_, i) => {
                const pageTop = i * A4_HEIGHT_PX;
                return (
                    <div key={i} style={{ position: 'absolute', top: `${pageTop}px`, right: '-40px' }} className="pt-2 no-print hidden md:block">
                        <div className="bg-slate-200 text-slate-500 text-[9px] font-black px-2 py-1 rounded-r-md shadow-sm border-l-4 border-l-white opacity-60 uppercase tracking-widest writing-vertical-lr">
                            Pag. {i + 1}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

// --- DYNAMIC HEADER COMPONENT FOR PRINTING ---
const DynamicPrintHeader = React.forwardRef<HTMLDivElement, { config: StazioneAppaltante | undefined }>(({ config }, ref) => {
    if (!config) return null;
    const { logoUrl, ente, headerConfig } = config;
    const align = headerConfig?.allineamento || 'center';
    const isBold = headerConfig?.grassetto ?? true;
    const logoSize = headerConfig?.dimensioneLogo || 80;
    
    const fontSizePt = 11; // Standard size for header text

    const renderEnteText = (text: string) => {
        if (!text) return 'ENTE APPALTANTE';
        return text.split('\n').map((line, idx) => {
            const bold = line.trim().startsWith('*') && line.trim().endsWith('*');
            const clean = bold ? line.replace(/\*/g, '') : line;
            return <div key={idx} style={{ fontWeight: bold ? '900' : 'normal' }}>{clean}</div>;
        });
    };

    return (
        <div ref={ref} className="print-header-dynamic w-full" style={{ textAlign: align, borderBottom: 'none' }}>
            <div className="header-content-wrapper">
                {logoUrl && (
                    <img 
                        src={logoUrl} 
                        alt="Logo" 
                        style={{ height: `${logoSize}px`, maxHeight: '35mm', width: 'auto', display: 'inline-block', marginBottom: '2px' }}
                    />
                )}
                <div style={{ 
                    fontFamily: '"Times New Roman", Times, serif', 
                    fontSize: `${fontSizePt}pt`, 
                    fontWeight: isBold ? 'bold' : 'normal',
                    textTransform: 'uppercase',
                    lineHeight: 1.1,
                    whiteSpace: 'pre-wrap',
                    overflow: 'hidden',
                    maxHeight: '15mm' // Limit text height
                }}>
                    {renderEnteText(ente)}
                </div>
            </div>
        </div>
    );
});

const EditorLayer = React.forwardRef<HTMLDivElement, { initialHtml: string, isEditable: boolean, onInput: () => void }>(({ initialHtml, isEditable, onInput }, ref) => {
    const divRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!ref) return;
        if (typeof ref === 'function') { ref(divRef.current); } 
        else { (ref as any).current = divRef.current; }
    }, [ref]);
    useEffect(() => {
        if (divRef.current && initialHtml) {
            if (divRef.current.innerHTML !== initialHtml) {
                divRef.current.innerHTML = initialHtml;
            }
        }
    }, []);
    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, text);
    };
    return (
        <div ref={divRef} contentEditable={isEditable} onInput={onInput} onPaste={handlePaste} className={`editor-content-layer outline-none min-h-[${A4_HEIGHT_PX}px] text-justify text-black leading-snug relative z-10 ${!isEditable ? 'cursor-default' : 'cursor-text'}`} style={{ fontSize: '11pt', fontFamily: '"Times New Roman", Times, serif' }} suppressContentEditableWarning={true} spellCheck={false} />
    );
});
const MemoizedEditorLayer = memo(EditorLayer);

const ToolbarBtn = ({ cmd, arg, icon: Icon, title, onFormat }: { cmd?: string, arg?: string, icon: any, title: string, onFormat: (c: string, a?: string) => void }) => (
    <button onMouseDown={(e) => { e.preventDefault(); if(cmd) onFormat(cmd, arg); }} className="p-2.5 md:p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-indigo-600 transition-all active:scale-95" title={title}>
        <Icon size={18}/>
    </button>
);

const DocumentEditor: React.FC<DocumentEditorProps> = ({ title, docNumber, initialContent, initialStatus = StatoDocumento.BOZZA, emissionDate, onClose, onSave, printHeaderData, editorName, currentUsername, userAssets, isReport = false }) => {
  const [showConfirmEmission, setShowConfirmEmission] = useState(false);
  const [showConfirmDraft, setShowConfirmDraft] = useState(false); 
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [showEditWarning, setShowEditWarning] = useState(false);
  const [missingAssetType, setMissingAssetType] = useState<'SIG' | 'STAMP' | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [contentHeight, setContentHeight] = useState(A4_HEIGHT_PX); 
  const [scale, setScale] = useState(1);
  
  const [assets, setAssets] = useState<DraggableAsset[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  
  const containerRef = useRef<HTMLDivElement>(null); 
  const editorRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  
  const isAlreadyEmitted = initialStatus === StatoDocumento.EMESSO;
  const [isViewOnly, setIsViewOnly] = useState(isAlreadyEmitted);

  const parseInitialContent = (html: string) => {
      if (!html) return { cleanHtml: '', initialAssets: [] };
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = html;
      let content = html;
      content = content.replace(/<ai_notes>[\s\S]*?<\/ai_notes>/g, '');
      content = content.replace(/```html/g, '').replace(/```/g, '');
      const container = tempDiv.querySelector('.burned-assets-container');
      const loadedAssets: DraggableAsset[] = [];
      if (container) {
          const imgs = container.querySelectorAll('img');
          imgs.forEach((img, idx) => {
              const src = img.getAttribute('src') || '';
              const owner = img.getAttribute('data-owner') || 'unknown';
              const id = img.getAttribute('data-id') || `restored-${idx}-${Date.now()}`;
              const type = (img.getAttribute('data-type') as 'SIG' | 'STAMP') || 'SIG';
              const x = parseInt(img.getAttribute('data-x') || '0') || parseInt(img.style.left) || 0;
              const y = parseInt(img.getAttribute('data-y') || '0') || parseInt(img.style.top) || 0;
              const w = parseInt(img.style.width) || (type === 'SIG' ? SIG_WIDTH_PX : 120);
              const r = parseFloat(img.getAttribute('data-rotation') || '0'); 
              
              if (src) loadedAssets.push({ id, type, src, x, y, owner, width: w, rotation: r });
          });
          container.remove();
      }
      return { cleanHtml: tempDiv.innerHTML, initialAssets: loadedAssets };
  };

  const { cleanHtml: initialCleanHtml, initialAssets } = useRef(parseInitialContent(initialContent)).current;
  
  useEffect(() => { if (initialAssets.length > 0) setAssets(initialAssets); }, []);

  useEffect(() => {
      const updateDimensions = () => {
          if (editorRef.current) {
              const currentH = editorRef.current.scrollHeight;
              setContentHeight(Math.max(currentH, A4_HEIGHT_PX)); 
          }
          if (containerRef.current) {
              const containerWidth = containerRef.current.offsetWidth;
              const targetWidth = A4_WIDTH_PX + (window.innerWidth < 768 ? 40 : 160); 
              if (containerWidth < targetWidth) {
                  setScale(Math.max(0.4, (containerWidth - (window.innerWidth < 768 ? 20 : 80)) / A4_WIDTH_PX));
              } else {
                  setScale(1);
              }
          }
      };
      updateDimensions();
      window.addEventListener('resize', updateDimensions);
      const observer = new ResizeObserver(updateDimensions);
      if (editorRef.current) observer.observe(editorRef.current);
      return () => {
          window.removeEventListener('resize', updateDimensions);
          observer.disconnect();
      };
  }, []);

  const handleInput = useCallback(() => {
      setIsDirty(true);
      setAssets(prev => {
          if (prev.length > 0) {
              return [];
          }
          return prev;
      });
  }, []);

  const handlePrint = () => setTimeout(() => window.print(), 100);

  const executeSave = async (status: StatoDocumento) => {
      if (!editorRef.current) return;
      setIsSaving(true);
      let contentToSave = editorRef.current.innerHTML;
      if (assets.length > 0) {
          let assetsHtml = '<div class="burned-assets-container" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden; z-index: 50;">';
          assets.forEach(asset => {
              const w = asset.width || (asset.type === 'SIG' ? SIG_WIDTH_PX : 120);
              const rot = asset.rotation || 0;
              assetsHtml += `<img src="${asset.src}" data-owner="${asset.owner}" data-id="${asset.id}" data-type="${asset.type}" data-x="${asset.x}" data-y="${asset.y}" data-rotation="${rot}" style="position: absolute; left: ${asset.x}px; top: ${asset.y}px; width: ${w}px; transform: rotate(${rot}deg);" alt="Asset" />`;
          });
          assetsHtml += '</div>';
          contentToSave = `<div style="position: relative; width: 100%; min-height: 100%;">${contentToSave}${assetsHtml}</div>`;
      }
      try {
          await onSave(contentToSave, status);
          setIsDirty(false); setShowConfirmEmission(false); setShowConfirmDraft(false); setShowCloseConfirm(false);
      } catch (error) {
          console.error("Error saving document:", error);
      } finally {
          setIsSaving(false);
      }
  };

  const exportToWord = () => {
      if (!editorRef.current) return;
      
      const headerHtml = headerRef.current ? headerRef.current.outerHTML : '';
      let contentHtml = editorRef.current.innerHTML;
      
      if (assets.length > 0) {
          let assetsHtml = '<div style="position: relative;">';
          assets.forEach(asset => {
              const w = asset.width || (asset.type === 'SIG' ? SIG_WIDTH_PX : 120);
              const rot = asset.rotation || 0;
              assetsHtml += `<img src="${asset.src}" style="position: absolute; left: ${asset.x}px; top: ${asset.y}px; width: ${w}px; transform: rotate(${rot}deg);" alt="Asset" />`;
          });
          assetsHtml += '</div>';
          contentHtml = `<div style="position: relative;">${contentHtml}${assetsHtml}</div>`;
      }

      const html = `
          <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
          <head><meta charset='utf-8'><title>${title}</title></head>
          <body>
              ${headerHtml}
              <br/>
              ${contentHtml}
          </body>
          </html>
      `;
      
      const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title}.doc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShowExportMenu(false);
  };

  const exportToExcel = () => {
      if (!editorRef.current) return;
      
      let contentHtml = editorRef.current.innerHTML;
      
      if (assets.length > 0) {
          let assetsHtml = '<div style="position: relative;">';
          assets.forEach(asset => {
              const w = asset.width || (asset.type === 'SIG' ? SIG_WIDTH_PX : 120);
              const rot = asset.rotation || 0;
              assetsHtml += `<img src="${asset.src}" style="position: absolute; left: ${asset.x}px; top: ${asset.y}px; width: ${w}px; transform: rotate(${rot}deg);" alt="Asset" />`;
          });
          assetsHtml += '</div>';
          contentHtml = `<div style="position: relative;">${contentHtml}${assetsHtml}</div>`;
      }

      const html = `
          <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
          <head><meta charset='utf-8'><title>${title}</title></head>
          <body>
              ${contentHtml}
          </body>
          </html>
      `;
      
      const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title}.xls`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShowExportMenu(false);
  };

  const formatText = (cmd: string, arg?: string) => { 
      document.execCommand(cmd, false, arg); 
      if (editorRef.current) editorRef.current.focus();
  };

  const insertTable = () => {
      const tableHtml = `
        <table style="width: 100%; border-collapse: collapse; margin: 12px 0; border: 1px solid #000;">
            <tbody>
                <tr>
                    <td style="border: 1px solid #000; padding: 2px 4px;">&nbsp;</td>
                    <td style="border: 1px solid #000; padding: 2px 4px;">&nbsp;</td>
                    <td style="border: 1px solid #000; padding: 2px 4px;">&nbsp;</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #000; padding: 2px 4px;">&nbsp;</td>
                    <td style="border: 1px solid #000; padding: 2px 4px;">&nbsp;</td>
                    <td style="border: 1px solid #000; padding: 2px 4px;">&nbsp;</td>
                </tr>
            </tbody>
        </table><p><br/></p>
      `;
      document.execCommand('insertHTML', false, tableHtml);
  };

  const getActiveTableElement = (): { table: HTMLTableElement, row: HTMLTableRowElement, cell: HTMLTableCellElement } | null => {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) return null;
      let node = selection.anchorNode as Node | null;
      while (node && node !== editorRef.current) {
          if (node.nodeName === 'TD' || node.nodeName === 'TH') {
              const cell = node as HTMLTableCellElement;
              const row = cell.parentElement as HTMLTableRowElement;
              const table = row.parentElement?.parentElement as HTMLTableElement; 
              return { table, row, cell };
          }
          node = node.parentNode;
      }
      return null;
  };

  const tableAction = (action: 'ADD_ROW' | 'ADD_COL' | 'DEL_ROW' | 'DEL_COL') => {
      const active = getActiveTableElement();
      if (!active) return;
      const { table, row, cell } = active;

      if (action === 'ADD_ROW') {
          const newRow = table.insertRow(row.rowIndex + 1);
          for (let i = 0; i < row.cells.length; i++) {
              const newCell = newRow.insertCell(i);
              newCell.style.border = '1px solid #000';
              newCell.style.padding = '2px 4px';
              newCell.innerHTML = '&nbsp;';
          }
      } else if (action === 'ADD_COL') {
          const cellIndex = cell.cellIndex;
          for (let i = 0; i < table.rows.length; i++) {
              const newCell = table.rows[i].insertCell(cellIndex + 1);
              newCell.style.border = '1px solid #000';
              newCell.style.padding = '2px 4px';
              newCell.innerHTML = '&nbsp;';
          }
      } else if (action === 'DEL_ROW') {
          table.deleteRow(row.rowIndex);
          if (table.rows.length === 0) table.remove();
      } else if (action === 'DEL_COL') {
          const cellIndex = cell.cellIndex;
          for (let i = 0; i < table.rows.length; i++) {
              table.rows[i].deleteCell(cellIndex);
          }
          if (table.rows[0]?.cells.length === 0) table.remove();
      }
      setIsDirty(true);
  };

  const handleAssetClick = (type: 'SIG' | 'STAMP') => {
      const assetSrc = type === 'SIG' ? userAssets?.signature : userAssets?.stamp;
      if (!assetSrc) {
          setMissingAssetType(type);
          return;
      }
      handleAddAsset(type, assetSrc);
  };

  const handleAddAsset = (type: 'SIG' | 'STAMP', src: string) => {
      const scrollTop = containerRef.current?.scrollTop || 0;
      const width = type === 'SIG' ? SIG_WIDTH_PX : 120;
      const xPos = type === 'SIG' ? 100 : 500; 
      const rotation = type === 'STAMP' ? (Math.random() * 30 - 15) : 0;

      const newAsset: DraggableAsset = { 
          id: `${type}-${Date.now()}`, 
          type, 
          src, 
          x: xPos, 
          y: scrollTop + 300, 
          owner: currentUsername || 'unknown', 
          width: width,
          rotation 
      };
      setAssets(prev => [...prev, newAsset]);
      setIsDirty(true);
  };

  const startDrag = (id: string, e: React.MouseEvent | React.TouchEvent) => {
      const asset = assets.find(a => a.id === id);
      if (!asset || asset.owner !== currentUsername) return;
      setDraggingId(id);
  };

  const onMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
      if (!draggingId || !containerRef.current) return;
      const movementX = 'movementX' in e ? (e as any).movementX : 0;
      const movementY = 'movementY' in e ? (e as any).movementY : 0;
      setAssets(prev => prev.map(a => a.id === draggingId ? { ...a, x: a.x + (movementX / scale), y: a.y + (movementY / scale) } : a));
  };

  const totalPages = Math.max(1, Math.ceil(contentHeight / A4_HEIGHT_PX));

  return createPortal(
    <div className="fixed inset-0 bg-slate-100 z-[9999] flex flex-col font-sans h-screen w-screen overflow-hidden animate-in fade-in duration-300 editor-portal-root">
      
      <style>{`
        .sheet-container {
            background: white;
            width: 210mm; 
            margin: 40px auto;
            padding: 20mm;
            box-shadow: 0 20px 40px -10px rgba(0,0,0,0.1);
            position: relative;
            transform-origin: top center;
            transition: transform 0.2s ease-out;
        }
        @media (max-width: 768px) {
            .sheet-container { margin: 20px auto; padding: 10mm; }
        }
        
        /* DYNAMIC HEADER - Visible ONLY in print */
        .print-header-dynamic {
            visibility: hidden;
            position: absolute;
            top: 0;
            left: 0;
            width: 210mm;
            pointer-events: none;
        }

        .editor-content-layer {
            font-family: "Times New Roman", Times, serif !important;
            font-size: 11pt !important;
            line-height: 1.35 !important;
            color: #000;
        }
        .editor-content-layer ul { list-style-type: disc !important; padding-left: 40px !important; margin-bottom: 12px !important; }
        .editor-content-layer ol { list-style-type: decimal !important; padding-left: 40px !important; margin-bottom: 12px !important; }
        
        .editor-content-layer h1 { 
            font-family: Arial, sans-serif !important;
            font-size: 12pt !important;
            text-align: center; /* Default center, but allows override */
            text-transform: uppercase !important; 
            margin-top: 24px !important; 
            margin-bottom: 12px !important; 
            font-weight: bold !important; 
        }
        
        .editor-content-layer p { margin-bottom: 12px !important; }
        
        .editor-content-layer table { width: 100%; border-collapse: collapse; margin: 12px 0; border: 1px solid #000; }
        .editor-content-layer td, .editor-content-layer th { border: 1px solid #000; padding: 2px 4px !important; line-height: 1.1 !important; }

        .asset-overlay { position: absolute; z-index: 50; border: 1px dashed transparent; transition: border 0.2s; }
        .asset-overlay.is-owner { cursor: move; }
        .asset-overlay.is-owner:hover { border-color: #6366f1; background: rgba(99, 102, 241, 0.05); }
        
        .print-footer-fixed {
            display: none; 
        }

        @media print {
            /* 
               LAYOUT STAMPA FISSO:
               Header: 50mm (5cm)
               Footer: 30mm (3cm)
               Gap: 5mm (0.5cm)
               
               Margine Pagina Top: 50mm + 5mm = 55mm
               Margine Pagina Bottom: 30mm + 5mm = 35mm
               
               Calcolo Offset per Sincronizzazione:
               Il foglio a video ha padding 20mm.
               Il testo inizia a 20mm (relativo al contenitore).
               
               In stampa, il contenitore inizia a 0 (relativo all'area stampabile).
               L'area stampabile inizia a 55mm dal bordo (margin-top).
               Se mantengo padding 20mm, il testo inizia a 55 + 20 = 75mm.
               
               L'utente vuole il testo a 5.5cm (55mm) esatti dal bordo pagina.
               Quindi il margine pagina deve essere: 55mm - 20mm = 35mm.
               
               Margin Top: 35mm
               Margin Bottom: 15mm (35mm - 20mm)
            */
            @page { 
                size: A4; 
                margin: 10mm 0; 
            }

            html, body { 
                width: 210mm !important; 
                height: 297mm !important; 
                overflow: visible !important; 
                background: white !important;
            }

            body > *:not(.editor-portal-root) {
                display: none !important;
            }

            .editor-portal-root {
                position: absolute !important;
                top: 0 !important;
                left: 0 !important;
                width: 100% !important; 
                height: auto !important;
                z-index: 9999 !important;
                background: white !important;
                overflow: visible !important;
                display: block !important;
                padding: 0 !important;
            }

            .editor-viewport {
                position: static !important;
                overflow: visible !important;
                height: auto !important;
                width: 100% !important;
                display: block !important;
                padding: 0 !important;
                background: white !important;
            }

            .sheet-container { 
                width: 100% !important; 
                max-width: none !important;
                margin: 0 !important; 
                padding: 0 20mm !important; /* Rimosso padding top/bottom per usare thead/tfoot */
                box-shadow: none !important; 
                transform: none !important;
                border: none !important;
                position: relative !important;
                overflow: visible !important;
            }
            
            /* HEADER FISSO 50MM */
            .print-header-dynamic { 
                visibility: visible !important;
                display: flex !important; 
                flex-direction: column;
                justify-content: center;
                align-items: center;
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                height: 50mm !important;
                background: white;
                z-index: 2000;
                overflow: hidden;
            }
            
            .header-content-wrapper {
                max-height: 100%;
                width: 100%;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 0 15mm;
            }

            /* FOOTER FISSO 30MM */
            .print-footer-fixed { 
                position: fixed; 
                bottom: 0; 
                left: 0; 
                right: 0; 
                height: 30mm !important; 
                display: flex !important; 
                align-items: center; 
                justify-content: space-between; 
                padding: 0 15mm; 
                font-size: 9pt; 
                z-index: 1000; 
                background: white; 
                border-top: 1px solid #eee; 
                color: #555;
            }

            .editor-content-layer {
                margin: 0 !important; 
            }

            .no-print, .toolbar, .assets-ui, ::-webkit-scrollbar { display: none !important; }
            .asset-overlay { 
                border: none !important; 
                background: transparent !important; 
                margin-top: 35mm !important; /* Compensa la differenza tra thead (55mm) e padding originale (20mm) */
            }
        }
      `}</style>

      {/* TOOLBAR RESPONSIVA */}
      <div className="bg-white border-b border-slate-200 flex flex-col no-print z-50 shadow-sm shrink-0">
          <div className="h-14 md:h-16 flex items-center justify-between px-4 md:px-6">
              <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
                  <button onClick={() => isDirty ? setShowCloseConfirm(true) : onClose()} className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-500"><X size={20}/></button>
                  <div className="truncate">
                      <h1 className="text-sm md:text-base font-black text-slate-800 truncate">{title}</h1>
                      <div className="flex items-center gap-2">
                          <div className={`w-1.5 h-1.5 rounded-full ${isAlreadyEmitted ? 'bg-emerald-500' : (isDirty ? 'bg-amber-500' : 'bg-slate-300')}`}></div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{isAlreadyEmitted ? 'Emesso' : (isDirty ? 'Da salvare' : 'Salvato')}</span>
                      </div>
                  </div>
              </div>
              <div className="flex items-center gap-2">
                  <div className="relative">
                      <button onClick={() => setShowExportMenu(!showExportMenu)} className="p-2 text-slate-500 hover:bg-slate-50 rounded-xl" title="Esporta">
                          <Download size={20}/>
                      </button>
                      {showExportMenu && (
                          <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-[100]">
                              <button onClick={exportToWord} className="w-full text-left px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors">
                                  <FileText size={16} className="text-blue-600"/>
                                  Esporta in Word
                              </button>
                              <button onClick={exportToExcel} className="w-full text-left px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors border-t border-slate-50">
                                  <Table size={16} className="text-emerald-600"/>
                                  Esporta in Excel
                              </button>
                          </div>
                      )}
                  </div>
                  <button onClick={handlePrint} className="p-2 text-slate-500 hover:bg-slate-50 rounded-xl" title="Stampa"><Printer size={20}/></button>
                  {!isReport && (
                      <div className="flex items-center gap-1 md:gap-2">
                          {!isAlreadyEmitted ? (
                              <>
                                <button onClick={() => setShowConfirmDraft(true)} className="px-3 py-1.5 text-slate-600 font-bold text-[10px] md:text-xs uppercase hover:bg-slate-50 rounded-lg">Bozza</button>
                                <button onClick={() => setShowConfirmEmission(true)} className="px-3 md:px-4 py-1.5 bg-emerald-500 text-white font-black text-[10px] md:text-xs uppercase rounded-lg hover:bg-emerald-600 shadow-md flex items-center gap-1.5">
                                    <CheckCircle2 size={14}/> <span className="hidden sm:inline">Emetti</span>
                                </button>
                              </>
                          ) : (
                              isViewOnly ? (
                                  <button 
                                      onClick={() => setShowEditWarning(true)} 
                                      className="px-3 md:px-4 py-1.5 font-black text-[10px] md:text-xs uppercase rounded-lg shadow-md flex items-center gap-1.5 transition-all bg-amber-500 text-white hover:bg-amber-600"
                                  >
                                      <PenTool size={14}/> <span className="hidden sm:inline">Modifica Documento</span>
                                  </button>
                              ) : (
                                  <button 
                                      onClick={() => executeSave(StatoDocumento.EMESSO)} 
                                      disabled={!isDirty}
                                      className={`px-3 md:px-4 py-1.5 font-black text-[10px] md:text-xs uppercase rounded-lg shadow-md flex items-center gap-1.5 transition-all ${isDirty ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none'}`}
                                  >
                                      <Save size={14}/> <span className="hidden sm:inline">Salva Modifiche</span>
                                  </button>
                              )
                          )}
                      </div>
                  )}
              </div>
          </div>

          {!isViewOnly && (
              <div className="h-12 border-t border-slate-100 flex items-center bg-slate-50/50 px-2 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-0.5 shrink-0 px-2 border-r border-slate-200 mr-2">
                      <button onMouseDown={(e) => { e.preventDefault(); formatText('formatBlock', 'h1'); }} className="p-2 rounded-lg hover:bg-white text-slate-600 font-black text-[10px] flex items-center gap-1 uppercase transition-all"><Heading1 size={16}/></button>
                      <button onMouseDown={(e) => { e.preventDefault(); formatText('formatBlock', 'p'); }} className="p-2 rounded-lg hover:bg-white text-slate-600 font-medium text-[10px] flex items-center gap-1 uppercase transition-all"><Type size={16}/></button>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0 px-2 border-r border-slate-200 mr-2">
                      <ToolbarBtn cmd="bold" icon={Bold} title="G" onFormat={formatText}/>
                      <ToolbarBtn cmd="italic" icon={Italic} title="C" onFormat={formatText}/>
                      <ToolbarBtn cmd="underline" icon={Underline} title="S" onFormat={formatText}/>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0 px-2 border-r border-slate-200 mr-2">
                      <ToolbarBtn cmd="justifyLeft" icon={AlignLeft} title="L" onFormat={formatText}/>
                      <ToolbarBtn cmd="justifyCenter" icon={AlignCenter} title="C" onFormat={formatText}/>
                      <ToolbarBtn cmd="justifyRight" icon={AlignRight} title="R" onFormat={formatText}/>
                      <ToolbarBtn cmd="justifyFull" icon={AlignJustify} title="J" onFormat={formatText}/>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0 px-2 border-r border-slate-200 mr-2">
                      <ToolbarBtn cmd="insertUnorderedList" icon={List} title="List" onFormat={formatText}/>
                      <ToolbarBtn cmd="insertOrderedList" icon={ListOrdered} title="Num" onFormat={formatText}/>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0 px-2">
                      <button onMouseDown={(e) => { e.preventDefault(); insertTable(); }} className="p-2 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-600 transition-all" title="Inserisci Tabella">
                          <Table size={18}/>
                      </button>
                      <button onMouseDown={(e) => { e.preventDefault(); tableAction('ADD_ROW'); }} className="p-2 rounded-lg hover:bg-white text-slate-500 hover:text-emerald-600 transition-all" title="Aggiungi Riga">
                          <Rows size={18}/>
                      </button>
                      <button onMouseDown={(e) => { e.preventDefault(); tableAction('ADD_COL'); }} className="p-2 rounded-lg hover:bg-white text-slate-500 hover:text-emerald-600 transition-all" title="Aggiungi Colonna">
                          <Columns size={18}/>
                      </button>
                      <button onMouseDown={(e) => { e.preventDefault(); tableAction('DEL_ROW'); }} className="p-2 rounded-lg hover:bg-white text-slate-400 hover:text-red-500 transition-all" title="Elimina Riga">
                          <MinusSquare size={18}/>
                      </button>
                      <button onMouseDown={(e) => { e.preventDefault(); tableAction('DEL_COL'); }} className="p-2 rounded-lg hover:bg-white text-slate-400 hover:text-red-500 transition-all" title="Elimina Colonna">
                          <Trash2 size={18}/>
                      </button>
                  </div>
              </div>
          )}
      </div>

      <div ref={containerRef} className="editor-viewport flex-1 overflow-auto relative cursor-text bg-slate-100 pb-20 scroll-smooth" onMouseMove={onMouseMove} onMouseUp={() => setDraggingId(null)} onTouchMove={onMouseMove} onTouchEnd={() => setDraggingId(null)}>
          <div className="sheet-container" style={{ transform: `scale(${scale})` }}>
              <PageGuides totalHeight={contentHeight} />
              <PageSideLabels totalHeight={contentHeight} />
              
              {printHeaderData && (
                  <DynamicPrintHeader ref={headerRef} config={printHeaderData} />
              )}

              {/* FIXED PRINT FOOTER (ONLY VISIBLE ON PRINT) */}
              <div className="print-footer-fixed">
                  <div>
                      <span className="font-bold">{title}</span> 
                      {docNumber && <span className="ml-2">| {docNumber}</span>}
                  </div>
              </div>

              <table className="w-full border-none m-0 p-0" style={{ borderSpacing: 0 }}>
                  <thead className="hidden print:table-header-group border-none">
                      <tr><td className="border-none p-0 m-0">
                          <div style={{ height: '55mm' }}></div>
                      </td></tr>
                  </thead>
                  <tbody className="border-none">
                      <tr><td className="border-none p-0 m-0 align-top">
                          <MemoizedEditorLayer ref={editorRef} initialHtml={initialCleanHtml} isEditable={!isViewOnly} onInput={handleInput} />
                      </td></tr>
                  </tbody>
                  <tfoot className="hidden print:table-footer-group border-none">
                      <tr><td className="border-none p-0 m-0">
                          <div style={{ height: '35mm' }}></div>
                      </td></tr>
                  </tfoot>
              </table>

              {assets.map(asset => (
                  <div 
                    key={asset.id} 
                    className={`asset-overlay group ${asset.owner === currentUsername && !isViewOnly ? 'is-owner' : 'not-owner'}`} 
                    style={{ 
                        left: asset.x, 
                        top: asset.y, 
                        width: (asset.width || (asset.type === 'SIG' ? SIG_WIDTH_PX : 120)) + 'px',
                        transform: `rotate(${asset.rotation || 0}deg)` 
                    }} 
                    onMouseDown={(e) => !isViewOnly && startDrag(asset.id, e)} 
                    onTouchStart={(e) => !isViewOnly && startDrag(asset.id, e as any)}
                  >
                      <img src={asset.src} className="w-full h-auto pointer-events-none mix-blend-multiply" alt="Asset"/>
                      {asset.owner === currentUsername && !isViewOnly && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); setAssets(prev => prev.filter(a => a.id !== asset.id)); setIsDirty(true); }} 
                            className="absolute -top-3 -right-3 bg-white text-red-500 rounded-full p-1 opacity-0 group-hover:opacity-100 shadow-md border border-slate-100 no-print z-50 transform -rotate-0"
                            style={{ transform: `rotate(${-(asset.rotation || 0)}deg)` }} 
                          >
                              <X size={12}/>
                          </button>
                      )}
                  </div>
              ))}
          </div>
      </div>

      {!isReport && !isViewOnly && (
          <div className="fixed right-4 top-1/2 -translate-y-1/2 flex flex-col gap-4 z-[60] no-print assets-ui">
              <button 
                  onClick={() => handleAssetClick('SIG')} 
                  className="w-12 h-12 bg-white border border-slate-200 text-indigo-600 rounded-full shadow-lg flex items-center justify-center hover:bg-indigo-50 hover:scale-110 transition-all hover:border-indigo-300"
                  title="Inserisci Firma"
              >
                  <PenTool size={20}/>
              </button>
              <button 
                  onClick={() => handleAssetClick('STAMP')} 
                  className="w-12 h-12 bg-white border border-slate-200 text-amber-600 rounded-full shadow-lg flex items-center justify-center hover:bg-amber-50 hover:scale-110 transition-all hover:border-amber-300"
                  title="Inserisci Timbro"
              >
                  <Stamp size={20}/>
              </button>
          </div>
      )}

      <div className="bg-white border-t border-slate-200 h-8 flex justify-between items-center px-4 text-[10px] font-bold text-slate-400 no-print shrink-0">
          <div className="flex items-center gap-2"><Files size={12}/> <span>Pagine: {totalPages}</span></div>
          <div className="flex items-center gap-2"><UserCircle size={12}/> <span className="truncate max-w-[100px]">{editorName || currentUsername}</span></div>
      </div>

      {missingAssetType && (
          <div className="fixed inset-0 bg-slate-900/50 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl text-center">
                  <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg">
                      {missingAssetType === 'SIG' ? <PenTool size={32}/> : <Stamp size={32}/>}
                  </div>
                  <h3 className="text-xl font-black text-slate-800 mb-2">
                      {missingAssetType === 'SIG' ? 'Firma non trovata' : 'Timbro non trovato'}
                  </h3>
                  <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                      Non hai ancora configurato la tua immagine {missingAssetType === 'SIG' ? 'della firma' : 'del timbro'}.
                      <br/><br/>
                      Vai nelle <strong>Impostazioni Profilo</strong> (icona utente in dashboard) per caricarla o disegnarla.
                  </p>
                  <button onClick={() => setMissingAssetType(null)} className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg">
                      Ho Capito
                  </button>
              </div>
          </div>
      )}

      {/* SAVING INDICATOR */}
      {isSaving && (
          <div className="fixed bottom-0 left-0 right-0 z-[10000] bg-indigo-600 text-white p-3 flex items-center justify-center gap-3 shadow-[0_-10px_40px_-15px_rgba(79,70,229,0.5)] animate-in slide-in-from-bottom-full">
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span className="font-bold text-sm tracking-wide">Salvataggio in corso...</span>
          </div>
      )}

      {showConfirmDraft && (
          <div className="fixed inset-0 bg-slate-900/50 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl text-center">
                  <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg"><Save size={32}/></div>
                  <h3 className="text-xl font-black text-slate-800 mb-2">Salva Bozza</h3>
                  <p className="text-sm text-slate-500 mb-6">Il documento verrà salvato come bozza modificabile.</p>
                  <div className="flex gap-3"><button onClick={() => setShowConfirmDraft(false)} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl">Annulla</button><button onClick={() => executeSave(StatoDocumento.BOZZA)} className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl shadow-lg">Salva</button></div>
              </div>
          </div>
      )}

      {showConfirmEmission && (
          <div className="fixed inset-0 bg-slate-900/50 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl text-center">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg"><CheckCircle2 size={32}/></div>
                  <h3 className="text-xl font-black text-slate-800 mb-2">Conferma Emissione</h3>
                  <p className="text-sm text-slate-500 mb-6">Il documento verrà emesso e protocollato ufficialmente.</p>
                  <div className="flex gap-3"><button onClick={() => setShowConfirmEmission(false)} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl">Annulla</button><button onClick={() => executeSave(StatoDocumento.EMESSO)} className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg">Conferma</button></div>
              </div>
          </div>
      )}

      {showEditWarning && (
          <div className="fixed inset-0 bg-slate-900/50 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl text-center">
                  <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg"><AlertTriangle size={32}/></div>
                  <h3 className="text-xl font-black text-slate-800 mb-2">Attenzione</h3>
                  <p className="text-sm text-slate-500 mb-6">Stai per modificare un documento già <strong>Emesso</strong>. Le modifiche potrebbero alterare un atto ufficiale. Sei sicuro di voler procedere?</p>
                  <div className="flex gap-3">
                      <button onClick={() => setShowEditWarning(false)} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl">Annulla</button>
                      <button onClick={() => { setIsViewOnly(false); setShowEditWarning(false); }} className="flex-1 py-3 bg-amber-500 text-white font-bold rounded-xl shadow-lg hover:bg-amber-600">Procedi</button>
                  </div>
              </div>
          </div>
      )}

      {showCloseConfirm && (
          <div className="fixed inset-0 bg-slate-900/50 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl text-center">
                  <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg"><AlertTriangle size={32}/></div>
                  <h3 className="text-xl font-black text-slate-800 mb-2">Uscire senza salvare?</h3>
                  <p className="text-sm text-slate-500 mb-6">Le modifiche non salvate andranno perse definitivamente.</p>
                  <div className="flex flex-col gap-3"><button onClick={() => executeSave(isAlreadyEmitted ? StatoDocumento.EMESSO : StatoDocumento.BOZZA)} className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg">Salva ed Esci</button><button onClick={onClose} className="w-full py-3 text-red-500 font-bold hover:bg-red-50 rounded-xl">Esci comunque</button></div>
              </div>
          </div>
      )}
    </div>,
    document.body
  );
};

export default DocumentEditor;
