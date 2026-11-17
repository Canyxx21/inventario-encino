export type RolUsuario = 'admin' | 'tecnico' | 'consulta';

export interface UsuarioSistema {
  uid: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
}