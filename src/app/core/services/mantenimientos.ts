import { Injectable, inject, signal, EnvironmentInjector, runInInjectionContext, NgZone } from '@angular/core';
import {
  Firestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot
} from '@angular/fire/firestore';
import { AuditoriaService } from './auditoria';

export interface RegistroMantenimiento {
  id?: string;
  equipoCodigo: string;
  tipoServicio: 'Preventivo' | 'Correctivo' | 'Actualización';
  descripcion: string;
  tecnico: string;
  fecha: string;
  proximoMantenimiento?: string;
}

@Injectable({
  providedIn: 'root'
})
export class MantenimientosService {
  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private ngZone = inject(NgZone);
  private auditoria = inject(AuditoriaService);

  private registrosState = signal<RegistroMantenimiento[]>([]);
  readonly registros = this.registrosState.asReadonly();

  constructor() {
    this.escucharMantenimientos();
  }

  private escucharMantenimientos(): void {
    runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'mantenimientos');
      onSnapshot(ref, (snapshot) => {
        const lista = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RegistroMantenimiento, 'id'>)
          }))
          .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

        this.ngZone.run(() => {
          this.registrosState.set(lista);
        });
      });
    });
  }

  obtenerPorCodigo(codigo: string): RegistroMantenimiento[] {
    const limpio = codigo.trim().toUpperCase();
    return this.registrosState().filter(
      (r) => (r.equipoCodigo || '').toUpperCase() === limpio
    );
  }

  async registrar(datos: Omit<RegistroMantenimiento, 'id'>): Promise<void> {
    const codigoLimpio = datos.equipoCodigo.trim().toUpperCase();
    await runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'mantenimientos');
      return addDoc(ref, {
        ...datos,
        equipoCodigo: codigoLimpio
      });
    });

    await this.auditoria.registrar(
      'EDITAR',
      codigoLimpio,
      `Registró mantenimiento ${datos.tipoServicio}: ${datos.descripcion}`
    );
  }

  async eliminar(id: string, equipoCodigo: string): Promise<void> {
    await runInInjectionContext(this.injector, () => {
      return deleteDoc(doc(this.firestore, `mantenimientos/${id}`));
    });
    await this.auditoria.registrar('ELIMINAR', equipoCodigo, 'Eliminó un registro de mantenimiento');
  }
}
