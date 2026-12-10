import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EquiposService } from '../../../../core/services/equipos';
import { MantenimientosService } from '../../../../core/services/mantenimientos';
import { ResponsivaPdfService } from '../../../../core/services/responsiva-pdf';
import { AuthService } from '../../../../core/services/auth';

@Component({
  selector: 'app-detalle-equipo',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './detalle.html'
})
export class DetalleEquipo implements OnInit {
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  equiposService = inject(EquiposService);
  mantenimientosService = inject(MantenimientosService);
  responsivaService = inject(ResponsivaPdfService);
  authService = inject(AuthService);

  codigoParam = signal<string>('');
  guardandoMant = signal<boolean>(false);

  equipo = computed(() => {
    const cod = this.codigoParam().trim().toUpperCase();
    return this.equiposService.equipos().find(
      (e) => (e.codigo || '').toUpperCase() === cod
    ) ?? null;
  });

  historialMantenimientos = computed(() => {
    const cod = this.codigoParam();
    if (!cod) return [];
    return this.mantenimientosService.obtenerPorCodigo(cod);
  });

  formMant = this.fb.nonNullable.group({
    tipoServicio: ['Preventivo' as 'Preventivo' | 'Correctivo' | 'Actualización', Validators.required],
    fecha: [new Date().toISOString().slice(0, 10), Validators.required],
    proximoMantenimiento: [''],
    tecnico: ['Gerardo Olivera Bussón', Validators.required],
    descripcion: ['', Validators.required]
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const cod = params.get('codigo') ?? '';
      this.codigoParam.set(cod.toUpperCase());
    });
  }

  async descargarResponsiva(): Promise<void> {
    const eq = this.equipo();
    if (eq) {
      await this.responsivaService.generarCartaResponsiva(eq);
    }
  }

  async guardarMantenimiento(): Promise<void> {
    const eq = this.equipo();
    if (!eq || this.formMant.invalid) return;

    this.guardandoMant.set(true);
    try {
      const val = this.formMant.getRawValue();
      await this.mantenimientosService.registrar({
        equipoCodigo: eq.codigo,
        tipoServicio: val.tipoServicio,
        fecha: val.fecha,
        proximoMantenimiento: val.proximoMantenimiento || undefined,
        tecnico: val.tecnico,
        descripcion: val.descripcion
      });

      this.formMant.patchValue({
        descripcion: '',
        proximoMantenimiento: ''
      });
    } finally {
      this.guardandoMant.set(false);
    }
  }
}
