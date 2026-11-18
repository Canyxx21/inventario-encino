import { Component, inject, computed, AfterViewInit, ViewChild, ElementRef, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { EquiposService } from '../../core/services/equipos';
import { AuthService } from '../../core/services/auth';

Chart.register(...registerables);

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css'
})
export class Inicio implements AfterViewInit {
  equiposService = inject(EquiposService);
  authService = inject(AuthService);

  @ViewChild('graficaEstados') graficaEstadosRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('graficaTipos') graficaTiposRef!: ElementRef<HTMLCanvasElement>;

  private chartEstados: Chart | null = null;
  private chartTipos: Chart | null = null;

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

  constructor() {
    // Actualizar gráficas automáticamente si cambian los equipos en tiempo real
    effect(() => {
      const datos = this.equiposService.equipos();
      if (datos.length > 0) {
        setTimeout(() => this.actualizarGraficas(), 100);
      }
    });
  }

  ngAfterViewInit(): void {
    this.actualizarGraficas();
  }

  private actualizarGraficas(): void {
    const equipos = this.equiposService.equipos();

    // 1. Destruir gráficas anteriores si existen para evitar duplicados
    if (this.chartEstados) this.chartEstados.destroy();
    if (this.chartTipos) this.chartTipos.destroy();

    // 2. Gráfica de Estados (Pastel)
    const estadosCount = {
      Activo: equipos.filter(e => e.estado === 'Activo').length,
      Disponible: equipos.filter(e => e.estado === 'Disponible').length,
      'En reparación': equipos.filter(e => e.estado === 'En reparación').length,
      Baja: equipos.filter(e => e.estado === 'Baja').length
    };

    if (this.graficaEstadosRef) {
      this.chartEstados = new Chart(this.graficaEstadosRef.nativeElement, {
        type: 'doughnut',
        data: {
          labels: ['Activos', 'Disponibles', 'En Reparación', 'Bajas'],
          datasets: [{
            data: [estadosCount.Activo, estadosCount.Disponible, estadosCount['En reparación'], estadosCount.Baja],
            backgroundColor: ['#16a34a', '#2563eb', '#d97706', '#dc2626']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });
    }

    // 3. Gráfica de Tipos de Equipo (Barras)
    const tiposList = ['Laptop',
    'PC Escritorio',
    'Monitor',
    'Ipads',
    'Televisor',
    'Bocina',
    'Microfono',
    'Camara',
    'Impresora',
    'Red / Switch',
    'Teléfono',
    'Otro'];
    const tiposCount = tiposList.map(tipo => equipos.filter(e => e.tipo === tipo).length);

    if (this.graficaTiposRef) {
      this.chartTipos = new Chart(this.graficaTiposRef.nativeElement, {
        type: 'bar',
        data: {
          labels: tiposList,
          datasets: [{
            label: 'Cantidad',
            data: tiposCount,
            backgroundColor: '#2563eb'
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
      });
    }
  }
}