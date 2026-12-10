import { Component, inject, signal } from '@angular/core';
import * as XLSX from 'xlsx';
import { EquiposService } from '../../core/services/equipos';
import { Equipo } from '../../core/models/equipo.model';

export interface ResultadoCareo {
  coincidentes: Equipo[];
  faltantesEnFisico: Equipo[]; // Están en Firestore pero no aparecieron en el archivo cargado
  sobrantesEnFisico: { codigo: string; datosExtra: any }[]; // Están en el archivo pero no en Firestore
}

@Component({
  selector: 'app-careo',
  standalone: true,
  imports: [],
  templateUrl: './careo.html',
  styleUrl: './careo.css'
})
export class Careo {
  private equiposService = inject(EquiposService);

  archivoNombre = signal<string | null>(null);
  procesando = signal(false);
  resultado = signal<ResultadoCareo | null>(null);

  private normalizarClave(clave: string): string {
    return clave
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private obtenerValor(fila: Record<string, any>, posiblesClaves: string[]): string {
    for (const [key, val] of Object.entries(fila)) {
      if (posiblesClaves.includes(this.normalizarClave(key))) {
        return String(val ?? '').trim();
      }
    }
    return '';
  }

  async onFileChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const archivo = input.files[0];
    this.archivoNombre.set(archivo.name);
    this.procesando.set(true);

    try {
      const buffer = await archivo.arrayBuffer();
      const libro = XLSX.read(buffer, { type: 'array' });
      const hoja = libro.Sheets[libro.SheetNames[0]];
      const filas = XLSX.utils.sheet_to_json<Record<string, any>>(hoja);

      const codigosArchivo = new Map<string, any>();
      const seriesArchivo = new Map<string, any>();
      const filasSinIdentificador: any[] = [];

      filas.forEach((fila, idx) => {
        const codigo = this.obtenerValor(fila, ['codigo', 'folio', 'etiqueta', 'id']).toUpperCase();
        const serie = this.obtenerValor(fila, ['serie', 'no serie', 'n serie', 'numero de serie', 'serial']).toUpperCase();

        if (codigo) {
          codigosArchivo.set(codigo, fila);
        } else if (serie && serie !== 'S/N' && serie !== 'N/A' && serie !== 'SIN SERIE') {
          seriesArchivo.set(serie, fila);
        } else {
          filasSinIdentificador.push({ fila, idx: idx + 2 });
        }
      });

      const equiposSistema = this.equiposService.equipos();
      const coincidentes: Equipo[] = [];
      const faltantesEnFisico: Equipo[] = [];
      const codigosProcesados = new Set<string>();
      const seriesProcesadas = new Set<string>();

      equiposSistema.forEach(eq => {
        const codUpper = (eq.codigo || '').trim().toUpperCase();
        const serieUpper = (eq.serie || '').trim().toUpperCase();

        if (codUpper && codigosArchivo.has(codUpper)) {
          coincidentes.push(eq);
          codigosProcesados.add(codUpper);
        } else if (serieUpper && serieUpper !== 'S/N' && seriesArchivo.has(serieUpper)) {
          coincidentes.push(eq);
          seriesProcesadas.add(serieUpper);
        } else {
          faltantesEnFisico.push(eq);
        }
      });

      const sobrantesEnFisico: { codigo: string; datosExtra: any }[] = [];

      codigosArchivo.forEach((datos, codigo) => {
        if (!codigosProcesados.has(codigo)) {
          sobrantesEnFisico.push({ codigo, datosExtra: datos });
        }
      });

      seriesArchivo.forEach((datos, serie) => {
        if (!seriesProcesadas.has(serie)) {
          sobrantesEnFisico.push({ codigo: `S/N: ${serie}`, datosExtra: datos });
        }
      });

      filasSinIdentificador.forEach(({ fila, idx }) => {
        sobrantesEnFisico.push({ codigo: `Fila ${idx} (Sin código/serie)`, datosExtra: fila });
      });

      this.resultado.set({
        coincidentes,
        faltantesEnFisico,
        sobrantesEnFisico
      });
    } catch (err) {
      console.error('Error al procesar el careo:', err);
      alert('Error al leer el archivo Excel.');
    } finally {
      this.procesando.set(false);
    }
  }

  exportarReporteIrregularidades(): void {
    const res = this.resultado();
    if (!res) return;

    const filasReporte: any[] = [];

    res.faltantesEnFisico.forEach(eq => {
      filasReporte.push({
        Estatus_Irregularidad: 'FALTANTE (Registrado en sistema, ausente en físico/pasado)',
        Codigo: eq.codigo,
        Tipo: eq.tipo,
        MarcaModelo: `${eq.marca} ${eq.modelo}`,
        Serie: eq.serie,
        UbicacionSistema: eq.ubicacion,
        Responsable: eq.responsable
      });
    });

    res.sobrantesEnFisico.forEach(sob => {
      filasReporte.push({
        Estatus_Irregularidad: 'SOBRANTE (En físico/pasado, no registrado en sistema)',
        Codigo: sob.codigo,
        Tipo: this.obtenerValor(sob.datosExtra, ['tipo', 'equipo']) || 'N/D',
        MarcaModelo: `${this.obtenerValor(sob.datosExtra, ['marca'])} ${this.obtenerValor(sob.datosExtra, ['modelo'])}`.trim() || 'N/D',
        Serie: this.obtenerValor(sob.datosExtra, ['serie', 'numero de serie']) || 'N/D',
        UbicacionSistema: this.obtenerValor(sob.datosExtra, ['ubicacion', 'departamento', 'area']) || 'N/D',
        Responsable: this.obtenerValor(sob.datosExtra, ['responsable', 'usuario']) || 'N/D'
      });
    });

    const hoja = XLSX.utils.json_to_sheet(filasReporte);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Irregularidades');
    XLSX.writeFile(libro, `Reporte_Irregularidades_Careo_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
}
