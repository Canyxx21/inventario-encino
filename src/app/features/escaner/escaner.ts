import { Component, inject, signal, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Html5Qrcode } from 'html5-qrcode';
import { EquiposService } from '../../core/services/equipos';
import { AuthService } from '../../core/services/auth';
import { Equipo } from '../../core/models/equipo.model';

@Component({
  selector: 'app-escaner',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './escaner.html',
  styleUrl: './escaner.css'
})
export class Escaner implements OnDestroy {
  private equiposService = inject(EquiposService);
  authService = inject(AuthService);

  private scanner: Html5Qrcode | null = null;

  camaraActiva = signal(false);
  codigoDetectado = signal<string | null>(null);
  equipoEncontrado = signal<Equipo | null>(null);
  errorCamara = signal<string | null>(null);

  async iniciarCamara(): Promise<void> {
    this.errorCamara.set(null);
    this.equipoEncontrado.set(null);
    this.codigoDetectado.set(null);

    try {
      this.scanner = new Html5Qrcode('qr-reader');
      this.camaraActiva.set(true);

      await this.scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (textoDecodificado) => {
          this.buscarPorCodigo(textoDecodificado);
          this.detenerCamara();
        },
        () => {}
      );
    } catch {
      this.camaraActiva.set(false);
      this.errorCamara.set('No se pudo acceder a la cámara. Verifica los permisos del navegador o usa el ingreso manual.');
    }
  }

  async detenerCamara(): Promise<void> {
    if (this.scanner && this.camaraActiva()) {
      await this.scanner.stop();
      this.scanner.clear();
      this.camaraActiva.set(false);
    }
  }

  buscarPorCodigo(valor: string): void {
    const limpio = valor.trim().toUpperCase();
    if (!limpio) return;

    this.codigoDetectado.set(limpio);
    const encontrado = this.equiposService
      .equipos()
      .find(e => e.codigo.toUpperCase() === limpio || e.serie.toUpperCase() === limpio);

    this.equipoEncontrado.set(encontrado ?? null);
  }

  ngOnDestroy(): void {
    this.detenerCamara();
  }
}