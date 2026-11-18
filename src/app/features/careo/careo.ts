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
      filas.forEach(fila => {
        const codigo = String(fila['Codigo'] ?? fila['codigo'] ?? '').trim().toUpperCase();
        if (codigo) {
          codigosArchivo.set(codigo, fila);
        }
      });

      const equiposSistema = this.equiposService.equipos();
      const coincidentes: Equipo[] = [];
      const faltantesEnFisico: Equipo[] = [];
      const codigosProcesadosArchivo = new Set<string>();

      equiposSistema.forEach(eq => {
        const codUpper = eq.codigo.toUpperCase();
        if (codigosArchivo.has(codUpper)) {
          coincidentes.push(eq);
          codigosProcesadosArchivo.add(codUpper);
        } else {
          faltantesEnFisico.push(eq);
        }
      });

      const sobrantesEnFisico: { codigo: string; datosExtra: any }[] = [];
      codigosArchivo.forEach((datos, codigo) => {
        if (!codigosProcesadosArchivo.has(codigo)) {
          sobrantesEnFisico.push({ codigo, datosExtra: datos });
        }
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
        UbicacionSistema: eq.ubicacion,
        Responsable: eq.responsable
      });
    });

    res.sobrantesEnFisico.forEach(sob => {
      filasReporte.push({
        Estatus_Irregularidad: 'SOBRANTE (En físico/pasado, no registrado en sistema)',
        Codigo: sob.codigo,
        Tipo: sob.datosExtra['Tipo'] ?? 'N/D',
        MarcaModelo: `${sob.datosExtra['Marca'] ?? ''} ${sob.datosExtra['Modelo'] ?? ''}`,
        UbicacionSistema: sob.datosExtra['Ubicacion'] ?? 'N/D',
        Responsable: sob.datosExtra['Responsable'] ?? 'N/D'
      });
    });

    const hoja = XLSX.utils.json_to_sheet(filasReporte);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Irregularidades');
    XLSX.writeFile(libro, `Reporte_Irregularidades_Careo_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
}