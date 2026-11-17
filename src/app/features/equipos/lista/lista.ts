import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EquiposService } from '../../../core/services/equipos';
import { AuthService } from '../../../core/services/auth';
import { Equipo, EstadoEquipo } from '../../../core/models/equipo.model';

@Component({
  selector: 'app-lista-equipos',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './lista.html',
  styleUrl: './lista.css'
})
export class Lista {
  equiposService = inject(EquiposService);
  authService = inject(AuthService);

  busqueda = signal('');
  filtroEstado = signal<EstadoEquipo | 'Todos'>('Todos');

  equiposFiltrados = computed(() => {
    const texto = this.busqueda().toLowerCase().trim();
    const estado = this.filtroEstado();

    return this.equiposService.equipos().filter(eq => {
      const coincideEstado = estado === 'Todos' || eq.estado === estado;
      const coincideTexto =
        !texto ||
        eq.codigo.toLowerCase().includes(texto) ||
        eq.marca.toLowerCase().includes(texto) ||
        eq.modelo.toLowerCase().includes(texto) ||
        eq.serie.toLowerCase().includes(texto) ||
        eq.ubicacion.toLowerCase().includes(texto) ||
        eq.responsable.toLowerCase().includes(texto);

      return coincideEstado && coincideTexto;
    });
  });

  async eliminarEquipo(equipo: Equipo): Promise<void> {
    if (!equipo.id) return;
    const confirmar = confirm(`¿Seguro que deseas eliminar el equipo ${equipo.codigo} (${equipo.marca} ${equipo.modelo})?`);
    if (confirmar) {
      await this.equiposService.eliminar(equipo.id);
    }
  }
}