import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EquiposService } from '../../../core/services/equipos';
import { EstadoEquipo, TipoEquipo } from '../../../core/models/equipo.model';

@Component({
  selector: 'app-formulario-equipo',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './formulario.html',
  styleUrl: './formulario.css'
})
export class Formulario implements OnInit {
  private fb = inject(FormBuilder);
  private equiposService = inject(EquiposService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  equipoId = signal<string | null>(null);
  guardando = signal(false);

  readonly tipos: TipoEquipo[] = [
    'Laptop',
    'PC Escritorio',
    'Monitor',
    'Ipads',
    'Televisor',
    'Bocina',
    'Microfono',
    'Camara',
    'Impresora',
    'Red / Switch',
    'Teléfono',
    'Otro'
  ];

  readonly estados: EstadoEquipo[] = [
    'Activo',
    'En reparación',
    'Baja'
  ];

  form = this.fb.nonNullable.group({
    codigo: [''],
    tipo: ['Laptop' as TipoEquipo, Validators.required],
    marca: ['', Validators.required],
    modelo: ['', Validators.required],
    serie: ['', Validators.required],
    ubicacion: ['', Validators.required],
    responsable: ['', Validators.required],
    estado: ['Activo' as EstadoEquipo, Validators.required],
    costo: [0],
    notas: ['']
  });

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.equipoId.set(id);
      const equipo = await this.equiposService.obtenerPorId(id);
      if (equipo) {
        const estadoNormalizado: EstadoEquipo =
          (equipo.estado as string) === 'Disponible' ? 'Activo' : equipo.estado;

        this.form.patchValue({
          codigo: equipo.codigo,
          tipo: equipo.tipo,
          marca: equipo.marca,
          modelo: equipo.modelo,
          serie: equipo.serie,
          ubicacion: equipo.ubicacion,
          responsable: equipo.responsable,
          estado: estadoNormalizado,
          costo: equipo.costo ?? 0,
          notas: equipo.notas ?? ''
        });
      }
    }
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) return;

    this.guardando.set(true);
    const datos = this.form.getRawValue();

    try {
      const id = this.equipoId();
      if (id) {
        await this.equiposService.actualizar(id, datos);
      } else {
        await this.equiposService.crear(datos);
      }
      await this.router.navigate(['/equipos']);
    } finally {
      this.guardando.set(false);
    }
  }
}
