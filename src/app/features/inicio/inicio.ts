import { Component, inject, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EquiposService } from '../../core/services/equipos';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css'
})
export class Inicio {
  equiposService = inject(EquiposService);
  authService = inject(AuthService);

  stats = computed(() => {
    const todos = this.equiposService.equipos();
    return {
      total: todos.length,
      activos: todos.filter(e => e.estado === 'Activo').length,
      disponibles: todos.filter(e => e.estado === 'Disponible').length,
      reparacion: todos.filter(e => e.estado === 'En reparación').length,
      bajas: todos.filter(e => e.estado === 'Baja').length
    };
  });

  recientes = computed(() => {
    return [...this.equiposService.equipos()]
      .sort((a, b) => (b.fechaRegistro ?? '').localeCompare(a.fechaRegistro ?? ''))
      .slice(0, 5);
  });
}