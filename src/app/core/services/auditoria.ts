import { Injectable, inject, signal, EnvironmentInjector, runInInjectionContext, NgZone } from '@angular/core';
import { Firestore, collection, addDoc, onSnapshot } from '@angular/fire/firestore';
import { AuthService } from './auth';

export interface RegistroAuditoria {
  id?: string;
  accion: 'CREAR' | 'EDITAR' | 'ELIMINAR';
  codigoEquipo: string;
  detalle: string;
  usuarioEmail: string;
  fecha: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuditoriaService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private injector = inject(EnvironmentInjector);
  private ngZone = inject(NgZone);

  private registrosState = signal<RegistroAuditoria[]>([]);
  readonly registros = this.registrosState.asReadonly();

  constructor() {
    this.escucharAuditoria();
  }

  private escucharAuditoria(): void {
    runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'auditoria');
      onSnapshot(ref, (snap) => {
        const lista = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as Omit<RegistroAuditoria, 'id'>) }))
          .sort((a, b) => b.fecha.localeCompare(a.fecha));

        this.ngZone.run(() => this.registrosState.set(lista));
      });
    });
  }

  async registrar(accion: RegistroAuditoria['accion'], codigoEquipo: string, detalle: string): Promise<void> {
    const email = this.authService.usuarioActual()?.email ?? 'sistema';
    await runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'auditoria');
      return addDoc(ref, {
        accion,
        codigoEquipo,
        detalle,
        usuarioEmail: email,
        fecha: new Date().toISOString()
      });
    });
  }
}