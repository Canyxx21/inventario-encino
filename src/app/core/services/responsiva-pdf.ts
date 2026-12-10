import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';
import { Equipo } from '../models/equipo.model';

@Injectable({
  providedIn: 'root'
})
export class ResponsivaPdfService {

  private obtenerCostoFinal(equipo: Equipo): string {
    let monto = equipo.costo;

    // Si equipo.costo viene vacío o en 0, extraer automáticamente desde Notas (ej. "Costo: $16000.0")
    if ((monto === undefined || monto === null || monto <= 0) && equipo.notas) {
      const match = equipo.notas.match(/Costo:\s*\$?\s*([\d,]+(?:\.\d+)?)/i);
      if (match && match[1]) {
        monto = parseFloat(match[1].replace(/,/g, ''));
      }
    }

    if (monto !== undefined && monto !== null && !isNaN(monto) && monto > 0) {
      return '$ ' + new Intl.NumberFormat('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
      }).format(monto);
    }

    return '$ _________ (Según avalúo vigente)';
  }

  private async cargarImagenBase64(url: string): Promise<string | null> {
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const blob = await resp.blob();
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

  async generarCartaResponsiva(equipo: Equipo): Promise<void> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const fechaHoy = new Date().toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const costoTexto = this.obtenerCostoFinal(equipo);
    const puestoLimpio = equipo.ubicacion.includes(' - ')
      ? equipo.ubicacion.split(' - ')[1]
      : equipo.ubicacion;

    // Intentar cargar logos institucionales opcionales desde assets
    const logoSuperior = await this.cargarImagenBase64('assets/logo-encino.png');
    const selloInferior = await this.cargarImagenBase64('assets/sello-100-encino.png');

    if (logoSuperior) {
      doc.addImage(logoSuperior, 'PNG', 172, 14, 24, 22);
    }

    // Encabezado Institucional
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('CENTRO ESCOLAR EL ENCINO', 95, 23, { align: 'center' });
    doc.text('DEPARTAMENTO DE TECNOLOGÍAS DE INFORMACIÓN', 95, 28, { align: 'center' });

    // Fecha alineada a la derecha
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`FECHA:   ${fechaHoy}`, 192, 56, { align: 'right' });

    // Datos del Responsable (NOMBRE y PUESTO)
    doc.setFont('helvetica', 'normal');
    doc.text('NOMBRE:', 30, 74);
    doc.setFont('helvetica', 'bold');
    doc.text(equipo.responsable, 56, 74);

    doc.setFont('helvetica', 'normal');
    doc.text('PUESTO:', 30, 82);
    doc.text(puestoLimpio, 56, 82);

    // Folio discreto de inventario TI
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Folio Inventario TI: ${equipo.codigo}`, 192, 82, { align: 'right' });
    doc.setTextColor(15, 23, 42);

    // Subtítulo con subrayado
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const subtitulo = 'CARACTERISTICAS DEL EQUIPO A ASIGNAR';
    doc.text(subtitulo, 108, 98, { align: 'center' });
    doc.setLineWidth(0.4);
    doc.line(68, 99.5, 148, 99.5);

    // Tabla de 4 columnas igual al formato institucional
    const x0 = 28;
    const y0 = 104;
    const w1 = 36;
    const w2 = 36;
    const w3 = 44;
    const w4 = 46;
    const totalW = w1 + w2 + w3 + w4; // 162 mm
    const hRow = 11;

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);

    // Fila 1: TIPO DE EQUIPO | valor | FABRICANTE | valor
    doc.rect(x0, y0, w1, hRow);
    doc.rect(x0 + w1, y0, w2, hRow);
    doc.rect(x0 + w1 + w2, y0, w3, hRow);
    doc.rect(x0 + w1 + w2 + w3, y0, w4, hRow);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('TIPO DE', x0 + w1 / 2, y0 + 4.5, { align: 'center' });
    doc.text('EQUIPO:', x0 + w1 / 2, y0 + 9, { align: 'center' });
    doc.text(equipo.tipo, x0 + w1 + w2 / 2, y0 + 7, { align: 'center' });
    doc.text('FABRICANTE:', x0 + w1 + w2 + w3 / 2, y0 + 7, { align: 'center' });
    doc.text(equipo.marca, x0 + w1 + w2 + w3 + w4 / 2, y0 + 7, { align: 'center' });

    // Fila 2: MODELO | valor | NUMERO DE SERIE | valor
    const y1 = y0 + hRow;
    doc.rect(x0, y1, w1, hRow);
    doc.rect(x0 + w1, y1, w2, hRow);
    doc.rect(x0 + w1 + w2, y1, w3, hRow);
    doc.rect(x0 + w1 + w2 + w3, y1, w4, hRow);

    doc.text('MODELO:', x0 + w1 / 2, y1 + 7, { align: 'center' });
    doc.text(String(equipo.modelo).slice(0, 22), x0 + w1 + w2 / 2, y1 + 7, { align: 'center' });
    doc.text('NUMERO DE SERIE:', x0 + w1 + w2 + w3 / 2, y1 + 7, { align: 'center' });
    doc.text(String(equipo.serie || 'S/N').slice(0, 22), x0 + w1 + w2 + w3 + w4 / 2, y1 + 7, { align: 'center' });

    // Fila 3: COSTO (ocupa 2 columnas) | valor (ocupa 2 columnas)
    const y2 = y1 + hRow;
    doc.rect(x0, y2, w1 + w2, hRow);
    doc.rect(x0 + w1 + w2, y2, w3 + w4, hRow);

    doc.setFont('helvetica', 'bold');
    doc.text('COSTO:', x0 + (w1 + w2) / 2, y2 + 7, { align: 'center' });
    doc.text(costoTexto, x0 + w1 + w2 + 4, y2 + 7);

    // Párrafos de compromiso
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const p1 = `YO: ${equipo.responsable}, me hago responsable de la custodia del equipo, de conservarlo en condiciones óptimas y de darle un buen uso.`;
    const lineasP1 = doc.splitTextToSize(p1, 156);
    doc.text(lineasP1, 108, 156, { align: 'center' });

    const p2 = 'Reportaré oportunamente por escrito a los departamentos de administración y tecnología cualquier desperfecto que por el uso normal pueda tener.';
    const lineasP2 = doc.splitTextToSize(p2, 156);
    doc.text(lineasP2, 108, 171, { align: 'center' });

    // Cláusula de reposición al 100%
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('EN CASO DE ROBO, EXTRAVÍO O DAÑO', 108, 187, { align: 'center' });
    doc.text('ACEPTO PAGAR EL COSTO DE REPOSICIÓN DEL EQUIPO AL 100%', 108, 192.5, { align: 'center' });

    // Firmas
    const yFirmas = 224;
    doc.setLineWidth(0.4);
    doc.line(28, yFirmas, 100, yFirmas);
    doc.line(112, yFirmas, 188, yFirmas);

    doc.setFontSize(10);
    doc.text('Gerardo Olivera Bussón', 64, yFirmas + 5.5, { align: 'center' });
    doc.text('TECNOLOGÍAS', 64, yFirmas + 10.5, { align: 'center' });

    doc.text(equipo.responsable, 150, yFirmas + 5.5, { align: 'center' });
    doc.text('USUARIO', 150, yFirmas + 10.5, { align: 'center' });

    if (selloInferior) {
      doc.addImage(selloInferior, 'PNG', 97, 240, 22, 22);
    }

    doc.save(`Responsiva_${equipo.codigo}_${equipo.responsable.replace(/\s+/g, '_')}.pdf`);
  }
}
