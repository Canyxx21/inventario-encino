import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth, createUserWithEmailAndPassword } from '@angular/fire/auth';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registro.html',
  styleUrl: './registro.css'
})
export class Registro {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private firestore = inject(Firestore);

  cargando = signal(false);
  mensajeExito = signal(false);
  errorMsg = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    nombre: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  async onSubmit(): Promise<void> {
    if (this.form.invalid) return;

    const { nombre, email, password } = this.form.getRawValue();
    
    // Opción B: Validación estricta de dominio institucional
    if (!email.toLowerCase().endsWith('@encino.edu.mx')) {
      this.errorMsg.set('Solo se permiten correos institucionales terminados en @encino.edu.mx');
      return;
    }

    this.cargando.set(true);
    this.errorMsg.set(null);

    try {
      // Crear cuenta en Auth
      const cred = await createUserWithEmailAndPassword(this.auth, email, password);
      
      // Opción A: Guardar en Firestore con activo: false y rol por defecto 'consulta'
      const userRef = doc(this.firestore, `usuarios/${cred.user.uid}`);
      await setDoc(userRef, {
        email,
        nombre,
        rol: 'consulta',
        activo: false
      });

      this.mensajeExito.set(true);
      this.form.reset();
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        this.errorMsg.set('Este correo electrónico ya se encuentra registrado.');
      } else {
        this.errorMsg.set('Ocurrió un error al procesar el registro.');
      }
    } finally {
      this.cargando.set(false);
    }
  }
}