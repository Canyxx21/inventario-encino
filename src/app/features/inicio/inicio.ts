import {
  Component,
  inject,
  computed,
  effect,
  ViewChild,
  ElementRef,
  OnDestroy
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { EquiposService } from '../../core/services/equipos';
import { MantenimientosService } from '../../core/services/mantenimientos';
import { AuthService } from '../../core/services/auth';

Chart.register(...registerables);

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css'
})
export class Inicio implements OnDestroy {
  equiposService = inject(EquiposService);
  mantenimientosService = inject(MantenimientosService);
  authService = inject(AuthService);

  @ViewChild('chartTipos') chartTiposRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartEstados') chartEstadosRef?: ElementRef<HTMLCanvasElement>;

  private chartTiposInstance: Chart | null = null;
  private chartEstadosInstance: Chart | null = null;

  // KPIs principales
  totalEquipos = computed(() => this.equiposService.equipos().length);
  activos = computed(() => this.equiposService.equipos().filter(e => e.estado === 'Activo').length);
  disponibles = computed(() => this.equiposService.equipos().filter(e => e.estado === 'Disponible').length);
  enReparacion = computed(() => this.equiposService.equipos().filter(e => e.estado === 'En reparación'));
  bajas = computed(() => this.equiposService.equipos().filter(e => e.estado === 'Baja').length);

  // Alertas de mantenimiento preventivo vencido
  mantenimientosVencidos = computed(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    const codigosVencidos = new Set<string>();

    for (const reg of this.mantenimientosService.registros()) {
      if (reg.proximoMantenimiento && reg.proximoMantenimiento <= hoy) {
        codigosVencidos.add(reg.equipoCodigo.toUpperCase());
      }
    }

    return this.equiposService.equipos().filter(e =>
      codigosVencidos.has((e.codigo || '').toUpperCase())
    );
  });

  // Agrupación para gráficas
  conteoPorTipo = computed(() => {
    const mapa = new Map<string, number>();
    for (const eq of this.equiposService.equipos()) {
      mapa.set(eq.tipo, (mapa.get(eq.tipo) ?? 0) + 1);
    }
    return Array.from(mapa.entries()).sort((a, b) => b[1] - a[1]);
  });

  constructor() {
    effect(() => {
      const lista = this.equiposService.equipos();
      const tipos = this.conteoPorTipo();
      if (lista.length > 0) {
        setTimeout(() => this.renderizarGraficas(tipos), 100);
      }
    });
  }

  private renderizarGraficas(tipos: [string, number][]): void {
    // 1. Gráfica de Barras por Tipo de Equipo
    if (this.chartTiposRef?.nativeElement) {
      if (this.chartTiposInstance) {
        this.chartTiposInstance.destroy();
      }
      this.chartTiposInstance = new Chart(this.chartTiposRef.nativeElement, {
        type: 'bar',
        data: {
          labels: tipos.map(t => t[0]),
          datasets: [
            {
              label: 'Cantidad de Equipos',
              data: tipos.map(t => t[1]),
              backgroundColor: '#1e3a5f',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } }
          }
        }
      });
    }

    // 2. Gráfica de Dona por Estado Operativo
    if (this.chartEstadosRef?.nativeElement) {
      if (this.chartEstadosInstance) {
        this.chartEstadosInstance.destroy();
      }
      this.chartEstadosInstance = new Chart(this.chartEstadosRef.nativeElement, {
        type: 'doughnut',
        data: {
          labels: ['Activo', 'Disponible', 'En reparación', 'Baja'],
          datasets: [
            {
              data: [
                this.activos(),
                this.disponibles(),
                this.enReparacion().length,
                this.bajas()
              ],
              backgroundColor: ['#16a34a', '#0284c7', '#d97706', '#dc2626'],
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' }
          }
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.chartTiposInstance?.destroy();
    this.chartEstadosInstance?.destroy();
  }
}
