# Sterlitee ERP (Demo)

A white-labeled, static demo of an ERPNext-style desk for **Sterlitee** real estate, with mock data for Bengaluru projects (Sarjapur Road, Hennur Road, Devanahalli, Whitefield, Kanakapura Road, Hebbal).

UI and workflow are modelled on [ERPNext](https://github.com/frappe/erpnext) (GPL-3.0). ERPNext itself is a Python/Frappe server app and can't run on GitHub Pages, so this repo is a client-side demo only. All data is fictional and generated in `data.js`.

## Modules
- **Home**: KPIs, monthly collections, lead sources, inventory by project
- **Sales & CRM**: Leads, Site Visits, Bookings, Customers, Channel Partners
- **Projects**: project cards with RERA numbers, unit inventory, construction tasks
- **Accounts**: payment receipts by milestone, GST, receivables
- **Procurement**: purchase orders and suppliers (GSTIN)
- **HR**: employees

## Run locally
```bash
python3 -m http.server 8000
```

## Deploy
GitHub Pages: go to **Settings → Pages → Source: GitHub Actions**. The workflow in `.github/workflows/pages.yml` deploys on every push.
