export type EstadoEquipo = 'Activo' | 'En reparación' | 'Disponible' | 'Baja';

export type TipoEquipo =
  | 'Laptop'
  | 'PC Escritorio'
  | 'Monitor'
  | 'Impresora'
  | 'Ipads'
  |'Televisor'
  |'Bocina'
  |'Microfono'
  | 'Camara'
  | 'Red / Switch'
  | 'Teléfono'
  | 'Otro';

export interface Equipo {
  id?: string;
  codigo: string;          // Ej: ENC-TI-001 (usado también para el QR)
  tipo: TipoEquipo;
  marca: string;
  modelo: string;
  serie: string;
  ubicacion: string;       // Departamento o aula
  responsable: string;     // Persona asignada
  estado: EstadoEquipo;
  notas?: string;
  fechaRegistro?: string;
  ultimaActualizacion?: string;
}