import { Component, inject, signal, effect } from '@angular/core';
import * as QRCode from 'qrcode';
import { EquiposService } from '../../core/services/equipos';
import { Equipo } from '../../core/models/equipo.model';

export interface EtiquetaRenderizada {
  equipo: Equipo;
  qrDataUrl: string;
}

@Component({
  selector: 'app-etiquetas',
  standalone: true,
  imports: [],
  templateUrl: './etiquetas.html',
  styleUrl: './etiquetas.css'
})
export class Etiquetas {
  equiposService = inject(EquiposService);

  etiquetas = signal<EtiquetaRenderizada[]>([]);
  seleccionados = signal<Set<string>>(new Set());
  filtro = signal('');

  constructor() {
    effect(async () => {
      const lista = this.equiposService.equipos().filter(eq => eq.estado !== 'Baja');
      const generadas: EtiquetaRenderizada[] = [];

      for (const eq of lista) {
        const urlDetalle = `https://inventario-encino.web.app/equipos/detalle/${eq.codigo}`;
        const qrDataUrl = await QRCode.toDataURL(urlDetalle, {
          width: 140,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' }
        });
        generadas.push({ equipo: eq, qrDataUrl });
      }

      this.etiquetas.set(generadas);
    });
  }

  etiquetasFiltradas() {
    const q = this.filtro().toLowerCase().trim();
    if (!q) return this.etiquetas();
    return this.etiquetas().filter(
      item =>
        item.equipo.codigo.toLowerCase().includes(q) ||
        item.equipo.marca.toLowerCase().includes(q) ||
        item.equipo.ubicacion.toLowerCase().includes(q)
    );
  }

  toggleSeleccion(id?: string): void {
    if (!id) return;
    const copia = new Set(this.seleccionados());
    if (copia.has(id)) {
      copia.delete(id);
    } else {
      copia.add(id);
    }
    this.seleccionados.set(copia);
  }

  seleccionarTodos(): void {
    const ids = this.etiquetasFiltradas()
      .map(e => e.equipo.id)
      .filter((id): id is string => !!id);
    this.seleccionados.set(new Set(ids));
  }

  limpiarSeleccion(): void {
    this.seleccionados.set(new Set());
  }

  imprimir(): void {
    window.print();
  }
}
