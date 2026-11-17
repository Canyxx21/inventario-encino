import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Auth,
  authState,
  signInWithEmailAndPassword,
  signOut,
  User
} from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { UsuarioSistema, RolUsuario } from '../models/usuario.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private router = inject(Router);

  private usuarioState = signal<UsuarioSistema | null>(null);
  private cargandoState = signal<boolean>(true);

  readonly usuarioActual = this.usuarioState.asReadonly();
  readonly cargando = this.cargandoState.asReadonly();
  readonly estaAutenticado = computed(() => !!this.usuarioState());
  readonly rolActual = computed<RolUsuario | null>(() => this.usuarioState()?.rol ?? null);

  constructor() {
    authState(this.auth).subscribe(async (firebaseUser: User | null) => {
      if (firebaseUser) {
        try {
          await this.cargarPerfilUsuario(firebaseUser.uid, firebaseUser.email ?? '');
        } catch {
          this.usuarioState.set(null);
        }
      } else {
        this.usuarioState.set(null);
      }
      this.cargandoState.set(false);
    });
  }

  private async cargarPerfilUsuario(uid: string, email: string): Promise<void> {
    const userRef = doc(this.firestore, `usuarios/${uid}`);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as Omit<UsuarioSistema, 'uid'>;
      if (!data.activo) {
        await this.logout();
        throw new Error('Tu cuenta está desactivada. Contacta al administrador.');
      }
      this.usuarioState.set({ uid, ...data });
    } else {
      this.usuarioState.set({
        uid,
        email,
        nombre: email.split('@')[0],
        rol: 'consulta',
        activo: true
      });
    }
  }

  async login(email: string, password: string): Promise<void> {
    this.cargandoState.set(true);
    try {
      const cred = await signInWithEmailAndPassword(this.auth, email, password);
      await this.cargarPerfilUsuario(cred.user.uid, cred.user.email ?? '');
      await this.router.navigate(['/inicio']);
    } finally {
      this.cargandoState.set(false);
    }
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
    this.usuarioState.set(null);
    await this.router.navigate(['/login']);
  }

  tieneRol(rolesPermitidos: RolUsuario[]): boolean {
    const rol = this.rolActual();
    return rol ? rolesPermitidos.includes(rol) : false;
  }
}