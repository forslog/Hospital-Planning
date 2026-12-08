import jsPDF from 'jspdf';
import html2canvas from 'html2canvas-pro';

export interface DirectPdfExportOptions {
  orientation: 'portrait' | 'landscape' | 'mixed';
  filename?: string;
  onProgress?: (current: number, total: number) => void;
  targetSheetId?: string;
  targetSheetIndices?: number[];
  customElements?: HTMLElement[];
}

async function captureSheet(
  el: HTMLElement,
  scale: number
): Promise<HTMLCanvasElement> {
  return html2canvas(el, {
    scale,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: el.scrollWidth,
    windowHeight: el.scrollHeight,
    ignoreElements: (element: Element) => {
      // 1. Masquer impérativement tout élément <button> ou descendant de bouton
      if (element.tagName === 'BUTTON' || (element.closest && Boolean(element.closest('button')))) {
        return true;
      }
      // 2. Masquer tout élément avec la classe no-print ou situé dans un ancêtre no-print
      if (element.classList && element.classList.contains('no-print')) {
        return true;
      }
      if (element.closest && Boolean(element.closest('.no-print'))) {
        return true;
      }
      // 3. Masquer tout élément portant data-no-print="true"
      if (element.getAttribute && element.getAttribute('data-no-print') === 'true') {
        return true;
      }
      if (element.closest && Boolean(element.closest('[data-no-print="true"]'))) {
        return true;
      }
      // 4. Masquer les barres d'outils, poignées et menus d'action
      if (
        element.classList &&
        (element.classList.contains('table-action-toolbar') ||
          element.classList.contains('quick-action-btn') ||
          element.classList.contains('leave-picker-dropdown'))
      ) {
        return true;
      }
      return false;
    },
  });
}

export async function exportDirectPdf({
  orientation,
  filename = 'EH_Ain_El_Turck_Planning.pdf',
  onProgress,
  targetSheetId,
  targetSheetIndices,
  customElements,
}: DirectPdfExportOptions): Promise<void> {
  let elements: HTMLElement[] = [];

  if (customElements && customElements.length > 0) {
    elements = customElements;
  } else if (targetSheetId) {
    const exact = document.getElementById(targetSheetId);
    if (exact) {
      elements = [exact];
    } else {
      const matched = Array.from(
        document.querySelectorAll<HTMLElement>(`[id^="${targetSheetId}"]`)
      );
      if (matched.length > 0) {
        elements = matched;
      } else {
        const queried = document.querySelector<HTMLElement>(`#${targetSheetId}`);
        if (queried) elements = [queried];
      }
    }
  } else {
    const selector =
      orientation === 'mixed'
        ? '.a4-portrait-sheet, .a4-landscape-sheet'
        : orientation === 'landscape'
        ? '.a4-landscape-sheet'
        : '.a4-portrait-sheet';
    elements = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (targetSheetIndices && targetSheetIndices.length > 0) {
      elements = targetSheetIndices
        .map((idx) => elements[idx])
        .filter((el): el is HTMLElement => Boolean(el));
    }
  }

  if (elements.length === 0) {
    throw new Error('Aucune feuille A4 trouvée pour la génération du PDF.');
  }

  let pdf: jsPDF | null = null;

  // Neutralise le zoom d'écran (transform scale + largeurs contraintes)
  // le temps de la capture : html2canvas échoue sur des ancêtres transformés.
  const zoomEls = Array.from(document.querySelectorAll<HTMLElement>('.pdf-print-zoom'));
  const zoomSnapshots = zoomEls.map((el) => ({
    el,
    transform: el.style.transform,
    width: el.style.width,
    minWidth: el.style.minWidth,
    transition: el.style.transition,
  }));
  const stageEls = Array.from(document.querySelectorAll<HTMLElement>('.pdf-print-stage'));
  const stageSnapshots = stageEls.map((el) => ({
    el,
    overflowX: el.style.overflowX,
    justifyContent: el.style.justifyContent,
  }));

  zoomEls.forEach((el) => {
    el.style.transform = 'none';
    el.style.width = 'auto';
    el.style.minWidth = '0';
    el.style.transition = 'none';
  });
  stageEls.forEach((el) => {
    el.style.overflowX = 'visible';
    el.style.justifyContent = 'center';
  });

  // Active le mode strict d'export PDF (masque immédiatement tous les boutons et contrôles)
  document.body.classList.add('is-exporting-pdf');
  await new Promise((r) => setTimeout(r, 60));

  try {
    for (let i = 0; i < elements.length; i++) {
      if (onProgress) {
        onProgress(i + 1, elements.length);
      }

      const el = elements[i];
      const sheetIsLandscape =
        el.classList.contains('a4-landscape-sheet') ||
        (orientation === 'landscape' && !el.classList.contains('a4-portrait-sheet'));
      const sheetOrientation: 'portrait' | 'landscape' = sheetIsLandscape ? 'landscape' : 'portrait';
      const pageWidth = sheetIsLandscape ? 297 : 210;
      const pageHeight = sheetIsLandscape ? 210 : 297;

      // Capture avec échelle 2 (net), avec repli automatique en échelle 1
      // en cas d'échec de rendu (mémoire/transform).
      let canvas: HTMLCanvasElement;
      try {
        canvas = await captureSheet(el, 2);
      } catch (err) {
        console.warn('Retry capture at scale 1:', err);
        canvas = await captureSheet(el, 1);
      }

      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      if (!pdf) {
        pdf = new jsPDF({
          orientation: sheetOrientation,
          unit: 'mm',
          format: 'a4',
          compress: true,
        });
      } else {
        pdf.addPage('a4', sheetOrientation);
      }

      pdf.addImage(
        imgData,
        'JPEG',
        0,
        0,
        pageWidth,
        pageHeight,
        undefined,
        'FAST'
      );
    }
  } finally {
    // Désactive le mode d'export PDF et réaffiche les contrôles UI
    document.body.classList.remove('is-exporting-pdf');

    // Restaure le zoom d'écran quoi qu'il arrive
    zoomSnapshots.forEach(({ el, transform, width, minWidth, transition }) => {
      el.style.transform = transform;
      el.style.width = width;
      el.style.minWidth = minWidth;
      el.style.transition = transition;
    });
    stageSnapshots.forEach(({ el, overflowX, justifyContent }) => {
      el.style.overflowX = overflowX;
      el.style.justifyContent = justifyContent;
    });
  }

  if (pdf) {
    pdf.save(filename);
  }
}
