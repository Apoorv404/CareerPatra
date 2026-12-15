# InkMyCV

[**Open InkMyCV**](https://inkmycv.onrender.com/) · [Privacy Policy](https://inkmycv.onrender.com/privacy.html) · [Terms of Service](https://inkmycv.onrender.com/terms.html)

InkMyCV is a free résumé builder for students and early-career professionals. Put your strongest work first, see changes in a live A4 preview and export a PDF without a watermark. You can start as a guest without signing up.

![InkMyCV résumé builder with a sample résumé](client/public/og-image.png)

## Features

- Custom sections that users can rename, reorder and hide
- Education entries with GPA, CGPA or percentage scores
- Clickable social profiles, projects, certificates and awards
- Light and dark editor themes and five résumé font options
- Browser printing for everyone and one-click PDF downloads for signed-in users

## Quick start

Use Node.js 22.13+ or 24 LTS with npm. Run these commands from a terminal to start a fresh checkout.

```sh
git clone https://github.com/Apoorv404/InkMyCV.git
cd InkMyCV
npm ci
npm run dev
```

Open the URL printed by Vite, usually [localhost:5173](http://localhost:5173). Vite forwards `/api` to Express on port 3000. Local accounts use SQLite at `server/.data/accounts.sqlite`. No cloud credentials are required.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the client and server tests |
| `npm run build` | Builds the site, PDF template and fonts in `client/dist/` |
| `npm start` | Serves the built app and API at [127.0.0.1:3000](http://127.0.0.1:3000) |

Run commands from the repository root. To test the built app, stop the dev server, run `npm run build`, then run `npm start`.

## Where drafts are saved

Guest drafts stay in the current browser. Signed-in users get one résumé per account. Edits save automatically, and the latest saved version opens on login. Copying a guest draft into an empty account is optional.

**Moving from CareerPatra?** Sign in at [inkmycv.onrender.com](https://inkmycv.onrender.com/) with your existing credentials to open your saved résumé. Guest drafts and sessions stay with the original site address. If you started as a guest, open the old site in the same browser profile and export your draft or copy it into an empty account while that site is available.

## Privacy and account deletion

The footer and signup form link to the [Privacy Policy](client/privacy.html) and [Terms of Service](client/terms.html). Both pages work without an API session. If you host your own copy, review the contact details, hosting providers and retention statements before publishing.

Signed-in users can open the account menu on the home page or in the builder and choose **Delete account**. Confirming with the current password removes the account, saved résumé and all sessions. It leaves guest drafts, local preferences, downloaded files and the aggregate PDF count intact.

## PDF downloads

Use **Print / Save as PDF** in guest mode. For a direct download, sign in, wait for **Saved to account** and choose **Download PDF**. InkMyCV uses the first and last names from the résumé to name the file, for example `Isha_Patil_Resume.pdf`.

Local server downloads require Google Chrome or a compatible Chromium executable specified by `INKMYCV_CHROME_PATH`. After editing the document template or styles, run `npm run build` again before testing downloads.

The Docker image renders one PDF at a time to limit memory use. Local development defaults to two. Set `INKMYCV_PDF_CONCURRENCY` to 1 or 2 to select the limit. Additional requests wait in arrival order for the saved version selected at download time. Keep the tab open while waiting. Cancel download stops the request. Each signed-in account can request six exports per minute.

The queue lives in memory. A server restart or connection timeout interrupts pending downloads. If you use a reverse proxy, allow enough time for the wait and the render. Browser printing bypasses the queue.

## Landing page statistics

The landing page refreshes totals every minute while visible. Registered users includes existing accounts. Résumés generated counts successful server PDF renders since tracking began, including repeat exports. Browser printing and guest exports are excluded. The API returns only aggregate counts.

## Project structure

- [client/](client/) contains the React editor, live preview, landing page and Vite build configuration.
- [server/](server/) contains the Express API, account storage and Playwright PDF renderer.
- [shared/](shared/) contains the résumé data model, validation, fonts and filename rules.

## Production deployment

The live [InkMyCV site](https://inkmycv.onrender.com/) runs on Render in Singapore and uses Supabase PostgreSQL. The default GitHub branch is `main`. Render automatically builds and deploys commits pushed to [`deployment`](https://github.com/Apoorv404/InkMyCV/tree/deployment).

After a release, check [service health](https://inkmycv.onrender.com/healthz), then verify login, autosave, reload and PDF download. The [sitemap](https://inkmycv.onrender.com/sitemap.xml) and [social preview](https://inkmycv.onrender.com/og-image.png) should use the public InkMyCV address.

### Upgrading existing installations

The rebrand preserves the PostgreSQL schema, role, session cookie and browser storage keys. The server accepts legacy `CAREERPATRA_*` settings. The new `INKMYCV_*` settings take precedence.

If the application role predates account deletion, run [003_account_deletion.sql](server/migrations/003_account_deletion.sql) once as the schema owner in the Supabase SQL editor. It grants permission to delete users. Existing foreign keys remove the associated sessions and résumé. New installations apply this grant during `npm run db:host -w server`. Local SQLite databases update automatically at startup.

## Testing Supabase PostgreSQL

Local development defaults to SQLite. With `NODE_ENV=production`, startup requires PostgreSQL and rejects SQLite. No setup command imports local accounts or enables Supabase Auth.

1. Use an empty Supabase test project. Copy `server/.env.example` to `server/.env` if you don't have one. Fill in the session pooler connection fields. Keep credentials on the server.
2. Download the [Supabase root certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) from Database Settings and save it as `server/.data/prod-ca-2021.crt`, or set `PGSSLROOTCERT` to its absolute path. The driver verifies the certificate and hostname.
3. Run `npm run db:setup -w server` once on a new project. It creates the private `careerpatra` schema and refuses to replace an existing one.
4. Run `npm run test:postgres -w server` to exercise the Express API with fictional records. Each test rolls back its transaction. PDF rendering is simulated. The regular `npm test` suite requires no cloud credentials.

## Hosting your own instance

The Dockerfile builds the React app, installs Chromium and starts Express as a non-root user. The container uses PostgreSQL, serves the API and editor on the same port, and expects HTTPS at the hosting proxy. No SQLite accounts are imported. Normal local commands still use SQLite.

1. On a new Supabase project, complete the setup above. Run `npm run db:host -w server` once to create the dedicated application role and write its login to the ignored `server/.env.hosted`. Keep both environment files private. The server checks account ownership and the role can access data across accounts, so never give the login to browser code.
2. From the repository root, verify the role on the empty project with `node --env-file=server/.env.hosted server/test/account.test.js --postgres`.
3. For Render, create a Blueprint using [render.yaml](render.yaml). Set `PGHOST`, `PGUSER` and `PGPASSWORD` from `server/.env.hosted` in the hosting dashboard. The Blueprint defaults to Singapore, the free plan and manual deploys. To match the live site, select the `deployment` branch and set **Auto-Deploy** to **On Commit**. The container verifies the Supabase certificate and expects the session pooler on port 5432.
4. Check `/healthz`, then verify signup, autosave, reload and PDF download through the HTTPS URL. The proxy hop count assumes one trusted reverse proxy. Verify client IP handling for your host before wider use. If the host restricts Chromium sandboxing or memory, use browser printing while arranging a compatible PDF worker.

For another Docker host, provide the five PostgreSQL variables from `server/.env.hosted` at runtime, configure `PORT` and set `INKMYCV_PROXY_HOPS` for the trusted proxy chain. The image listens on port 3000 by default.

## Search and link previews

The client build uses Render’s `RENDER_EXTERNAL_URL` for canonical links, Open Graph and X cards, structured data, `/robots.txt` and `/sitemap.xml`. To switch to a custom domain or host elsewhere, set `VITE_SITE_URL` to the public origin including HTTPS and rebuild. Docker accepts both settings as build arguments. Without either setting, URLs point to the local server.

The social preview is a 1200 × 630 PNG at `client/public/og-image.png`. It uses the fictional landing page sample. After deploying, check the public sitemap and image URLs before submitting the sitemap to Google Search Console.

## Optional support link

Both **Support me** links open [Apoorv’s Buy Me a Chai page](https://buymeachai.in/apoorv) by default. Editing and exporting remain free.

To change the destination, set `VITE_SUPPORT_URL` to a public HTTPS page in `client/.env.local` and restart Vite. For Render, set the same environment variable and rebuild the service. For other Docker hosts, pass it as a build argument. An invalid override disables both links.

## Phase 2 · Planned AI review

A future FastAPI `POST /review` endpoint will receive visible résumé content with contact details removed. Suggestions will reference bullet IDs and ask for missing facts instead of inventing experience or metrics. Each edit will require the user's approval.
