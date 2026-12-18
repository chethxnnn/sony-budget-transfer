# R to R Budget Transfer — Vite + React + Tailwind CSS

## Run locally

```bash
npm install
npm run dev
```

Create a production build with `npm run build`, then preview it with `npm run preview`.

The signed-in user comes from the approuter (`/user-api/currentUser`). Locally the app runs as `Mahesh` (requester); open `http://localhost:5173/?user=Vishweshwar` to see the approver view.

## Deploy (Cloud Foundry)

```bash
mbt build
cf deploy mta_archives/rtor-budget-transfer_1.0.0.mtar
```

`mta.yaml` builds the UI, copies `dist` into `approuter/resources` and binds XSUAA (`xs-security.json`) and the destination service. The approuter forwards `/RTOR_CAPM/*` to the `RTOR_CAPM` destination (CAP service, kept in the separate `rtor-budget-transfer-capm` folder).

## Screens

- **Transfer dashboard** — stats, search, status / department / type filters, sorting, pagination, row selection, CSV download, drafts (open / delete).
- **New transfer** — request details, transfer details with financial-year amounts, attachments, approval flow preview, save draft and submit.
- **My approvals** — transfers waiting for the signed-in department head.
- **Transfer detail** — request summary, amounts by year, approval history and the approver's decision.

The role is derived from the signed-in user: department heads see *My approvals*, everyone else sees the requester screens.

## Project contents

- `src/App.jsx` — routes and page state.
- `src/components` — header (same animated header as the other P2P apps), form controls, table and approval workflow.
- `src/pages` — one file per screen.
- `src/services` — master data, lookups, signed-in user and transfer storage (browser storage until the CAP service is ready).
- `src/utils` — formatting, validation and helpers.
- `tailwind.config.js`, `postcss.config.js`, `vite.config.js` — build setup, same as invoice-routing.
