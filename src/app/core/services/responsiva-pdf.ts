import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';
import { Equipo } from '../models/equipo.model';

@Injectable({
  providedIn: 'root'
})
export class ResponsivaPdfService {

  private async cargarImagenBase64(url: string): Promise<string | null> {
    try {
      const res = await fetch(url);
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.startsWith('image/')) {
        return null;
      }
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  }

  private extraerCosto(eq: Equipo): string {
    const anyEq = eq as any;
    const valorDirecto = anyEq.costo ?? anyEq.precio ?? anyEq.valor;
    if (valorDirecto !== undefined && valorDirecto !== null && String(valorDirecto).trim() !== '') {
      const num = Number(String(valorDirecto).replace(/[^0-9.-]+/g, ''));
      if (!isNaN(num) && num > 0) {
        return num.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
      }
      return String(valorDirecto).trim();
    }

    if (eq.notas) {
      const match = eq.notas.match(/\$\s*[\d,]+(?:\.\d{1,2})?/);
      if (match) {
        return match[0].replace(/\s+/g, '');
      }
    }

    return 'Según factura / inventario';
  }

  private obtenerFechaFormateada(): string {
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    const hoy = new Date();
    return `${hoy.getDate()} de ${meses[hoy.getMonth()]} de ${hoy.getFullYear()}`;
  }

  async generarCartaResponsiva(eq: Equipo): Promise<void> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;

    // 1. Cargar logos institucionales de forma segura (sin romper si no existen)
    const logoBase64 = await this.cargarImagenBase64('/assets/logo-encino.png');
    const selloBase64 = await this.cargarImagenBase64('/assets/sello-100-encino.png');

    if (logoBase64) {
      doc.addImage(logoBase64, 'PNG', margin, 14, 24, 24);
    }

    // 2. Encabezado Institucional
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(30, 58, 95); // Azul institucional
    doc.text('CENTRO ESCOLAR EL ENCINO', pageWidth / 2, 22, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text('DEPARTAMENTO DE TECNOLOGÍAS DE LA INFORMACIÓN', pageWidth / 2, 28, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('CARTA RESPONSIVA DE ASIGNACIÓN DE EQUIPO DE CÓMPUTO', pageWidth / 2, 37, { align: 'center' });

    // Línea divisoria
    doc.setDrawColor(30, 58, 95);
    doc.setLineWidth(0.6);
    doc.line(margin, 41, pageWidth - margin, 41);

    // 3. Lugar, Fecha y Folio
    let y = 49;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 30, 30);
    doc.text(`Folio de Inventario: ${eq.codigo || 'N/A'}`, margin, y);
    doc.text(`Aguascalientes, Ags., a ${this.obtenerFechaFormateada()}`, pageWidth - margin, y, { align: 'right' });

    // 4. Párrafo Introductorio
    y += 10;
    const responsable = (eq.responsable || 'SIN ASIGNAR').toUpperCase();
    const ubicacion = eq.ubicacion || 'Departamento / Área correspondiente';
    const intro = `Por medio de la presente, hago constar que recibo del Departamento de Tecnologías de la Información del Centro Escolar El Encino, en calidad de resguardo y para el desempeño exclusivo de mis actividades laborales/académicas dentro de ${ubicacion}, el equipo cuyas características se detallan a continuación:`;
    const lineasIntro = doc.splitTextToSize(intro, contentWidth);
    doc.text(lineasIntro, margin, y);
    y += lineasIntro.length * 5 + 6;

    // 5. Tabla de 4 Columnas con Características y Costo
    const costoTexto = this.extraerCosto(eq);
    const colWidths = [32, 68, 42, 34]; // Suma = 176 mm (Letter 216 - 40 márgenes)
    const headers = ['Folio / Tipo', 'Descripción (Marca y Modelo)', 'Número de Serie', 'Valor / Costo'];
    const rowData = [
      `${eq.codigo || ''}\n${eq.tipo || ''}`,
      `${eq.marca || ''} ${eq.modelo || ''}`.trim() || 'N/D',
      eq.serie || 'S/N',
      costoTexto
    ];

    // Encabezado de tabla
    doc.setFillColor(30, 58, 95);
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);

    let x = margin;
    headers.forEach((h, i) => {
      doc.text(h, x + 2, y + 5.5);
      x += colWidths[i];
    });

    // Fila de datos
    y += 8;
    const descLines = doc.splitTextToSize(rowData[1], colWidths[1] - 4);
    const rowHeight = Math.max(12, descLines.length * 4.5 + 5);

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.rect(margin, y, contentWidth, rowHeight);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(20, 20, 20);

    x = margin;
    // Col 1: Folio y Tipo
    doc.setFont('helvetica', 'bold');
    doc.text(eq.codigo || '', x + 2, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.text(eq.tipo || '', x + 2, y + 9.5);
    doc.line(x + colWidths[0], y, x + colWidths[0], y + rowHeight);
    x += colWidths[0];

    // Col 2: Marca y Modelo
    doc.text(descLines, x + 2, y + 5);
    doc.line(x + colWidths[1], y, x + colWidths[1], y + rowHeight);
    x += colWidths[1];

    // Col 3: Serie
    doc.text(rowData[2], x + 2, y + 6);
    doc.line(x + colWidths[2], y, x + colWidths[2], y + rowHeight);
    x += colWidths[2];

    // Col 4: Costo
    doc.setFont('helvetica', 'bold');
    doc.text(rowData[3], x + 2, y + 6);

    y += rowHeight + 6;

    // Observaciones / Accesorios incluidos (si hay notas)
    if (eq.notas && eq.notas.trim().length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('Observaciones / Accesorios incluidos:', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      const notasLines = doc.splitTextToSize(eq.notas.trim(), contentWidth);
      doc.text(notasLines, margin, y);
      y += notasLines.length * 4.5 + 5;
    }

    // 6. Cláusulas de Responsabilidad y Reposición al 100%
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 95);
    doc.text('COMPROMISOS Y CLÁUSULAS DE RESGUARDO:', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(30, 30, 30);

    const clausulas = [
      '1. El equipo recibido se encuentra en óptimas condiciones físicas y de funcionamiento, comprometiéndome a conservarlo en buen estado y utilizarlo únicamente para fines institucionales.',
      '2. Queda estrictamente prohibido instalar software sin licencia, modificar la configuración de red o abrir físicamente el equipo sin autorización previa del Departamento de TI.',
      '3. En caso de daño por negligencia, mal uso, extravío o robo imputable al resguardante, me comprometo a cubrir el 100% del valor de reposición o reparación del equipo detallado en la tabla superior.',
      '4. Al término de mi relación laboral, cambio de puesto o cuando el Departamento de TI lo solicite, deberé devolver el equipo junto con todos sus accesorios en las mismas condiciones en que fue entregado.'
    ];

    for (const c of clausulas) {
      const lines = doc.splitTextToSize(c, contentWidth);
      doc.text(lines, margin, y);
      y += lines.length * 4.5 + 3;
    }

    // 7. Sección de Firmas
    y = Math.max(y + 18, 225);
    const firmaWidth = 72;
    const leftX = margin + 5;
    const rightX = pageWidth - margin - firmaWidth - 5;

    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.4);
    doc.line(leftX, y, leftX + firmaWidth, y);
    doc.line(rightX, y, rightX + firmaWidth, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('RECIBE DE CONFORMIDAD', leftX + firmaWidth / 2, y + 5, { align: 'center' });
    doc.text('ENTREGA / DEPARTAMENTO DE TI', rightX + firmaWidth / 2, y + 5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(responsable, leftX + firmaWidth / 2, y + 10, { align: 'center' });
    doc.text('Centro Escolar El Encino', rightX + firmaWidth / 2, y + 10, { align: 'center' });

    // 8. Sello institucional inferior (si existe)
    if (selloBase64) {
      doc.addImage(selloBase64, 'PNG', pageWidth / 2 - 12, y + 14, 24, 12);
    }

    // 9. Descargar archivo PDF
    const nombreArchivo = `Responsiva_${(eq.codigo || 'Equipo').replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;
    doc.save(nombreArchivo);
  }
}
