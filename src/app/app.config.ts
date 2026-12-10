import { ApplicationConfig, provideBrowserGlobalErrorListeners, isDevMode } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getAuth, provideAuth } from '@angular/fire/auth';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';

const firebaseConfig = {
  apiKey: "AIzaSyDIm5yV4PTyONrYe1t1bBkFs21TCRD0APA",
  authDomain: "inventario-encino.firebaseapp.com",
  projectId: "inventario-encino",
  storageBucket: "inventario-encino.firebasestorage.app",
  messagingSenderId: "992108989745",
  appId: "1:992108989745:web:ad33b35914e850124ef410",
  measurementId: "G-K51WEKWK77"
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideClientHydration(withEventReplay()),
    provideFirebaseApp(() => initializeApp(firebaseConfig)),
    provideAuth(() => getAuth()),
    provideFirestore(() => getFirestore()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
};
