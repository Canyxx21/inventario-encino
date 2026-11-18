import { Component, inject, computed, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth';
import { RolUsuario } from '../../models/usuario.model';

interface MenuItem {
  ruta: string;
  etiqueta: string;
  roles: RolUsuario[];
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.css'
})
export class MainLayout {
  authService = inject(AuthService);

  menuAbierto = signal(false);

  private readonly itemsMenu: MenuItem[] = [
    { ruta: '/inicio', etiqueta: 'Inicio', roles: ['admin', 'tecnico', 'consulta'] },
    { ruta: '/equipos', etiqueta: 'Equipos', roles: ['admin', 'tecnico', 'consulta'] },
    { ruta: '/escaner', etiqueta: 'Escáner QR', roles: ['admin', 'tecnico', 'consulta'] },
    { ruta: '/etiquetas', etiqueta: 'Etiquetas', roles: ['admin', 'tecnico'] },
    { ruta: '/importar', etiqueta: 'Importar Excel', roles: ['admin', 'tecnico'] },
    { ruta: '/reportes', etiqueta: 'Reportes', roles: ['admin', 'tecnico', 'consulta'] },
    { ruta: '/auditoria', etiqueta: 'Auditoría', roles: ['admin'] },
    { ruta: '/usuarios', etiqueta: 'Usuarios', roles: ['admin'] },
    { ruta: '/careo', etiqueta: 'Careo', roles: ['admin','tecnico'] }
  ];

  // Filtra automáticamente los módulos permitidos para el rol conectado
  menuVisible = computed(() => {
    const rol = this.authService.rolActual();
    if (!rol) return [];
    return this.itemsMenu.filter(item => item.roles.includes(rol));
  });

  toggleMenu(): void {
    this.menuAbierto.update(v => !v);
  }

  cerrarMenuMovil(): void {
    this.menuAbierto.set(false);
  }
isDarkMode = signal<boolean>(localStorage.getItem('theme') === 'dark');

constructor() {
  if (this.isDarkMode()) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
}

toggleDarkMode(): void {
  this.isDarkMode.update(v => {
    const nuevoValor = !v;
    if (nuevoValor) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'light');
    }
    return nuevoValor;
  });
}
}