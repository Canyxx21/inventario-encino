import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExcelService, ResultadoImportacion } from '../../core/services/excel';

@Component({
  selector: 'app-importar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './importar.html',
  styleUrl: './importar.css'
})
export class Importar {
  excelService = inject(ExcelService);

  archivoSeleccionado = signal<File | null>(null);
  procesando = signal(false);
  resultado = signal<ResultadoImportacion | null>(null);

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.archivoSeleccionado.set(input.files[0]);
      this.resultado.set(null);
    }
  }

  async procesarImportacion(): Promise<void> {
    const archivo = this.archivoSeleccionado();
    if (!archivo) return;

    this.procesando.set(true);
    try {
      const res = await this.excelService.importarDesdeArchivo(archivo);
      this.resultado.set(res);
    } finally {
      this.procesando.set(false);
    }
  }
}