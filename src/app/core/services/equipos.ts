import { Injectable, inject, signal, EnvironmentInjector, runInInjectionContext, NgZone } from '@angular/core';
import {
  Firestore,
  collection,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from '@angular/fire/firestore';
import { Equipo } from '../models/equipo.model';
import { AuditoriaService } from './auditoria';

@Injectable({
  providedIn: 'root'
})
export class EquiposService {
  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private ngZone = inject(NgZone);
private auditoria = inject(AuditoriaService);
  private equiposState = signal<Equipo[]>([]);
  private cargandoState = signal<boolean>(true);

  readonly equipos = this.equiposState.asReadonly();
  readonly cargando = this.cargandoState.asReadonly();

  constructor() {
    this.escucharEquipos();
  }

  private escucharEquipos(): void {
    runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'equipos');

      onSnapshot(
        ref,
        (snapshot) => {
          const lista = snapshot.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Equipo, 'id'>)
            }))
            .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));

          this.ngZone.run(() => {
            this.equiposState.set(lista);
            this.cargandoState.set(false);
          });
        },
        (error) => {
          console.error('Error escuchando colección equipos:', error);
          this.ngZone.run(() => {
            this.cargandoState.set(false);
          });
        }
      );
    });
  }

  async obtenerPorId(id: string): Promise<Equipo | null> {
    const snap = await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return getDoc(docRef);
    });

    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Equipo, 'id'>) };
  }

  async crear(equipo: Omit<Equipo, 'id'>): Promise<string> {
  const ahora = new Date().toISOString();
  
  // Si no trae código o viene vacío, lo generamos en automático
  let codigoFinal = equipo.codigo ? equipo.codigo.trim().toUpperCase() : '';
  if (!codigoFinal) {
    const totalActual = this.equiposState().length + 1;
    codigoFinal = `ENC-TI-${String(totalActual).padStart(3, '0')}`;
    
    // Asegurar que no se repita si hubo eliminaciones
    const existentes = new Set(this.equiposState().map(e => e.codigo));
    let i = totalActual;
    while (existentes.has(codigoFinal)) {
      i++;
      codigoFinal = `ENC-TI-${String(i).padStart(3, '0')}`;
    }
  }

  const docRef = await runInInjectionContext(this.injector, () => {
    const ref = collection(this.firestore, 'equipos');
    return addDoc(ref, {
      ...equipo,
      codigo: codigoFinal,
      fechaRegistro: ahora,
      ultimaActualizacion: ahora
    });
  });

  await this.auditoria.registrar('CREAR', codigoFinal, `Registró automáticamente ${equipo.tipo} ${equipo.marca} ${equipo.modelo}`);
  return docRef.id;
}

  async actualizar(id: string, datos: Partial<Equipo>): Promise<void> {
    await this.auditoria.registrar('EDITAR', datos.codigo ?? id, 'Actualizó datos del equipo');
    await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return updateDoc(docRef, {
        ...datos,
        ...(datos.codigo ? { codigo: datos.codigo.trim().toUpperCase() } : {}),
        ultimaActualizacion: new Date().toISOString()
      });
    });
    
  }

  async eliminar(id: string): Promise<void> {
    await this.auditoria.registrar('ELIMINAR', id, 'Eliminó el equipo del inventario');
    await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return deleteDoc(docRef);
    });
  }
}