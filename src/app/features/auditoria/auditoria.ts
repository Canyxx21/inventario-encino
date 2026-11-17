import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AuditoriaService } from '../../core/services/auditoria';

@Component({
  selector: 'app-auditoria',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.css'
})
export class Auditoria {
  auditoriaService = inject(AuditoriaService);
}