# CAFSO Web — React + TypeScript Frontend

Enterprise-style web application for the CAFSO Company Asset and Field Service Operations platform.

## Tech stack

- React 18 + TypeScript
- Vite build tool
- React Router
- Modular source files under `src/` (no single-file app, no CDN scripts)
- Plain CSS design system in `src/styles.css`
- Node.js static server (`server.js`) for the built files in `public/`

## Structure

```
cafso-web/
├── index.html              Vite HTML entry
├── src/
│   ├── main.tsx            App entry
│   ├── App.tsx             Routes and role guards
│   ├── styles.css          Design system and responsive layout
│   ├── lib/
│   │   ├── api.ts          API client, token refresh, file download, CSV export
│   │   ├── auth.tsx        Auth context, organization switching
│   │   └── format.ts       Labels, dates, badge mapping
│   ├── components/
│   │   ├── Layout.tsx      Sidebar, top bar, notifications, org switcher, profile
│   │   ├── Icon.tsx        Inline SVG icons
│   │   └── ui.tsx          Modal, badges, alerts, stat cards, toast
│   └── pages/
│       ├── Auth.tsx        Login, register, forgot/reset password, accept invite
│       ├── Dashboard.tsx   Role-aware operational overview
│       ├── Assets.tsx      Asset register, photo upload, detail and history
│       ├── Plans.tsx       Preventive maintenance plans
│       ├── WorkOrders.tsx  Fault report, dispatch, field execution, verification
│       ├── Inventory.tsx   Stock, reorder alerts, purchase requisitions
│       ├── Reports.tsx     KPIs, SLA, workload, risk assets, insights, CSV export
│       ├── Admin.tsx       Members, invitations, audit logs, company settings
│       └── Platform.tsx    Platform admin: verify, reject, suspend, activate orgs
├── public/                 Build output served by server.js
├── server.js               Static server with SPA fallback (no cache, no favicon)
└── package.json
```

## Commands

```bash
cd cafso-web
npm install
npm run dev        # Vite dev server on http://127.0.0.1:5173
npm run typecheck  # TypeScript check
npm run build      # Build to public/
npm start          # Serve public/ on http://localhost:3000 after build
```

The backend is expected on port 4000 of the same host name. To use another API URL, set `VITE_API_URL` before `npm run build`.

## User interface

- Left sidebar with permission-aware sections: Overview, Operations, Asset Management, Inventory, Insights, Administration, Platform.
- Top bar with module search (Ctrl + K), organization switcher, notifications, user profile.
- Responsive layout: sidebar becomes a drawer on narrow screens; tables scroll inside their panel.
- Role-based workspaces for Organization Admin, Asset Manager, Maintenance Manager, Dispatcher, Technician, Inventory Manager, Supervisor, Requester and Platform Admin.

## API docs

Start the backend and open http://localhost:4000/api/docs.
