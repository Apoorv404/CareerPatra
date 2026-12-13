# CareerPatra

A local résumé builder in React and JavaScript with Vite. Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for the Node tests and `npm run build` for production files in `dist/`.

Expand a section to rename it or edit entries and bullets. Use arrows to reorder and the eye to hide or restore a section. The sample is fictional. One draft is saved automatically in localStorage for this browser profile and origin. Clearing site data removes it. The app bundles fonts and icons locally and sends no résumé data to a server.

**Print / Save as PDF** is free for everyone. CareerPatra adds no watermark to the preview or PDF. The print layout uses A4 regardless of screen zoom. Disable browser headers and footers in the print dialog to omit the page title, date and URL. Long résumés can span pages.

Under Contact details, add up to five social links. Use the arrow beside a valid URL or the platform name in the preview to open it. Existing GitHub and website fields migrate automatically. The preview also links email and phone numbers. An optional URL makes the project, certificate, honour or award name clickable. Issuers remain plain text.

In Education, enter the institution, location, degree type, field of study and start and graduation dates. Each entry has its own optional GPA, CGPA or Percentage score. Percentage adds a single % sign automatically. Leave the score blank to omit it.

New drafts start empty. The preview shows “Your Name” until you enter a name, and the hint never prints. Fictional Indian examples appear only in the editor as field hints. New education entries default to CGPA. Sections appear in the preview once they contain information.

## How it works

- `src/draft.js` creates stable UUIDs and handles list changes, visibility and storage.
- `src/main.jsx` owns the draft. The editor updates it and the preview renders it in array order.
- `src/style.css` hides the workspace controls for print and sets physical page margins.

## Phase 2

A future FastAPI `POST /review` endpoint will accept only visible résumé content without contact details. Exclude the contact header and strip contact details from free text before sending. Suggestions will reference bullet IDs and ask for missing facts instead of inventing experience or metrics. Users must approve each edit before it changes their draft.

## Other planned features

- **Login** will let users sign in to their own accounts.
- **Automatic résumé loading** will open the signed-in user's most recently saved résumé in the editor and live preview, even on a new device. Account autosave will wait until loading succeeds or the app confirms that no saved résumé exists.
- **Account autosave** will save each résumé edit to the signed-in user's account so they can resume work across devices.
- **Dark mode** will let users switch the editor between light and dark themes.
- **Font selection** will let users choose a résumé font for both the live preview and exported PDF.
- **Optional support** will let users contribute through a link such as Buy Me a Coffee. Contributions will have no effect on editing or exports.
