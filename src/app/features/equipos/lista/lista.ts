import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EquiposService } from '../../../core/services/equipos';
import { AuthService } from '../../../core/services/auth';
import { ResponsivaPdfService } from '../../../core/services/responsiva-pdf';
import { Equipo, EstadoEquipo, TipoEquipo } from '../../../core/models/equipo.model';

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
  responsivaService = inject(ResponsivaPdfService);

  busqueda = signal('');
  filtroTipo = signal<TipoEquipo | 'Todos'>('Todos');
  filtroEstado = signal<EstadoEquipo | 'Todos'>('Todos');

  readonly tipos: TipoEquipo[] = [
    'Laptop', 'PC Escritorio', 'Monitor', 'Ipads', 'Televisor',
    'Bocina', 'Microfono', 'Camara', 'Impresora', 'Red / Switch', 'Teléfono', 'Otro'
  ];

  readonly estados: EstadoEquipo[] = ['Activo', 'Disponible', 'En reparación', 'Baja'];

  equiposFiltrados = computed(() => {
    const term = this.busqueda().trim().toLowerCase();
    const tipo = this.filtroTipo();
    const estado = this.filtroEstado();

    return this.equiposService.equipos().filter(eq => {
      const okTipo = tipo === 'Todos' || eq.tipo === tipo;
      const okEstado = estado === 'Todos' || eq.estado === estado;
      const okBusqueda = !term ||
        eq.codigo.toLowerCase().includes(term) ||
        eq.marca.toLowerCase().includes(term) ||
        eq.modelo.toLowerCase().includes(term) ||
        eq.serie.toLowerCase().includes(term) ||
        eq.ubicacion.toLowerCase().includes(term) ||
        eq.responsable.toLowerCase().includes(term);

      return okTipo && okEstado && okBusqueda;
    });
  });

  async descargarResponsiva(eq: Equipo): Promise<void> {
    await this.responsivaService.generarCartaResponsiva(eq);
  }

    async eliminarEquipo(eq: Equipo): Promise<void> {
    if (!eq.id) return;
    if (confirm(`¿Eliminar el equipo ${eq.codigo} (${eq.marca} ${eq.modelo})?`)) {
      await this.equiposService.eliminar(eq.id, eq.codigo);
    }
  }
}
