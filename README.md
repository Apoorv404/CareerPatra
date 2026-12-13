# CareerPatra

CareerPatra helps students and early-career developers build a résumé around their strongest work. A live A4 preview updates as they edit.

## Features

- Custom sections that users can rename, reorder and hide
- Education entries with GPA, CGPA or percentage scores
- Clickable social profiles, projects, certificates and awards
- Light and dark editor themes and five résumé font options
- Free, watermark-free PDF exports through the browser

## Where drafts are saved

Guest drafts stay in the current browser. Signed-in users get one résumé per account. Edits save automatically, and the latest saved version opens on login. Copying a guest draft into an empty account is optional.

## Built with

React, JavaScript and Vite power the editor. Express and SQLite handle accounts and saved résumés.

## Phase 2 · Planned AI review

A future FastAPI `POST /review` endpoint will receive visible résumé content with contact details removed. Suggestions will reference bullet IDs and ask for missing facts instead of inventing experience or metrics. Each edit will require the user's approval.
