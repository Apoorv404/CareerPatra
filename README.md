# InkMyCV

InkMyCV helps students and early-career developers build a résumé around their strongest work. A live A4 preview updates as they edit.

The rebrand keeps the existing PostgreSQL schema, role, session cookie and browser storage keys. Existing installations can still use the previous `CAREERPATRA_*` settings. The new `INKMYCV_*` settings take precedence. Keep the same public origin for guest draft access. Browser storage and cookies do not transfer between hostnames.

## Features

- Custom sections that users can rename, reorder and hide
- Education entries with GPA, CGPA or percentage scores
- Clickable social profiles, projects, certificates and awards
- Light and dark editor themes and five résumé font options
- Free, watermark-free PDF exports through the browser

## Where drafts are saved

Guest drafts stay in the current browser. Signed-in users get one résumé per account. Edits save automatically, and the latest saved version opens on login. Copying a guest draft into an empty account is optional.

## Privacy and account deletion

The footer and signup form link to [Privacy Policy](client/privacy.html) and [Terms of Service](client/terms.html). Both pages work without an API session. Review the contact details, hosting providers and retention statements before publishing.

Signed-in users can open the account menu on the home page or in the builder and choose **Delete account**. Confirming with the current password removes the account, saved résumé and all sessions. It leaves guest drafts, local preferences, downloaded files and the aggregate PDF count intact.

**Existing Supabase installations** need [003_account_deletion.sql](server/migrations/003_account_deletion.sql) before deploying this version. Run that file once as the schema owner in the Supabase SQL editor. It grants the application role permission to delete users. Existing foreign keys remove the associated sessions and résumé. New installations apply this grant during `npm run db:host -w server`. Local SQLite databases update automatically at startup.

## PDF downloads

The Docker image renders one PDF at a time to limit memory use. Local development defaults to two. Set `INKMYCV_PDF_CONCURRENCY` to 1 or 2 to select the limit. Additional requests wait in arrival order for the saved version selected at download time. Keep the tab open while waiting. Cancel download stops the request. Each signed-in account can request six exports per minute.

The queue lives in memory. A server restart or connection timeout interrupts pending downloads. If you use a reverse proxy, allow enough time for the wait and the render. Browser printing bypasses the queue.

## Landing page statistics

The landing page refreshes totals every minute while visible. Registered users includes existing accounts. Résumés generated counts successful server PDF renders since tracking began, including repeat exports. Browser printing and guest exports are excluded. The API returns only aggregate counts.

## Built with

React, JavaScript and Vite power the editor. Express uses Supabase PostgreSQL for deployed accounts and SQLite for local testing.

## Testing Supabase PostgreSQL

Local development defaults to SQLite. With `NODE_ENV=production`, startup requires PostgreSQL and rejects SQLite. No setup command imports local accounts or enables Supabase Auth.

1. Use an empty Supabase test project. Copy `server/.env.example` to `server/.env` if you don't have one. Fill in the session pooler connection fields. Keep credentials on the server.
2. Download the [Supabase root certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) from Database Settings and save it as `server/.data/prod-ca-2021.crt`, or set `PGSSLROOTCERT` to its absolute path. The driver verifies the certificate and hostname.
3. Run `npm run db:setup -w server` once on a new project. It creates the private `careerpatra` schema and refuses to replace an existing one.
4. Run `npm run test:postgres -w server` to exercise the Express API with fictional records. Each test rolls back its transaction. PDF rendering is simulated. The regular `npm test` suite requires no cloud credentials.

## Hosting the app

The Dockerfile builds the React app, installs Chromium and starts Express as a non-root user. The container uses PostgreSQL, serves the API and editor on the same port, and expects HTTPS at the hosting proxy. No SQLite accounts are imported. Normal local commands still use SQLite.

1. On a new Supabase project, complete the setup above. Run `npm run db:host -w server` once to create the dedicated application role and write its login to the ignored `server/.env.hosted`. Keep both environment files private. The server checks account ownership and the role can access data across accounts, so never give the login to browser code.
2. From the repository root, verify the role on the empty project with `node --env-file=server/.env.hosted server/test/account.test.js --postgres`.
3. For Render, create a Blueprint from the branch containing `render.yaml`. Set `PGHOST`, `PGUSER` and `PGPASSWORD` from `server/.env.hosted` in the hosting dashboard. The Blueprint uses Singapore, the free plan and manual app deploys. Free instances sleep when idle. The container verifies the Supabase certificate and expects the session pooler on port 5432.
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
