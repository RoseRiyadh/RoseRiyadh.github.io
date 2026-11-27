# BBX — Business Wallet

[Live case study](https://roseriyadh.github.io/bbx-business-wallet/) · [Interactive wallet demo](https://roseriyadh.github.io/bbx-business-wallet/demo.html)

A portfolio case study and interactive professional networking wallet. Backend development and system design credit: **Rose R. Salim**.

Based on the [original BBX product brief](https://iroseriyadh.notion.site/Business-Wallet-BBX-97d2b4c5ace940d788d6b934a0235c73). The source brief credits Mohammed Falah Musad, Hassan Ali Hashim (Flutter developer), and Rose Riyadh Salim (backend developer). This web presentation is a portfolio reinterpretation. It does not claim sole ownership of the original team project.

## Experience

- `dist/index.html`: product story, contribution, conceptual architecture, demo scope and roadmap.
- `dist/demo.html`: fictional contact wallet with search, category filters, favorites, private notes, card creation/editing/removal, theme previews, shareable cards and vCard downloads.
- Mobile layout, keyboard-accessible controls and dialogs, and reduced-motion support.

## Run locally

Requires Node.js 20+ for checks and Python 3 for the preview. No npm dependencies.

```sh
npm run dev
# http://localhost:3000
npm test
```

## Publish on GitHub Pages

The `bbx-source` branch contains the standalone project. To publish an update, run `npm test`, then commit the contents of `dist/` to the [bbx-business-wallet directory on main](https://github.com/RoseRiyadh/RoseRiyadh.github.io/tree/main/bbx-business-wallet). GitHub Pages deploys that branch.

## Deploy on Vercel

Import this repository in Vercel. The committed `vercel.json` sets the framework to Other, runs `npm run build`, and publishes `dist/`. No environment variables or database are required.

## Honest scope

This is a front-end demonstration, not the original Laravel/Flutter production platform. Authentication, OTP delivery, company verification, cloud storage, QR scanning, ratings, notifications, follows, and integrations are roadmap concepts. The Laravel/Sanctum/JWT architecture is described from the brief; these services are not implemented in this demo.

All seeded people, companies, addresses, and numbers are illustrative. No backend, analytics, or tracking is included. Fonts load from Google Fonts with system fallbacks.

## Data and sharing

Local changes persist under `bbx-wallet-demo-v1` in browser localStorage. Use **Reset demo data** to restore the sample workspace. Private notes and favorite states never enter shared card URLs or vCards. Shared links encode the visible contact fields in their URL fragment; anyone with the link can view those fields. Previously shared links are immutable snapshots and cannot be revoked by changing or deleting the local card. Cards are self-described and unverified. Avoid real or sensitive contact data in this public demo.

## Technology

Semantic HTML, responsive CSS, dependency-free JavaScript, localStorage, native dialogs, Clipboard API, Blob downloads, UTF-8 share payloads, and vCard 3.0 output. `scripts/check.mjs` checks source completeness, local asset references, metadata, JavaScript syntax, and Vercel output configuration.

## Validation

`npm test` also runs isolated wallet behavior checks covering search, category filters, favorites and notes persistence, share payload privacy, Unicode names, HTML escaping, corrupt-data recovery, invalid share links, vCard escaping, and UTF-8 line folding.
