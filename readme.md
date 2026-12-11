# Image On — React and Next.js conversion

## Customer order status

`/order-status` displays the order list with invoice number, status, and production due date. Ready for Pickup is first, followed by Waiting for Garments, In Production, and EMB - In Production. Invoice numbers are sorted numerically in each group. The search bar filters by full or partial invoice number; clearing it restores the full list. The four-status filter and production due date cutoff of December 3, 2026 still apply. Customer last names appear beneath invoice numbers; full names are excluded from the public list response.

The Next.js app now lives directly in the `imageon-site` repository root. Its source, assets, scripts, and runtime configuration no longer require a `new-site` subfolder. Local customer exports and credentials remain excluded from Git.

Local folder imports write an ignored `.local/order-status.json` snapshot atomically. Hosted `/sync` requires the existing manager dashboard password, then accepts a CSV/XLSX upload. Successful hosted imports atomically replace the `orderStatus/current` Firestore document; full customer names and the source spreadsheet are not stored there. The browser receives an eight-hour Secure, HttpOnly, SameSite=Strict session cookie. Import and sign-in requests require matching origins. Invalid files preserve the previous snapshot and timestamp. No daily schedule is active. Browser scraping and its write endpoint have been retired; remove the old extension from Chrome to stop any already-loaded worker. The retired helper clears its alarms when reloaded.

The hosted server cannot read the shop computer's folder: choose a file on `/sync` and click **Upload and sync**. `ORDER_STATUS_STORE=firestore` enables persistent hosted storage, and `ORDER_SYNC_PASSWORD` references the existing `LEADS_DASHBOARD_PASSWORD` secret. The deployment includes `content/deployed-order-status.json` as the initial fallback before the first cloud import. Local imports continue to use `.local/order-status.json`.

Deploy from this repository root with `npx firebase-tools deploy --only apphosting --project imageonsd-af038`. Firebase App Hosting uses `.` as its source root. Runtime settings are in `apphosting.yaml`. The root Firebase configuration targets only the existing App Hosting backend; it does not deploy or delete the separate legacy Hosting site or Functions. If configuring a Git-connected backend, set its application root to `/`.

Run `node --test scripts/order-status.test.mjs` with the development server running to check filtering, numeric sorting, CSV parsing, folder sync, failed-upload preservation, and rejection of browser-helper writes. The integration test imports the real project-folder spreadsheet and updates the sync timestamp.

This app preserves the design and content of https://imageonsd.com/. It does **not** apply the earlier redesign.

## Run

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000.

```sh
npm run build
npm start
```

Use Node.js 22, as specified in `package.json`. Deploy to a Next.js-compatible host. The obsolete root Eleventy project and FTP deployment workflows have been removed.

## What is preserved

- 87 retained pages from the live website, including the homepage, services, locations, articles, pricing tools, and manager dashboard. Designer and Engraving navigation, promotional links, and service pages have been removed.
- The original DOM structure, CSS, responsive breakpoints, text, images, header, footer, hours, map, and form fields.
- The exact catalog URL: https://www.companycasuals.com/imageon/start.jsp, including its new-tab behavior and flashing appearance.
- Original navigation, phone/email links, quote anchors, gallery, and FAQs. The Banners page includes the signs shop below the catalog link. Its bottom banner/contact footer and scrollbar tracks are hidden. Its height follows the full product content so the main page handles scrolling.
- Existing Firebase quote and authenticated dashboard endpoints and request formats.
- Existing calculator formulas, configuration saving, and quantity pricing.

The pages are server-rendered by Next.js. `html-react-parser` converts the preserved markup into React elements. Forms, FAQ toggles, gallery overlays, and catalog animation use React components and event handlers. The original password-protected dashboard initializes its existing DOM behavior after React mounts; calculators compile as native React components without runtime Babel or CDN React. Existing JSON-LD and page metadata are retained. Google Tag Manager runs in production, using the existing container ID.

## Content

`content/live-pages/` is a local snapshot of the current live site. Builds are deterministic and do not need Contentful credentials or a live-site network connection. `legacy-source/` contains the original site sources and generated output; dependency folders are ignored.

Customer order snapshots are not committed. The migration step creates an empty fallback on a fresh checkout without replacing any existing local snapshot. Hosted order data continues to come from the configured Firestore document.

To deliberately refresh from the live website:

```sh
node scripts/sync-live.mjs
npm run migrate
```

`scripts/migrate.mjs` prepares page data and local assets, strips inline event scripts, and compiles calculator styling. `components/original-page.jsx` implements the React interactions. Public styles are copied unchanged from each original page, with no redesign stylesheet imported.

Set `NEXT_PUBLIC_SITE_URL` if deploying on a different public origin. Canonicals default to https://imageonsd.com.

## Verify

With the local server running:

```sh
npm run check
```

The check compares all original page titles, headings, paragraph text, link labels and destinations, images, form fields/actions, and stylesheet content against the local React-rendered pages. It also checks image files, internal destinations, sitemap, robots, 404 responses, and the exact catalog link.

Same-site absolute links resolve to the same paths on the current host, so the local app does not send navigation back to the production site. External links, including the catalog, retain their exact URLs and targets. Sixteen malformed internal link paths already return 404 on the live site; they are documented in `content/original-broken-links.json` and remain unchanged in this conversion.

Contact forms submit to the same-origin `/api/contact` route, which validates the payload and forwards it to the existing fixed Firebase `addContact` endpoint. This avoids browser CORS failures on the App Hosting domain and preserves the existing email/lead workflow. Tests mock successful delivery so no test leads reach the business inbox. The manager dashboard still requires its existing password. The banners iframe depends on the external signs shop service.

The shop uses an opaque-origin sandbox and a fixed-upstream `/shop-embed/` adapter, which does not forward this app's cookies or authorization. Public product navigation and price calculations work inside the embed. Account sign-in opens the original shop in a separate tab; the adapter only forwards the non-persistent `/item/quote` price calculation POST, not checkout, account, or order changes. The injected styles hide the shop footer and bottom promotional banner. Resize messages are accepted only from the embedded frame's window.

