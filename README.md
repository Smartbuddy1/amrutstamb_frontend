# Amrut Sthambh frontend

Amrut Sthambh is a browser-local demonstration of an automated public shower management system. It uses React 18, Vite 5, React Router 6, the existing CSS theme, Lucide, Recharts, and React Hot Toast. The existing interface supplied the navy sidebar, top header, company assets, serif typography, light and dark theme, modal styling, and footer. Its dashboard held sample cards and it had no operational management routes. The original login depended on a remote endpoint. The demo entry now retains the brand and opens the dashboard without collecting credentials.

## Run locally

From the repository root:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

The local URL is `https://localhost:5175/`. Vite uses a self-signed development certificate. The local SSL plugin and the default port are inherited from the original setup. On a shell without PowerShell’s script restriction, use `npm` in place of `npm.cmd`. An existing complete `node_modules/` installation can run the project directly.

```powershell
npm.cmd test
npm.cmd run lint --if-present
npm.cmd run build
npm.cmd run test:browser
npm.cmd run preview
```

The frontend has no configured lint script. The Edge browser check uses the built `dist/` output, port 4188 for Vite Preview, and port 9337 for Edge DevTools. Set `AMRUT_EDGE_PATH` if Edge is installed outside the standard Windows location. Test downloads and browser profiles are written to the ignored `.verification/` folder. The browser check requires Node with native WebSocket support, such as Node 22 or later.

## Layout and implemented pages

```text
repository/
  frontend/
    public/                  Existing public brand images
    src/
      assets/                Existing bundled brand images
      components/            Layout, footer, modal, shared forms and tables
      context/               React state subscription and demo clock
      mock/                  Shared demo records
      pages/                 Management, reporting, and public routes
      services/              Storage operations, selectors, and analytics
      styles/                Responsive additions to the existing stylesheet
      utils/                 PDF and native XLSX generation
    test/                    Node tests and Edge browser checks
    .env.example
    package.json
    vite.config.js
    vercel.json
  backend/                   Empty folder reserved for a later phase
```

| Area | Pages and actions |
| --- | --- |
| Dashboard | Inventory, transactions, revenue, paid usage, sessions, device status, alerts, QR scans, filters, and charts |
| Projects | Create, view, edit, activate, deactivate, archive, project detail tabs, and project QR |
| Amrut Sthambhs | Create and edit devices, view detail tabs, control demo availability and payments, and inspect transaction and usage history |
| QR Management | Project and Sthambh tabs, scannable preview, PNG and PDF, print, copy link, enable, disable, confirmed regeneration, and QR transaction history |
| Configuration | Payments and duration configured independently at project default, individual, selected, or entire-project scope. Reset devices to inherited defaults and view configuration history |
| Public checkout | Project and individual QR routes, device availability, outcome simulation, timed shower activation, and session completion |
| Operations | Device monitoring with grid and table layouts, transactions and PDF receipts, alerts, maintenance, users, and activity logs |
| Reports and settings | Filtered report previews, PDF, Excel and print, company and display settings, demo roles, and confirmed demo reset |

## Demo records and workflows

- `projects` and `devices` hold installation metadata, status, defaults, optional device overrides, and independent QR tokens. A device belongs to one project.
- `scans` tracks opens of recognized payment links. `transactions` tracks payment attempts and snapshots the amount and duration when the attempt starts. Successful transactions are counted as paid usage. A paid usage count represents payment activity and can include repeat visitors. Refunds are excluded from net revenue.
- `sessions` tracks activation and start and end timestamps. The browser recalculates the countdown from these timestamps and reconciles due payments and sessions on load, focus, and while open. A successful payment can yield a failed activation. A failed or cancelled payment leaves no running session.
- `maintenance`, `alerts`, `users`, `activity`, and `settings` support operations and audit history. Open maintenance and manually selected maintenance mode make a device unavailable for checkout. Configuration activity records capture previous and updated values. Demo operator selection affects the displayed role and attribution. Role controls are browser-local demonstration features.
- Data persists under `amrut-sthambh-demo-v1` in localStorage. Same-origin tabs receive updates through storage events. Browsers with Web Locks serialize mutations across tabs. Checkout uses sessionStorage to resume the current attempt after refresh. Reset Demo Data restores the shared seed.

### QR links

Project codes open `/pay/project/:token`. Individual codes open `/pay/sthambh/:token`. A project checkout displays its devices and selects the only eligible Sthambh automatically when applicable. The QR token stays the same when price or duration changes. Regeneration creates a replacement token and expires the old one in the current browser store.

Set `VITE_PUBLIC_FRONTEND_URL` to the actual reachable address before generating codes for another device. Configure your static host to serve `index.html` for routes such as `/pay/project/…`. If hosted beneath a path, set `VITE_BASE_PATH` and include that path in `VITE_PUBLIC_FRONTEND_URL`. A localhost address works on its host computer.

Seeded codes use stable tokens and open against the demo dataset in any browser that can reach the app. New and regenerated codes, changes to pricing or availability, and scans and transactions live in the browser profile and origin that recorded them. A different phone or browser has its own local dataset. Shared QR resolution, revocation, and reporting across devices require a backend.

### Exports

Filtered exports include all matching rows, including rows outside the displayed pagination page. PDFs use jsPDF and AutoTable, the existing company logo, demo branding, filters, generation time, summary information, and page numbers. XLSX files use native Open XML records with numeric amounts, formatted date cells, and a separate summary worksheet. The `fflate` package, already in the lockfile through jsPDF, is now an explicit frontend dependency for packaging XLSX files. QR images use the existing `qrcode.react` dependency.

## Integration points for Phase 2

- Replace browser storage operations in `src/services/demo.js` with project, device, configuration, QR, payment, notification, user, and maintenance adapters. Keep the same IDs and references where useful for migration.
- Resolve public QR tokens and availability server-side, including regeneration, revocation, and cross-device behavior. Use a shared, server-authoritative data source.
- Use server-verified payment results, idempotency, and authoritative activation timestamps. Integrate real device telemetry and commands behind the device service.
- Replace demo role selection with server-side authentication and authorization. Add report endpoints as record volumes outgrow browser-local reporting. Wire analytics in `src/services/reports.js` to the shared reporting source.
- Demo currency settings change display formatting. Device downtime in this phase is estimated from the last recorded simulated heartbeat. The browser records QR page opens and therefore does not distinguish a camera scan from another visit to the payment URL.

## Source changes

The existing application, public assets, configuration files, and local frontend dependencies were moved into `frontend/`. Active changes include `src/App.jsx`, `src/main.jsx`, `src/components/Layout.jsx`, `src/components/Footer.jsx`, `src/components/Modal.jsx`, `src/pages/Login.jsx`, `src/pages/Dashboard.jsx`, `src/utils/exportUtils.js`, `index.html`, `package.json`, `package-lock.json`, `vite.config.js`, and `vercel.json`. The root ignore file covers dependencies, generated builds, local environment values, and test artifacts.

New files include:

- `src/components/DemoUI.jsx`, `src/context/DemoContext.jsx`, and `src/styles/demo.css`
- `src/mock/seed.js`, `src/services/demo.js`, `src/services/selectors.js`, and `src/services/reports.js`
- `src/pages/Management.jsx`, `src/pages/QrManagement.jsx`, `src/pages/Configuration.jsx`, `src/pages/CustomerPayment.jsx`, `src/pages/Transactions.jsx`, `src/pages/Monitoring.jsx`, `src/pages/Operations.jsx`, `src/pages/Reports.jsx`, and `src/pages/Settings.jsx`
- `src/utils/workbook.js`, `test/demo.test.js`, `test/browser-smoke.mjs`, `.env.example`, and this README


## Verification

The Node suite checks QR uniqueness and revocation, inherited and overridden configuration, payment and activation outcomes, session persistence, maintenance availability, dashboard aggregates, and XLSX record types. The production Edge check covers navigation, data entry, QR downloads, checkout and countdown reload, management updates, filtered report and file generation, and desktop, tablet, and mobile layouts. Phone-camera scans require a reachable deployment and a browser with the corresponding demo records.
