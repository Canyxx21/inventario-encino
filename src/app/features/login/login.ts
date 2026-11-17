import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule,RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  enviando = signal(false);
  errorMsg = signal<string | null>(null);

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) return;

    this.enviando.set(true);
    this.errorMsg.set(null);

    const { email, password } = this.loginForm.getRawValue();

    try {
      await this.authService.login(email, password);
    } catch (error: any) {
      if (error?.code === 'auth/invalid-credential') {
        this.errorMsg.set('Correo o contraseña incorrectos.');
      } else {
        this.errorMsg.set(error?.message || 'Error al iniciar sesión.');
      }
    } finally {
      this.enviando.set(false);
    }
  }
}