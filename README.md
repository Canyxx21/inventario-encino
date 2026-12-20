# Inventario Encino — IT Asset Management System

A Progressive Web App (PWA) built with Angular and Firebase to manage IT assets, QR labels, audits, maintenance logs, and Excel/PDF workflows.

## Key Features
- **Asset Management (`equipos`):** Full CRUD with list, detail view, and creation/edit forms.
- **QR Labels & Scanner (`etiquetas`, `escaner`):** Generate and scan QR codes to track equipment.
- **Audits & Reconciliation (`auditoria`, `careo`):** Verify physical assets against system records.
- **Maintenance Tracking (`mantenimientos`):** Log and monitor equipment maintenance history.
- **PDF & Excel Integration:** Automated responsibility documents (`responsiva-pdf.ts`), bulk imports (`importar`), and spreadsheet handling (`excel.ts`).
- **Role & Auth System:** Login, registration, user management, and route guards.

## Tech Stack
- **Frontend:** Angular (TypeScript, HTML, CSS), PWA (`ngsw-config.json`), SSR
- **Backend / Hosting:** Firebase Hosting & Database

## Local Setup
1. Clone the repository
2. Run `npm install`
3. Configure your Firebase credentials
4. Run `ng serve`
