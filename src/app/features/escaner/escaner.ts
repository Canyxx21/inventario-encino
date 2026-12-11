import { Component, inject, OnDestroy, OnInit, signal, computed, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Html5QrcodeScanner } from 'html5-qrcode';
import * as XLSX from 'xlsx';
import { EquiposService } from '../../core/services/equipos';
import { AuditoriaService } from '../../core/services/auditoria';
import { Equipo } from '../../core/models/equipo.model';

export interface RegistroEscaneo {
  codigo: string;
  equipo?: Equipo;
  hora: string;
  metodo: 'QR' | 'Manual (Sin QR)';
  alerta?: 'OTRA_UBICACION' | 'NO_EXISTE';
}

const STORAGE_KEY = 'inventario_encino_recorrido_activo';

@Component({
  selector: 'app-escaner',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './escaner.html',
  styleUrl: './escaner.css'
})
export class Escaner implements OnInit, OnDestroy {
  equiposService = inject(EquiposService);
  private auditoria = inject(AuditoriaService);
  private html5QrcodeScanner: Html5QrcodeScanner | null = null;

  ubicacionFiltro = signal<string>('TODAS');
  tabActiva = signal<'pendientes' | 'verificados' | 'alertas'>('pendientes');
  busquedaManual = signal<string>('');
  escaneadosMap = signal<Record<string, RegistroEscaneo>>({});
  ultimoEvento = signal<{ tipo: 'ok' | 'warn' | 'err'; mensaje: string } | null>(null);

  private ultimoCodigoLeido = '';
  private ultimoTimestamp = 0;

  ubicacionesDisponibles = computed(() => {
    const set = new Set<string>();
    for (const eq of this.equiposService.equipos()) {
      if (eq.estado === 'Baja') continue;
      if (eq.ubicacion && eq.ubicacion.trim()) {
        set.add(eq.ubicacion.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  equiposEsperados = computed(() => {
    const ubi = this.ubicacionFiltro();
    return this.equiposService.equipos().filter(eq => {
      if (eq.estado === 'Baja') return false;
      return ubi === 'TODAS' || (eq.ubicacion || '').trim() === ubi;
    });
  });

  verificados = computed(() => {
    const ubi = this.ubicacionFiltro();
    return Object.values(this.escaneadosMap())
      .filter(r => r.equipo && r.equipo.estado !== 'Baja' && r.alerta !== 'NO_EXISTE')
      .filter(r => ubi === 'TODAS' || (r.equipo?.ubicacion || '').trim() === ubi || r.alerta === 'OTRA_UBICACION')
      .reverse();
  });

  pendientes = computed(() => {
    const map = this.escaneadosMap();
    const term = this.busquedaManual().trim().toLowerCase();

    return this.equiposEsperados().filter(eq => {
      if (map[eq.codigo.toUpperCase()]) return false;
      if (!term) return true;
      return (
        eq.codigo.toLowerCase().includes(term) ||
        eq.marca.toLowerCase().includes(term) ||
        eq.modelo.toLowerCase().includes(term) ||
        eq.serie.toLowerCase().includes(term) ||
        eq.responsable.toLowerCase().includes(term)
      );
    });
  });

  alertas = computed(() => {
    return Object.values(this.escaneadosMap())
      .filter(r => !!r.alerta && r.equipo?.estado !== 'Baja')
      .reverse();
  });

  porcentajeAvance = computed(() => {
    const total = this.equiposEsperados().length;
    if (total === 0) return 0;
    const map = this.escaneadosMap();
    const encontrados = this.equiposEsperados().filter(eq => !!map[eq.codigo.toUpperCase()]).length;
    return Math.round((encontrados / total) * 100);
  });

  constructor() {
    this.restaurarProgresoLocal();

    effect(() => {
      const lista = Object.values(this.escaneadosMap());
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
        }
      } catch { /* Ignorar si storage está lleno */ }
    });
  }

  ngOnInit(): void {
    setTimeout(() => {
      this.iniciarScanner();
    }, 300);
  }

  ngOnDestroy(): void {
    this.detenerScanner();
  }

  private restaurarProgresoLocal(): void {
    try {
      if (typeof window === 'undefined') return;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const arr: RegistroEscaneo[] = JSON.parse(raw);
      const dic: Record<string, RegistroEscaneo> = {};
      for (const item of arr) {
        if (item.equipo?.estado === 'Baja') continue;
        dic[item.codigo.toUpperCase()] = item;
      }
      this.escaneadosMap.set(dic);
    } catch { /* Ignorar errores de parseo */ }
  }

  private iniciarScanner(): void {
    try {
      this.html5QrcodeScanner = new Html5QrcodeScanner(
        'reader',
        { fps: 10, qrbox: { width: 240, height: 240 } },
        false
      );
      this.html5QrcodeScanner.render(
        (decodedText) => this.onScanSuccess(decodedText),
        () => { /* Escaneo continuo */ }
      );
    } catch (e) {
      console.error('Error al iniciar el escáner:', e);
    }
  }

  private detenerScanner(): void {
    if (this.html5QrcodeScanner) {
      this.html5QrcodeScanner.clear().catch(() => {});
    }
  }

  onScanSuccess(decodedText: string): void {
    let limpio = decodedText.trim();
    if (limpio.includes('/detalle/')) {
      const partes = limpio.split('/detalle/');
      limpio = partes[partes.length - 1].split('?')[0].split('#')[0];
    }
    limpio = limpio.trim().toUpperCase();

    const ahora = Date.now();
    if (limpio === this.ultimoCodigoLeido && ahora - this.ultimoTimestamp < 2500) {
      return;
    }
    this.ultimoCodigoLeido = limpio;
    this.ultimoTimestamp = ahora;

    this.registrarConstatacion(limpio, 'QR');
  }

  marcarManualSinQr(eq: Equipo): void {
    if (eq.estado === 'Baja') return;
    this.registrarConstatacion(eq.codigo.toUpperCase(), 'Manual (Sin QR)');
  }

  private registrarConstatacion(codigo: string, metodo: 'QR' | 'Manual (Sin QR)'): void {
    const encontrada = this.equiposService.equipos().find(
      e => (e.codigo || '').toUpperCase() === codigo
    );

    const hora = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const copia = { ...this.escaneadosMap() };

    if (!encontrada) {
      copia[codigo] = { codigo, hora, metodo, alerta: 'NO_EXISTE' };
      this.escaneadosMap.set(copia);
      this.ultimoEvento.set({ tipo: 'err', mensaje: `❌ Código ${codigo} no existe en el sistema.` });
      return;
    }

    if (encontrada.estado === 'Baja') {
      this.ultimoEvento.set({
        tipo: 'warn',
        mensaje: `⛔ ${codigo} está dado de BAJA (no se contabiliza en el recorrido).`
      });
      return;
    }

    let alerta: RegistroEscaneo['alerta'] = undefined;
    const ubiFiltro = this.ubicacionFiltro();

    if (ubiFiltro !== 'TODAS' && (encontrada.ubicacion || '').trim() !== ubiFiltro) {
      alerta = 'OTRA_UBICACION';
      this.ultimoEvento.set({
        tipo: 'warn',
        mensaje: `⚠️ ${codigo} pertenece a "${encontrada.ubicacion}", no a "${ubiFiltro}".`
      });
    } else {
      const notaQr = metodo === 'Manual (Sin QR)' ? ' [Reimprimir etiqueta QR]' : '';
      this.ultimoEvento.set({
        tipo: 'ok',
        mensaje: `✅ Verificado: ${codigo} — ${encontrada.tipo} ${encontrada.marca}${notaQr}`
      });
    }

    copia[codigo] = { codigo, equipo: encontrada, hora, metodo, alerta };
    this.escaneadosMap.set(copia);
  }

  quitarDeVerificados(codigo: string): void {
    const copia = { ...this.escaneadosMap() };
    delete copia[codigo.toUpperCase()];
    this.escaneadosMap.set(copia);
  }

  reiniciarRecorrido(): void {
    if (confirm('¿Reiniciar la lista de equipos escaneados para comenzar un recorrido nuevo?')) {
      this.escaneadosMap.set({});
      this.ultimoEvento.set(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  async exportarResultadoRecorrido(): Promise<void> {
    const filas: any[] = [];
    const map = this.escaneadosMap();

    for (const eq of this.equiposEsperados()) {
      const reg = map[eq.codigo.toUpperCase()];
      filas.push({
        Resultado_Toma_Fisica: reg ? 'ENCONTRADO' : 'FALTANTE (No escaneado)',
        Metodo_Verificacion: reg ? reg.metodo : 'N/A',
        Requiere_Etiqueta_QR: reg?.metodo === 'Manual (Sin QR)' ? 'SÍ - REIMPRIMIR QR' : 'No',
        Hora_Escaneo: reg ? reg.hora : '',
        Codigo: eq.codigo,
        Tipo: eq.tipo,
        Marca_Modelo: `${eq.marca} ${eq.modelo}`,
        Serie: eq.serie,
        Ubicacion_Sistema: eq.ubicacion,
        Responsable: eq.responsable
      });
    }

    for (const al of this.alertas()) {
      if (al.alerta === 'OTRA_UBICACION' || al.alerta === 'NO_EXISTE') {
        filas.push({
          Resultado_Toma_Fisica: `ALERTA: ${al.alerta}`,
          Metodo_Verificacion: al.metodo,
          Requiere_Etiqueta_QR: 'Revisar',
          Hora_Escaneo: al.hora,
          Codigo: al.codigo,
          Tipo: al.equipo?.tipo ?? 'Desconocido',
          Marca_Modelo: al.equipo ? `${al.equipo.marca} ${al.equipo.modelo}` : 'N/D',
          Serie: al.equipo?.serie ?? 'N/D',
          Ubicacion_Sistema: al.equipo?.ubicacion ?? 'No registrado',
          Responsable: al.equipo?.responsable ?? 'N/D'
        });
      }
    }

    const hoja = XLSX.utils.json_to_sheet(filas);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Toma_Fisica');
    const sufijo = this.ubicacionFiltro() === 'TODAS' ? 'General' : this.ubicacionFiltro().replace(/[^a-zA-Z0-9]/g, '_');
    XLSX.writeFile(libro, `Constatacion_Fisica_${sufijo}_${new Date().toISOString().slice(0, 10)}.xlsx`);

    await this.auditoria.registrar(
      'EDITAR',
      'RECORRIDO-QR',
      `Exportó constatación física (${this.verificados().length} verificados / ${this.pendientes().length} faltantes)`
    );
  }
}
