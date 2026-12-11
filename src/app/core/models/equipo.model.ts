export type TipoEquipo =
  | 'Laptop'
  | 'PC Escritorio'
  | 'Monitor'
  | 'Ipads'
  | 'Televisor'
  | 'Bocina'
  | 'Microfono'
  | 'Camara'
  | 'Impresora'
  | 'Red / Switch'
  | 'Teléfono'
  | 'Otro';

export type EstadoEquipo = 'Activo' | 'Disponible' | 'En reparación' | 'Baja';

export interface ResponsivaFirmada {
  id: string;
  nombreArchivo: string;
  tipoMime: string;
  fechaSubida: string;
  responsable: string;
  notas?: string;
  dataUrl: string;
}

export interface Equipo {
  id?: string;
  codigo: string;
  tipo: TipoEquipo;
  marca: string;
  modelo: string;
  serie: string;
  ubicacion: string;
  responsable: string;
  estado: EstadoEquipo;
  costo?: number;
  notas?: string;
  fechaRegistro?: string;
  ultimaActualizacion?: string;
  responsivasFirmadas?: ResponsivaFirmada[];
}
