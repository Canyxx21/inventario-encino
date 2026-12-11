import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EquiposService } from '../../../../core/services/equipos';
import { MantenimientosService } from '../../../../core/services/mantenimientos';
import { ResponsivaPdfService } from '../../../../core/services/responsiva-pdf';
import { AuthService } from '../../../../core/services/auth';
import { ResponsivaFirmada } from '../../../../core/models/equipo.model';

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

  // Estados para responsivas firmadas
  subiendoResponsiva = signal<boolean>(false);
  notaResponsiva = signal<string>('');
  archivoSeleccionado = signal<File | null>(null);
  errorArchivo = signal<string | null>(null);

  equipo = computed(() => {
    const cod = this.codigoParam().trim().toUpperCase();
    return this.equiposService.equipos().find(
      (e) => (e.codigo || '').toUpperCase() === cod
    ) ?? null;
  });

  responsivasGuardadas = computed(() => {
    const lista = this.equipo()?.responsivasFirmadas ?? [];
    return [...lista].reverse();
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

  onSeleccionarResponsiva(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.errorArchivo.set(null);

    if (!input.files || input.files.length === 0) {
      this.archivoSeleccionado.set(null);
      return;
    }

    const file = input.files[0];
    const esPdf = file.type === 'application/pdf';
    const esImagen = file.type.startsWith('image/');

    if (!esPdf && !esImagen) {
      this.errorArchivo.set('Formato no válido. Sube un archivo PDF o una fotografía (JPG/PNG).');
      this.archivoSeleccionado.set(null);
      return;
    }

    if (esPdf && file.size > 750 * 1024) {
      this.errorArchivo.set('El PDF pesa más de 750 KB. Comprímelo o súbelo como foto.');
      this.archivoSeleccionado.set(null);
      return;
    }

    this.archivoSeleccionado.set(file);
  }

  private leerArchivoComoDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
      reader.readAsDataURL(file);
    });
  }

  private comprimirImagen(file: File): Promise<{ dataUrl: string; tipoMime: string }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('No se pudo procesar la imagen'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
          resolve({ dataUrl, tipoMime: 'image/jpeg' });
        };
        img.onerror = () => reject(new Error('Imagen inválida'));
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Error leyendo imagen'));
      reader.readAsDataURL(file);
    });
  }

  async guardarResponsivaFirmada(fileInput: HTMLInputElement): Promise<void> {
    const eq = this.equipo();
    const file = this.archivoSeleccionado();
    if (!eq || !eq.id || !file) return;

    this.subiendoResponsiva.set(true);
    this.errorArchivo.set(null);

    try {
      let dataUrl = '';
      let tipoMime = file.type;

      if (file.type.startsWith('image/')) {
        const comprimida = await this.comprimirImagen(file);
        dataUrl = comprimida.dataUrl;
        tipoMime = comprimida.tipoMime;
      } else {
        dataUrl = await this.leerArchivoComoDataUrl(file);
      }

      if (dataUrl.length > 900_000) {
        this.errorArchivo.set('El archivo procesado excede el límite permitido (900 KB). Reduce la resolución.');
        return;
      }

      const nuevaResponsiva: ResponsivaFirmada = {
        id: `${Date.now()}`,
        nombreArchivo: file.name,
        tipoMime,
        fechaSubida: new Date().toISOString().slice(0, 10),
        responsable: eq.responsable || 'Sin asignar',
        notas: this.notaResponsiva().trim() || undefined,
        dataUrl
      };

      await this.equiposService.agregarResponsivaFirmada(eq.id, eq.codigo, nuevaResponsiva);

      this.archivoSeleccionado.set(null);
      this.notaResponsiva.set('');
      fileInput.value = '';
    } catch (err) {
      console.error('Error subiendo responsiva:', err);
      this.errorArchivo.set('Ocurrió un error al guardar el documento en la nube.');
    } finally {
      this.subiendoResponsiva.set(false);
    }
  }

  verResponsiva(resp: ResponsivaFirmada): void {
    const win = window.open();
    if (!win) {
      this.descargarResponsivaGuardada(resp);
      return;
    }

    if (resp.tipoMime === 'application/pdf') {
      win.document.write(
        `<iframe src="${resp.dataUrl}" frameborder="0" style="border:0; top:0; left:0; bottom:0; right:0; width:100%; height:100%;" allowfullscreen></iframe>`
      );
    } else {
      win.document.write(
        `<html><head><title>${resp.nombreArchivo}</title></head><body style="margin:0; background:#0f172a; display:flex; justify-content:center; align-items:center;"><img src="${resp.dataUrl}" style="max-width:100%; max-height:100vh;" /></body></html>`
      );
    }
  }

  descargarResponsivaGuardada(resp: ResponsivaFirmada): void {
    const link = document.createElement('a');
    link.href = resp.dataUrl;
    link.download = resp.nombreArchivo;
    link.click();
  }

  async eliminarResponsiva(resp: ResponsivaFirmada): Promise<void> {
    const eq = this.equipo();
    if (!eq || !eq.id) return;
    if (confirm(`¿Eliminar la responsiva firmada "${resp.nombreArchivo}" de este equipo?`)) {
      await this.equiposService.eliminarResponsivaFirmada(eq.id, eq.codigo, resp);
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
