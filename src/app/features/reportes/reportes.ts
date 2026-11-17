import { Component, inject, signal, computed } from '@angular/core';
import { EquiposService } from '../../core/services/equipos';
import { ExcelService } from '../../core/services/excel';
import { EstadoEquipo, TipoEquipo } from '../../core/models/equipo.model';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css'
})
export class Reportes {
  equiposService = inject(EquiposService);
  excelService = inject(ExcelService);

  filtroTipo = signal<TipoEquipo | 'Todos'>('Todos');
  filtroEstado = signal<EstadoEquipo | 'Todos'>('Todos');

  readonly tipos: TipoEquipo[] = [
    'Laptop', 'PC Escritorio', 'Monitor', 'Impresora', 'Red / Switch', 'Teléfono', 'Otro'
  ];

  readonly estados: EstadoEquipo[] = ['Activo', 'Disponible', 'En reparación', 'Baja'];

  datosReporte = computed(() => {
    const tipo = this.filtroTipo();
    const estado = this.filtroEstado();

    return this.equiposService.equipos().filter(eq => {
      const okTipo = tipo === 'Todos' || eq.tipo === tipo;
      const okEstado = estado === 'Todos' || eq.estado === estado;
      return okTipo && okEstado;
    });
  });

  descargarReporte(): void {
    const fecha = new Date().toISOString().slice(0, 10);
    this.excelService.exportarEquipos(
      this.datosReporte(),
      `Reporte_Inventario_${fecha}.xlsx`
    );
  }
}