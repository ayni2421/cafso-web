# CAFSO Network — Web Frontend

Commercial Asset & Field-Service Orchestration Network — Web UI

## Overview

Single-page application built with React 18 (CDN), plain HTML/CSS/JS.
No build step required — just serve with Node.js.

## Tech Stack

- React 18 (via CDN, no bundler)
- Babel Standalone (JSX transform in browser)
- Pure CSS (no framework)
- Node.js HTTP server

## Role-Based Dashboards

| Role | Dashboard Features |
|------|--------------------|
| OrgAdmin | Service status, invite team members, org overview |
| Dispatcher | Work order queue, technician assignment |
| Technician | Assigned jobs, field execution, evidence upload |
| Supervisor | Verification queue, SLA monitoring |
| Asset Manager | Asset registry, risk scoring, maintenance plans |
| Inventory Manager | Stock levels, reorder alerts, procurement |
| Requester | Fault reporting, request tracking |

## Running

```bash
node server.js
```

Open: http://localhost:3000

## Backend API

Connects to the single backend in `../cafso-backend` on port 4000.
The API host is the host name that served the web page, for example `http://localhost:4000` or `http://127.0.0.1:4000`.

- API: http://localhost:4000
- API docs: http://localhost:4000/api/docs

Start the backend before you use the login, invite and asset screens.

## Environment

The API base URL uses the host name that served the page and port 4000.
Update `const API='http://'+API_HOST+':4000'` in `public/index.html`
to point to your deployed backend.
The web server only serves files inside `public/` and returns `index.html` for app routes.
