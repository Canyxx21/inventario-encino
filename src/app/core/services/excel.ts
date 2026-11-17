import { Injectable, inject } from '@angular/core';
import * as XLSX from 'xlsx';
import { EquiposService } from './equipos';
import { Equipo, EstadoEquipo, TipoEquipo } from '../models/equipo.model';

export interface ResultadoImportacion {
  exitosos: number;
  errores: string[];
}

@Injectable({
  providedIn: 'root'
})
export class ExcelService {
  private equiposService = inject(EquiposService);

  private readonly tiposValidos: TipoEquipo[] = [
    'Laptop', 'PC Escritorio', 'Monitor', 'Impresora', 'Red / Switch', 'Teléfono', 'Otro'
  ];

  private readonly estadosValidos: EstadoEquipo[] = [
    'Activo', 'Disponible', 'En reparación', 'Baja'
  ];

  descargarPlantilla(): void {
    const ejemplo = [
      {
        Codigo: 'ENC-TI-101',
        Tipo: 'Laptop',
        Marca: 'Dell',
        Modelo: 'Latitude 5430',
        Serie: 'ABC123456',
        Ubicacion: 'Laboratorio 1',
        Responsable: 'Juan Pérez',
        Estado: 'Activo',
        Notas: '16GB RAM, 512GB SSD'
      }
    ];

    const hoja = XLSX.utils.json_to_sheet(ejemplo);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Plantilla_Inventario');
    XLSX.writeFile(libro, 'Plantilla_Inventario_Encino.xlsx');
  }

  exportarEquipos(equipos: Equipo[], nombreArchivo = 'Inventario_Encino_TI.xlsx'): void {
    const filas = equipos.map(eq => ({
      Codigo: eq.codigo,
      Tipo: eq.tipo,
      Marca: eq.marca,
      Modelo: eq.modelo,
      Serie: eq.serie,
      Ubicacion: eq.ubicacion,
      Responsable: eq.responsable,
      Estado: eq.estado,
      Notas: eq.notas ?? '',
      FechaRegistro: eq.fechaRegistro ? new Date(eq.fechaRegistro).toLocaleDateString() : ''
    }));

    const hoja = XLSX.utils.json_to_sheet(filas);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Equipos');
    XLSX.writeFile(libro, nombreArchivo);
  }

  async importarDesdeArchivo(archivo: File): Promise<ResultadoImportacion> {
    const buffer = await archivo.arrayBuffer();
    const libro = XLSX.read(buffer, { type: 'array' });
    const primeraHoja = libro.SheetNames[0];
    const filas = XLSX.utils.sheet_to_json<Record<string, any>>(libro.Sheets[primeraHoja]);

    let exitosos = 0;
    const errores: string[] = [];
    const codigosExistentes = new Set(
      this.equiposService.equipos().map(e => e.codigo.toUpperCase())
    );

    for (let i = 0; i < filas.length; i++) {
      const fila = filas[i];
      const numFila = i + 2; // +2 considerando encabezado en fila 1

      const codigo = String(fila['Codigo'] ?? fila['codigo'] ?? '').trim().toUpperCase();
      const marca = String(fila['Marca'] ?? fila['marca'] ?? '').trim();
      const modelo = String(fila['Modelo'] ?? fila['modelo'] ?? '').trim();
      const serie = String(fila['Serie'] ?? fila['serie'] ?? '').trim();
      const ubicacion = String(fila['Ubicacion'] ?? fila['ubicacion'] ?? 'Sin asignar').trim();
      const responsable = String(fila['Responsable'] ?? fila['responsable'] ?? 'Sin asignar').trim();
      const notas = String(fila['Notas'] ?? fila['notas'] ?? '').trim();

      const tipoRaw = String(fila['Tipo'] ?? fila['tipo'] ?? 'Otro').trim() as TipoEquipo;
      const tipo: TipoEquipo = this.tiposValidos.includes(tipoRaw) ? tipoRaw : 'Otro';

      const estadoRaw = String(fila['Estado'] ?? fila['estado'] ?? 'Activo').trim() as EstadoEquipo;
      const estado: EstadoEquipo = this.estadosValidos.includes(estadoRaw) ? estadoRaw : 'Activo';

      if (!codigo || !marca || !modelo || !serie) {
        errores.push(`Fila ${numFila}: Faltan campos obligatorios (Codigo, Marca, Modelo o Serie).`);
        continue;
      }

      if (codigosExistentes.has(codigo)) {
        errores.push(`Fila ${numFila}: El código "${codigo}" ya existe en el inventario.`);
        continue;
      }

      try {
        await this.equiposService.crear({
          codigo,
          tipo,
          marca,
          modelo,
          serie,
          ubicacion,
          responsable,
          estado,
          notas
        });
        codigosExistentes.add(codigo);
        exitosos++;
      } catch (err: any) {
        errores.push(`Fila ${numFila} (${codigo}): Error al guardar en Firebase.`);
      }
    }

    return { exitosos, errores };
  }
}