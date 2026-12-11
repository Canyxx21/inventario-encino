import { Injectable, inject, signal, EnvironmentInjector, runInInjectionContext, NgZone } from '@angular/core';
import {
  Firestore,
  collection,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  arrayUnion,
  arrayRemove
} from '@angular/fire/firestore';
import { Equipo, EstadoEquipo, ResponsivaFirmada } from '../models/equipo.model';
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
          const idsDisponiblesLegacy: string[] = [];

          const lista = snapshot.docs
            .map((d) => {
              const data = d.data() as Omit<Equipo, 'id'>;
              const esDisponible = (data.estado as string) === 'Disponible';
              if (esDisponible) {
                idsDisponiblesLegacy.push(d.id);
              }
              return {
                id: d.id,
                ...data,
                estado: (esDisponible ? 'Activo' : data.estado) as EstadoEquipo
              };
            })
            .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));

          this.ngZone.run(() => {
            this.equiposState.set(lista);
            this.cargandoState.set(false);
          });

          if (idsDisponiblesLegacy.length > 0) {
            this.migrarDisponiblesEnFirestore(idsDisponiblesLegacy);
          }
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

  private async migrarDisponiblesEnFirestore(ids: string[]): Promise<void> {
    try {
      await runInInjectionContext(this.injector, async () => {
        for (let i = 0; i < ids.length; i += 450) {
          const batch = writeBatch(this.firestore);
          const bloque = ids.slice(i, i + 450);
          for (const id of bloque) {
            const docRef = doc(this.firestore, `equipos/${id}`);
            batch.update(docRef, {
              estado: 'Activo',
              ultimaActualizacion: new Date().toISOString()
            });
          }
          await batch.commit();
        }
      });
    } catch (e) {
      console.warn('No se pudo actualizar estado legacy en Firestore:', e);
    }
  }

  async obtenerPorId(id: string): Promise<Equipo | null> {
    const snap = await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return getDoc(docRef);
    });

    if (!snap.exists()) return null;
    const data = snap.data() as Omit<Equipo, 'id'>;
    return {
      id: snap.id,
      ...data,
      estado: ((data.estado as string) === 'Disponible' ? 'Activo' : data.estado) as EstadoEquipo
    };
  }

  async crear(equipo: Omit<Equipo, 'id'>): Promise<string> {
    const ahora = new Date().toISOString();

    let codigoFinal = equipo.codigo ? equipo.codigo.trim().toUpperCase() : '';
    if (!codigoFinal) {
      let contador = this.equiposState().length + 1;
      const existentes = new Set(this.equiposState().map((e) => (e.codigo || '').toUpperCase()));

      do {
        codigoFinal = `ENC-TI-${String(contador).padStart(3, '0')}`;
        contador++;
      } while (existentes.has(codigoFinal));
    }

    const estadoFinal: EstadoEquipo =
      (equipo.estado as string) === 'Disponible' ? 'Activo' : equipo.estado;

    const docRef = await runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'equipos');
      return addDoc(ref, {
        ...equipo,
        estado: estadoFinal,
        codigo: codigoFinal,
        costo: Number(equipo.costo ?? 0),
        fechaRegistro: ahora,
        ultimaActualizacion: ahora
      });
    });

    await this.auditoria.registrar(
      'CREAR',
      codigoFinal,
      `Registró ${equipo.tipo} ${equipo.marca} ${equipo.modelo}`
    );

    return docRef.id;
  }

  async actualizar(id: string, datos: Partial<Equipo>): Promise<void> {
    const estadoFinal =
      (datos.estado as string) === 'Disponible' ? ('Activo' as EstadoEquipo) : datos.estado;

    await this.auditoria.registrar('EDITAR', datos.codigo ?? id, 'Actualizó datos del equipo');
    await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return updateDoc(docRef, {
        ...datos,
        ...(estadoFinal ? { estado: estadoFinal } : {}),
        ...(datos.codigo ? { codigo: datos.codigo.trim().toUpperCase() } : {}),
        ...(datos.costo !== undefined ? { costo: Number(datos.costo) } : {}),
        ultimaActualizacion: new Date().toISOString()
      });
    });
  }

  async agregarResponsivaFirmada(id: string, codigo: string, responsiva: ResponsivaFirmada): Promise<void> {
    await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return updateDoc(docRef, {
        responsivasFirmadas: arrayUnion(responsiva),
        ultimaActualizacion: new Date().toISOString()
      });
    });

    await this.auditoria.registrar(
      'EDITAR',
      codigo,
      `Adjuntó responsiva firmada (${responsiva.nombreArchivo}) para ${responsiva.responsable}`
    );
  }

  async eliminarResponsivaFirmada(id: string, codigo: string, responsiva: ResponsivaFirmada): Promise<void> {
    await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return updateDoc(docRef, {
        responsivasFirmadas: arrayRemove(responsiva),
        ultimaActualizacion: new Date().toISOString()
      });
    });

    await this.auditoria.registrar(
      'ELIMINAR',
      codigo,
      `Eliminó responsiva firmada (${responsiva.nombreArchivo})`
    );
  }

  async eliminar(id: string, codigo?: string): Promise<void> {
    await this.auditoria.registrar('ELIMINAR', codigo ?? id, 'Eliminó el equipo del inventario');
    await runInInjectionContext(this.injector, () => {
      const docRef = doc(this.firestore, `equipos/${id}`);
      return deleteDoc(docRef);
    });
  }

  async eliminarTodos(): Promise<void> {
    const todos = this.equiposState();
    if (todos.length === 0) return;

    await runInInjectionContext(this.injector, async () => {
      for (let i = 0; i < todos.length; i += 450) {
        const batch = writeBatch(this.firestore);
        const bloque = todos.slice(i, i + 450);

        for (const eq of bloque) {
          const docRef = doc(this.firestore, `equipos/${eq.id}`);
          batch.delete(docRef);
        }
        await batch.commit();
      }
    });

    await this.auditoria.registrar(
      'ELIMINAR',
      'MASIVO',
      `Vació el inventario completo (${todos.length} equipos eliminados)`
    );
  }
}
