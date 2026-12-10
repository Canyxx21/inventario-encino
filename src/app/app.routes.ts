import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';
import { MainLayout } from './core/layout/main-layout/main-layout';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then(m => m.Login)
  },
  {
    path: 'registro',
    loadComponent: () => import('./features/registro/registro').then(m => m.Registro)
  },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'inicio',
        loadComponent: () => import('./features/inicio/inicio').then(m => m.Inicio)
      },
      {
        path: 'equipos',
        children: [
          {
            path: '',
            loadComponent: () => import('./features/equipos/lista/lista').then(m => m.Lista)
          },
          {
            path: 'nuevo',
            canActivate: [roleGuard(['admin', 'tecnico'])],
            loadComponent: () => import('./features/equipos/formulario/formulario').then(m => m.Formulario)
          },
          {
            path: 'editar/:id',
            canActivate: [roleGuard(['admin', 'tecnico'])],
            loadComponent: () => import('./features/equipos/formulario/formulario').then(m => m.Formulario)
          },
          {
            path: 'detalle/:codigo',
            loadComponent: () => import('./features/equipos/detalle/detalle/detalle').then(m => m.DetalleEquipo)
          }
        ]
      },
      {
        path: 'escaner',
        loadComponent: () => import('./features/escaner/escaner').then(m => m.Escaner)
      },
      {
        path: 'etiquetas',
        canActivate: [roleGuard(['admin', 'tecnico'])],
        loadComponent: () => import('./features/etiquetas/etiquetas').then(m => m.Etiquetas)
      },
      {
        path: 'importar',
        canActivate: [roleGuard(['admin', 'tecnico'])],
        loadComponent: () => import('./features/importar/importar').then(m => m.Importar)
      },
      {
        path: 'reportes',
        loadComponent: () => import('./features/reportes/reportes').then(m => m.Reportes)
      },
      {
        path: 'careo',
        canActivate: [roleGuard(['admin', 'tecnico'])],
        loadComponent: () => import('./features/careo/careo').then(m => m.Careo)
      },
      {
        path: 'auditoria',
        canActivate: [roleGuard(['admin'])],
        loadComponent: () => import('./features/auditoria/auditoria').then(m => m.Auditoria)
      },
      {
        path: 'usuarios',
        canActivate: [roleGuard(['admin'])],
        loadComponent: () => import('./features/usuarios/usuarios').then(m => m.Usuarios)
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' }
    ]
  },
  { path: '**', redirectTo: 'inicio' }
];
