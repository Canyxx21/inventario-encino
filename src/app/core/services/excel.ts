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
    'Laptop', 'PC Escritorio', 'Monitor', 'Ipads', 'Televisor',
    'Bocina', 'Microfono', 'Camara', 'Impresora', 'Red / Switch', 'Teléfono', 'Otro'
  ];

  private readonly estadosValidos: EstadoEquipo[] = [
    'Activo', 'Disponible', 'En reparación', 'Baja'
  ];

  /**
   * Elimina acentos, espacios extra y pasa a minúsculas para comparar textos sin fallos
   */
  private normalizarTexto(texto: any): string {
    return String(texto ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  /**
   * Busca una columna en la fila ignorando acentos, mayúsculas o espacios en el encabezado
   */
  private obtenerValorColumna(filaNormalizada: Record<string, any>, posiblesNombres: string[]): string {
    for (const nombre of posiblesNombres) {
      const clave = this.normalizarTexto(nombre);
      if (filaNormalizada[clave] !== undefined && filaNormalizada[clave] !== null) {
        const val = String(filaNormalizada[clave]).trim();
        if (val !== '') return val;
      }
    }
    return '';
  }

  private resolverTipo(valorRaw: string): TipoEquipo {
    if (!valorRaw) return 'Otro';
    const norm = this.normalizarTexto(valorRaw);

    const coincidencia = this.tiposValidos.find(t => this.normalizarTexto(t) === norm);
    if (coincidencia) return coincidencia;

    // Alias comunes en hojas de Excel
    if (norm.includes('laptop') || norm.includes('portatil') || norm.includes('macbook')) return 'Laptop';
    if (norm.includes('pc') || norm.includes('escritorio') || norm.includes('computadora') || norm.includes('cpu')) return 'PC Escritorio';
    if (norm.includes('monitor') || norm.includes('pantalla')) return 'Monitor';
    if (norm.includes('ipad') || norm.includes('tablet')) return 'Ipads';
    if (norm.includes('tele') || norm.includes('tv')) return 'Televisor';
    if (norm.includes('bocina') || norm.includes('audio')) return 'Bocina';
    if (norm.includes('microfono')) return 'Microfono';
    if (norm.includes('camara') || norm.includes('webcam')) return 'Camara';
    if (norm.includes('impresora') || norm.includes('multifuncional')) return 'Impresora';
    if (norm.includes('switch') || norm.includes('red') || norm.includes('router') || norm.includes('access point')) return 'Red / Switch';
    if (norm.includes('telefono') || norm.includes('celular')) return 'Teléfono';

    return 'Otro';
  }

  private resolverEstado(valorRaw: string): EstadoEquipo {
    if (!valorRaw) return 'Activo';
    const norm = this.normalizarTexto(valorRaw);

    const coincidencia = this.estadosValidos.find(e => this.normalizarTexto(e) === norm);
    if (coincidencia) return coincidencia;

    if (norm.includes('reparacion') || norm.includes('mantenimiento') || norm.includes('falla')) return 'En reparación';
    if (norm.includes('disponible') || norm.includes('libre') || norm.includes('bodega')) return 'Disponible';
    if (norm.includes('baja') || norm.includes('desecho')) return 'Baja';

    return 'Activo';
  }

  async importarDesdeArchivo(archivo: File): Promise<ResultadoImportacion> {
    const buffer = await archivo.arrayBuffer();
    const libro = XLSX.read(buffer, { type: 'array' });
    const hoja = libro.Sheets[libro.SheetNames[0]];

    // defval: '' asegura que las celdas vacías existan como cadena vacía
    const filasCrudas = XLSX.utils.sheet_to_json<Record<string, any>>(hoja, { defval: '' });

    let exitosos = 0;
    const errores: string[] = [];

    const existentes = new Set(
      this.equiposService.equipos().map(e => (e.codigo || '').trim().toUpperCase())
    );
    let contador = existentes.size + 1;

    for (let i = 0; i < filasCrudas.length; i++) {
      const filaOriginal = filasCrudas[i];
      const numFila = i + 2;

      // Normalizar las claves (encabezados) de esta fila
      const filaNorm: Record<string, any> = {};
      let tieneAlgunDato = false;

      for (const [key, value] of Object.entries(filaOriginal)) {
        const keyLimpia = this.normalizarTexto(key);
        filaNorm[keyLimpia] = value;
        if (String(value ?? '').trim() !== '') {
          tieneAlgunDato = true;
        }
      }

      // 1. SALTAR FILAS COMPLETAMENTE EN BLANCO SIN MARCAR ERROR
      if (!tieneAlgunDato) {
        continue;
      }

      // 2. Extraer cada campo tolerando acentos y variantes de nombre
      let codigo = this.obtenerValorColumna(filaNorm, ['codigo', 'folio', 'etiqueta', 'id']).toUpperCase();
      const tipoRaw = this.obtenerValorColumna(filaNorm, ['tipo', 'tipo de equipo', 'categoria', 'equipo']);
      const marca = this.obtenerValorColumna(filaNorm, ['marca', 'fabricante']);
      const modelo = this.obtenerValorColumna(filaNorm, ['modelo']);
      const serie = this.obtenerValorColumna(filaNorm, ['serie', 'numero de serie', 'no. serie', 'no serie', 's/n', 'sn']);
      const ubicacion = this.obtenerValorColumna(filaNorm, ['ubicacion', 'departamento', 'area', 'salon', 'lugar']);
      const responsable = this.obtenerValorColumna(filaNorm, ['responsable', 'encargado', 'usuario', 'asignado']);
      const estadoRaw = this.obtenerValorColumna(filaNorm, ['estado', 'estatus', 'condicion']);
      const notas = this.obtenerValorColumna(filaNorm, ['notas', 'observaciones', 'comentarios', 'descripcion']);

      // Si la fila solo tiene un espacio o un dato suelto sin marca ni tipo ni modelo, la saltamos
      if (!tipoRaw && !marca && !modelo && !serie && !ubicacion) {
        continue;
      }

      // Generar código automático si viene vacío en el Excel
      if (!codigo) {
        do {
          codigo = `ENC-TI-${String(contador).padStart(3, '0')}`;
          contador++;
        } while (existentes.has(codigo));
      }

      if (existentes.has(codigo)) {
        errores.push(`Fila ${numFila}: El código "${codigo}" ya existe en el sistema.`);
        continue;
      }

      const nuevoEquipo: Omit<Equipo, 'id'> = {
        codigo,
        tipo: this.resolverTipo(tipoRaw),
        marca: marca || 'Sin marca',
        modelo: modelo || 'Sin modelo',
        serie: serie || 'S/N',
        ubicacion: ubicacion || 'Sin asignar',
        responsable: responsable || 'Sin asignar',
        estado: this.resolverEstado(estadoRaw),
        notas
      };

      try {
        await this.equiposService.crear(nuevoEquipo);
        existentes.add(codigo);
        exitosos++;
      } catch (err: any) {
        errores.push(`Fila ${numFila} (${codigo}): ${err?.message || 'Error al guardar'}`);
      }
    }

    return { exitosos, errores };
  }

  descargarPlantilla(): void {
    const ejemplo = [
      {
        Codigo: '',
        Tipo: 'Laptop',
        Marca: 'Dell',
        Modelo: 'Latitude 5430',
        Serie: 'ABC12345',
        Ubicacion: 'Laboratorio 1',
        Responsable: 'Juan Pérez',
        Estado: 'Activo',
        Notas: '16GB RAM, 512GB SSD (Dejar Codigo vacío para autogenerar)'
      }
    ];

    const hoja = XLSX.utils.json_to_sheet(ejemplo);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Plantilla');
    XLSX.writeFile(libro, 'Plantilla_Inventario_Encino.xlsx');
  }

  exportarInventario(equipos: Equipo[]): void {
    const datos = equipos.map(eq => ({
      Codigo: eq.codigo,
      Tipo: eq.tipo,
      Marca: eq.marca,
      Modelo: eq.modelo,
      Serie: eq.serie,
      Ubicacion: eq.ubicacion,
      Responsable: eq.responsable,
      Estado: eq.estado,
      Notas: eq.notas ?? ''
    }));

    const hoja = XLSX.utils.json_to_sheet(datos);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Inventario');
    XLSX.writeFile(libro, `Inventario_Encino_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
}