import { jsPDF } from 'jspdf';
import { InstallationReport, PhotoItem } from '../types';
import { formatDurationHuman } from './geo';
import { formatGuatemalaTimeOnly } from './guatemalaTime';
import { fetchStaticMapDataUrl, renderCorporateLogoPngDataUrl } from './imageUtils';

export interface GeneratedPdfResult {
  blob: Blob;
  dataUri: string;
  fileName: string;
  base64Content: string;
}

const BRAND_RED: [number, number, number] = [200, 16, 46]; // #C8102E
const DARK_SLATE: [number, number, number] = [15, 23, 42];
const MUTED_SLATE: [number, number, number] = [71, 85, 105];
const LIGHT_BG: [number, number, number] = [248, 250, 252];
const RED_TINT: [number, number, number] = [254, 242, 242];
const BORDER_GRAY: [number, number, number] = [226, 232, 240];

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 4, height: img.naturalHeight || 3 });
    img.onerror = () => resolve({ width: 4, height: 3 });
    img.src = dataUrl;
  });
}

function addPageHeader(
  doc: jsPDF,
  logoDataUrl: string,
  otNumber: string,
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  // Corporate Red Banner
  doc.setFillColor(...BRAND_RED);
  doc.rect(0, 0, pageWidth, 28, 'F');

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 12, 4, 62, 14.8);
    } catch {
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('CV SIGNS · Comunicación Visual S.A.', 14, 14);
    }
  } else {
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('CV SIGNS · Comunicación Visual S.A.', 14, 14);
  }

  // Right side OT Badge in white
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageWidth - 62, 5.5, 50, 17, 2.5, 2.5, 'F');
  doc.setTextColor(...BRAND_RED);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('ORDEN DE TRABAJO', pageWidth - 37, 11.2, { align: 'center' });
  doc.setFontSize(12);
  doc.text(`#${otNumber || 'S/N'}`, pageWidth - 37, 18.8, { align: 'center' });

  // White sub-stripe
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 28, pageWidth, 9, 'F');
  doc.setDrawColor(...BRAND_RED);
  doc.setLineWidth(0.6);
  doc.line(0, 37, pageWidth, 37);

  doc.setTextColor(...DARK_SLATE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('REPORTE OFICIAL DE INSTALACIÓN Y CONTROL DE CALIDAD EN CAMPO', 14, 34);
}

function ensureSpace(
  doc: jsPDF,
  currentY: number,
  neededHeight: number,
  logoDataUrl: string,
  otNumber: string,
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 18) {
    doc.addPage();
    addPageHeader(doc, logoDataUrl, otNumber);
    return 44;
  }
  return currentY;
}

function drawSectionTitle(doc: jsPDF, title: string, y: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(...RED_TINT);
  doc.roundedRect(14, y, pageWidth - 28, 8.5, 1.5, 1.5, 'F');
  doc.setDrawColor(...BRAND_RED);
  doc.setLineWidth(0.4);
  doc.line(14, y + 8.5, pageWidth - 14, y + 8.5);
  doc.setTextColor(...BRAND_RED);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(title, 18, y + 5.8);
  return y + 12;
}

async function renderPhotoGridSection(
  doc: jsPDF,
  title: string,
  photos: PhotoItem[],
  startY: number,
  logoDataUrl: string,
  otNumber: string,
): Promise<number> {
  let y = ensureSpace(doc, startY, 64, logoDataUrl, otNumber);
  y = drawSectionTitle(doc, `${title} (${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'})`, y);

  if (photos.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED_SLATE);
    doc.text('No se registraron fotografías en este bloque.', 16, y + 4);
    return y + 10;
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const colGap = 6;
  const colWidth = (pageWidth - 28 - colGap) / 2;
  const boxHeight = 56;

  for (let i = 0; i < photos.length; i += 2) {
    y = ensureSpace(doc, y, boxHeight + 12, logoDataUrl, otNumber);

    for (let col = 0; col < 2; col++) {
      const photo = photos[i + col];
      if (!photo) continue;
      const x = 14 + col * (colWidth + colGap);

      doc.setFillColor(...LIGHT_BG);
      doc.setDrawColor(...BORDER_GRAY);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, y, colWidth, boxHeight + 7, 2, 2, 'FD');

      try {
        const dims = await getImageDimensions(photo.dataUrl);
        const maxW = colWidth - 4;
        const maxH = boxHeight - 4;
        const ratio = Math.min(maxW / dims.width, maxH / dims.height);
        const drawW = dims.width * ratio;
        const drawH = dims.height * ratio;
        const offsetX = x + (colWidth - drawW) / 2;
        const offsetY = y + 2 + (maxH - drawH) / 2;
        doc.addImage(photo.dataUrl, 'JPEG', offsetX, offsetY, drawW, drawH);
      } catch {
        doc.setFontSize(8);
        doc.setTextColor(...MUTED_SLATE);
        doc.text('Imagen no disponible', x + colWidth / 2, y + boxHeight / 2, { align: 'center' });
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED_SLATE);
      doc.text(
        `${title} #${i + col + 1} · ${photo.capturedAt}`,
        x + 3,
        y + boxHeight + 4.5,
      );
    }

    y += boxHeight + 11;
  }

  return y;
}

export async function generateInstallationPdf(
  report: InstallationReport,
  mapsApiKey: string,
): Promise<GeneratedPdfResult> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const logoDataUrl = await renderCorporateLogoPngDataUrl();

  addPageHeader(doc, logoDataUrl, report.otNumber);

  let y = 43;

  // 1. General Info Summary Box
  y = drawSectionTitle(doc, '1. DATOS GENERALES DE LA INSTALACIÓN', y);

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.35);
  doc.roundedRect(14, y, pageWidth - 28, 34, 2, 2, 'FD');

  const leftX = 18;
  const rightX = pageWidth / 2 + 4;

  const drawField = (label: string, value: string, x: number, fy: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_SLATE);
    doc.text(label.toUpperCase(), x, fy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...DARK_SLATE);
    doc.text(value || '—', x, fy + 4.5, { maxWidth: pageWidth / 2 - 22 });
  };

  drawField('Orden de Trabajo (OT)', `#${report.otNumber}`, leftX, y + 6);
  drawField('Fecha y Hora Guatemala (GMT-6)', report.guatemalaDateTime, rightX, y + 6);
  drawField('Responsable de Instalación', report.installerName, leftX, y + 17);
  drawField(
    'Ejecutivo de Ventas',
    `${report.salesRepName} (${report.salesRepEmail})`,
    rightX,
    y + 17,
  );
  drawField(
    'Cierre / Envío de Reporte',
    report.finalizedAt || report.guatemalaDateTime,
    leftX,
    y + 28,
  );
  drawField(
    'Empresa',
    'CV Signs · Comunicación Visual S.A.',
    rightX,
    y + 28,
  );

  y += 40;

  // 2. Physical Work Order Photo (if attached)
  if (report.physicalOrderPhoto) {
    y = ensureSpace(doc, y, 75, logoDataUrl, report.otNumber);
    y = drawSectionTitle(doc, '2. ORDEN DE TRABAJO FÍSICA ADJUNTA', y);
    const boxW = 92;
    const boxH = 56;
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER_GRAY);
    doc.roundedRect(14, y, boxW, boxH + 7, 2, 2, 'FD');
    try {
      const dims = await getImageDimensions(report.physicalOrderPhoto.dataUrl);
      const ratio = Math.min((boxW - 4) / dims.width, (boxH - 4) / dims.height);
      const dw = dims.width * ratio;
      const dh = dims.height * ratio;
      doc.addImage(
        report.physicalOrderPhoto.dataUrl,
        'JPEG',
        14 + (boxW - dw) / 2,
        y + 2 + (boxH - 4 - dh) / 2,
        dw,
        dh,
      );
    } catch {
      // ignore
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_SLATE);
    doc.text(
      `Capturada: ${report.physicalOrderPhoto.capturedAt}`,
      17,
      y + boxH + 4.5,
    );
    y += boxH + 13;
  }

  // 3. Quality Control Photos (Antes, Durante, Después)
  y = await renderPhotoGridSection(
    doc,
    'CONTROL DE CALIDAD · ANTES',
    report.photosAntes,
    y,
    logoDataUrl,
    report.otNumber,
  );
  y = await renderPhotoGridSection(
    doc,
    'CONTROL DE CALIDAD · DURANTE',
    report.photosDurante,
    y,
    logoDataUrl,
    report.otNumber,
  );
  y = await renderPhotoGridSection(
    doc,
    'CONTROL DE CALIDAD · DESPUÉS (ENTREGA)',
    report.photosDespues,
    y,
    logoDataUrl,
    report.otNumber,
  );

  // 4. Observations Box
  const obsText = report.observations.trim() || 'Sin observaciones adicionales registradas.';
  const obsLines = doc.splitTextToSize(obsText, pageWidth - 36);
  const obsBoxHeight = Math.max(18, obsLines.length * 4.8 + 8);
  y = ensureSpace(doc, y, obsBoxHeight + 18, logoDataUrl, report.otNumber);
  y = drawSectionTitle(doc, 'BITÁCORA DE OBSERVACIONES E INCIDENCIAS', y);

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_GRAY);
  doc.roundedRect(14, y, pageWidth - 28, obsBoxHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK_SLATE);
  doc.text(obsLines, 18, y + 6.5);
  y += obsBoxHeight + 8;

  // 5. Final Section: Route Static Map & Logistics Breakdown
  y = ensureSpace(doc, y, 128, logoDataUrl, report.otNumber);
  y = drawSectionTitle(doc, 'RESUMEN LOGÍSTICO Y MAPA DE RUTA (GOOGLE MAPS)', y);

  // KPI strip
  const kpiWidth = (pageWidth - 28 - 9) / 4;
  const kpis = [
    { label: 'DISTANCIA RECORRIDA', value: `${report.route.distanceKm.toFixed(2)} km` },
    { label: 'TIEMPO TOTAL EN RUTA', value: formatDurationHuman(report.route.totalElapsedSeconds) },
    { label: 'TIEMPO DE CONDUCCIÓN', value: formatDurationHuman(report.route.drivingSeconds) },
    { label: 'TIEMPO DETENIDO', value: formatDurationHuman(report.route.totalStoppedSeconds) },
  ];

  kpis.forEach((kpi, idx) => {
    const kx = 14 + idx * (kpiWidth + 3);
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER_GRAY);
    doc.roundedRect(kx, y, kpiWidth, 16, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED_SLATE);
    doc.text(kpi.label, kx + 3, y + 5.5);
    doc.setFontSize(10);
    doc.setTextColor(...BRAND_RED);
    doc.text(kpi.value, kx + 3, y + 12.5);
  });

  y += 20;

  // Static Map Image
  const staticMapDataUrl = await fetchStaticMapDataUrl(report.route, mapsApiKey);
  const mapBoxH = 74;
  doc.setDrawColor(...BORDER_GRAY);
  doc.roundedRect(14, y, pageWidth - 28, mapBoxH, 2, 2, 'D');
  if (staticMapDataUrl) {
    try {
      doc.addImage(staticMapDataUrl, 'PNG', 14.5, y + 0.5, pageWidth - 29, mapBoxH - 1);
    } catch {
      doc.setFontSize(9);
      doc.setTextColor(...MUTED_SLATE);
      doc.text('Mapa estático de ruta no disponible.', pageWidth / 2, y + mapBoxH / 2, { align: 'center' });
    }
  }
  y += mapBoxH + 4;

  // Map legend + A & B coordinates
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED_SLATE);
  const originStr = report.route.origin
    ? `Punto A (Salida): ${report.route.origin.lat.toFixed(5)}, ${report.route.origin.lng.toFixed(5)} (${formatGuatemalaTimeOnly(report.route.origin.timestamp)})`
    : 'Punto A (Salida): No registrado';
  const destStr = report.route.destination
    ? `Punto B (Llegada): ${report.route.destination.lat.toFixed(5)}, ${report.route.destination.lng.toFixed(5)} (${formatGuatemalaTimeOnly(report.route.destination.timestamp)})`
    : 'Punto B (Llegada): No registrado';
  doc.text(`${originStr}   |   ${destStr}`, 14, y + 3);
  y += 8;

  // Stops Breakdown
  if (report.route.stops.length > 0) {
    y = ensureSpace(doc, y, 24 + report.route.stops.length * 8, logoDataUrl, report.otNumber);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...DARK_SLATE);
    doc.text(`Desglose de Paradas / Detenciones (${report.route.stops.length}):`, 14, y + 3);
    y += 6;

    report.route.stops.forEach((stop, idx) => {
      y = ensureSpace(doc, y, 10, logoDataUrl, report.otNumber);
      doc.setFillColor(...(idx % 2 === 0 ? LIGHT_BG : [255, 255, 255] as [number, number, number]));
      doc.setDrawColor(...BORDER_GRAY);
      doc.rect(14, y, pageWidth - 28, 8, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...BRAND_RED);
      doc.text(`P${idx + 1}`, 17, y + 5.2);
      doc.setTextColor(...DARK_SLATE);
      doc.text(stop.reason, 26, y + 5.2);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...MUTED_SLATE);
      const startStr = formatGuatemalaTimeOnly(stop.startTime);
      const endStr = stop.endTime ? formatGuatemalaTimeOnly(stop.endTime) : 'En curso';
      const detail = `${startStr} - ${endStr} (${stop.durationMinutes} min)${stop.note ? ` · ${stop.note}` : ''}`;
      doc.text(detail, 74, y + 5.2, { maxWidth: pageWidth - 92 });
      y += 8;
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED_SLATE);
    doc.text('Sin paradas intermedias registradas durante el trayecto.', 14, y + 2);
  }

  // Add footers to all pages
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER_GRAY);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_SLATE);
    doc.text(
      'CV Signs · Comunicación Visual S.A. — Documento generado por Registro de instalación (GMT-6 Guatemala)',
      14,
      pageHeight - 8,
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }

  const sanitizedOt = (report.otNumber || 'SIN_OT').replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `Reporte_Instalacion_OT_${sanitizedOt}.pdf`;
  const blob = doc.output('blob');
  const dataUri = doc.output('datauristring');
  const base64Content = dataUri.split(',')[1] || '';

  return {
    blob,
    dataUri,
    fileName,
    base64Content,
  };
}
