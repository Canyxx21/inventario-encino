import { Component, inject, signal, EnvironmentInjector, runInInjectionContext, NgZone } from '@angular/core';
import { Firestore, collection, doc, updateDoc, onSnapshot } from '@angular/fire/firestore';
import { UsuarioSistema, RolUsuario } from '../../core/models/usuario.model';
import { AuthService } from '../../core/services/auth';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css'
})
export class Usuarios {
  private firestore = inject(Firestore);
  private injector = inject(EnvironmentInjector);
  private ngZone = inject(NgZone);
  authService = inject(AuthService);

  usuarios = signal<UsuarioSistema[]>([]);
  readonly roles: RolUsuario[] = ['admin', 'tecnico', 'consulta'];

  constructor() {
    runInInjectionContext(this.injector, () => {
      const ref = collection(this.firestore, 'usuarios');
      onSnapshot(ref, (snap) => {
        const lista = snap.docs.map(d => ({
          uid: d.id,
          ...(d.data() as Omit<UsuarioSistema, 'uid'>)
        }));
        this.ngZone.run(() => this.usuarios.set(lista));
      });
    });
  }

  async cambiarRol(uid: string, nuevoRol: string): Promise<void> {
    await runInInjectionContext(this.injector, () => {
      const ref = doc(this.firestore, `usuarios/${uid}`);
      return updateDoc(ref, { rol: nuevoRol as RolUsuario });
    });
  }

  async toggleActivo(usuario: UsuarioSistema): Promise<void> {
    await runInInjectionContext(this.injector, () => {
      const ref = doc(this.firestore, `usuarios/${usuario.uid}`);
      return updateDoc(ref, { activo: !usuario.activo });
    });
  }
}