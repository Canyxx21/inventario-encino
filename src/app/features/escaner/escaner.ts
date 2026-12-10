import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { EquiposService } from '../../core/services/equipos';
import { Equipo } from '../../core/models/equipo.model';

@Component({
  selector: 'app-escaner',
  standalone: true,
  imports: [],
  templateUrl: './escaner.html',
  styleUrl: './escaner.css'
})
export class Escaner implements OnInit, OnDestroy {
  private equiposService = inject(EquiposService);
  private html5QrcodeScanner: Html5QrcodeScanner | null = null;

  resultadoBusqueda = signal<{ encontrado: boolean; equipo?: Equipo; codigoLeido: string } | null>(null);

  ngOnInit(): void {
    setTimeout(() => {
      this.iniciarScanner();
    }, 300);
  }

  ngOnDestroy(): void {
    this.detenerScanner();
  }

  private iniciarScanner(): void {
    try {
      this.html5QrcodeScanner = new Html5QrcodeScanner(
        'reader',
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );
      this.html5QrcodeScanner.render(
        (decodedText) => this.onScanSuccess(decodedText),
        () => { /* Ignorar errores de escaneo continuo por fotograma */ }
      );
    } catch (e) {
      console.error('Error al iniciar el escáner:', e);
    }
  }

  private detenerScanner(): void {
    if (this.html5QrcodeScanner) {
      this.html5QrcodeScanner.clear().catch(error => {
        console.error('Fallo al limpiar el escáner:', error);
      });
    }
  }

  onScanSuccess(decodedText: string): void {
    let limpio = decodedText.trim();

    // Si el QR contiene una URL (Deep-Link), extraer el último segmento (ej. ENC-TI-001)
    if (limpio.includes('/detalle/')) {
      const partes = limpio.split('/detalle/');
      limpio = partes[partes.length - 1].split('?')[0].split('#')[0];
    }

    limpio = limpio.trim().toUpperCase();

    const encontrada = this.equiposService.equipos().find(
      (e) => (e.codigo || '').toUpperCase() === limpio
    );

    if (encontrada) {
      this.resultadoBusqueda.set({
        encontrado: true,
        equipo: encontrada,
        codigoLeido: limpio
      });
    } else {
      this.resultadoBusqueda.set({
        encontrado: false,
        codigoLeido: limpio
      });
    }
  }

  limpiarAlerta(): void {
    this.resultadoBusqueda.set(null);
  }
}
