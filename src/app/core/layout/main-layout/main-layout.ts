import { Component, inject, signal, computed } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth';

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
  isDarkMode = signal<boolean>(localStorage.getItem('theme') === 'dark');

  constructor() {
    if (this.isDarkMode()) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }

  toggleMenu(): void {
    this.menuAbierto.update(v => !v);
  }

  cerrarMenuMovil(): void {
    this.menuAbierto.set(false);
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

  menuVisible = computed(() => {
    const rol = this.authService.usuarioActual()?.rol;
    
    const items = [
      { ruta: '/inicio', etiqueta: '🏠 Inicio' },
      { ruta: '/equipos', etiqueta: '💻 Equipos TI' },
      { ruta: '/escaner', etiqueta: '📷 Escáner QR' },
      { ruta: '/reportes', etiqueta: '📊 Reportes Excel' }
    ];

    // Opciones exclusivas para Administrador y Técnico
    if (rol === 'admin' || rol === 'tecnico') {
      items.push(
        { ruta: '/etiquetas', etiqueta: '🏷️ Etiquetas QR' },
        { ruta: '/importar', etiqueta: '📥 Importar Excel' },
        { ruta: '/careo', etiqueta: '🔍 Careo de Inventarios' }
      );
    }

    // Opciones exclusivas para Administrador
    if (rol === 'admin') {
      items.push(
        { ruta: '/auditoria', etiqueta: '📋 Bitácora Auditoría' },
        { ruta: '/usuarios', etiqueta: '👥 Gestión de Usuarios' }
      );
    }

    return items;
  });
}