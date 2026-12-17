# InkMyCV

[**Open InkMyCV**](https://inkmycv.onrender.com/) · [Privacy Policy](https://inkmycv.onrender.com/privacy.html) · [Terms of Service](https://inkmycv.onrender.com/terms.html)

InkMyCV is a free résumé builder for students and early-career professionals. You can start without an account, see your changes in a live A4 preview and save a PDF without a watermark.

![InkMyCV résumé builder with a sample résumé](client/public/og-image.png)

## What you can customise

- **Sections** — Put projects above work experience, add a section for volunteer work or hide a section without losing its contents.
- **Education** — Show a GPA, CGPA or percentage for each qualification, or leave the score out.
- **Links** — Make social profiles, projects, certificates and awards clickable in your résumé.
- **Appearance** — Choose from five résumé fonts and switch between light and dark editor themes.

## Guest mode and accounts

| | Guest | Signed in |
| --- | --- | --- |
| Draft storage | One draft in this browser | One résumé saved automatically to your account |
| Access | Same device and browser profile | Any device where you sign in |
| PDF export | Print or save as PDF in your browser | Browser printing or a direct PDF download |
| ATS Readiness Score | Unavailable | Live score and suggestions |

Signing up leaves your guest draft on your device. You can copy it into an empty account and keep the original in your browser.

Direct downloads use the first and last names on your résumé to name the file, for example `Isha_Patil_Resume.pdf`.

## ATS Readiness Score

When signed in, select **ATS Readiness** beside **Resume editor** to see how your score adds up. Expand a category and select a suggestion to jump to the relevant field. You decide what to edit or unhide.

| Category | Points | What InkMyCV checks |
| --- | ---: | --- |
| Contact details and links | 10 | Name, email, phone and any supplied profile, project, credential or award links |
| Structure and readability | 14 | Institution and qualification, named roles or projects, distinct headings |
| Experience and project quality | 19 | Employer or technologies, bullet coverage, specific descriptions and length |
| Action verbs and impact | 14 | Opening verbs and signs of results or scale in individual bullets |
| Skills in context | 14 | Distinct skills and the proportion mentioned in work or project descriptions |
| Grammar, spelling and consistency | 10 | Common typos, repeated words, capitalisation and mixed verb tense |
| Repetition and content quality | 10 | Duplicate bullets, overused openings and matches to InkMyCV examples |
| Dates and chronology | 9 | Graduation year, job or project years and reversed date ranges |

Projects count equally with work experience. Checks across entries or bullets give proportional credit rounded down to whole points. Links are optional. InkMyCV checks URL format and common placeholders without opening links. Wording checks use English patterns and can miss errors or flag valid text. Check any suggested changes against your own experience.

The score updates in your browser using visible résumé content, even before autosave finishes. It runs independently of AI Review and sends no additional requests. It cannot predict an employer’s screening results or measure a match to a particular job.

## Optional AI review

When enabled, signed-in users can preview the filtered text of their saved résumé before sending it to Groq. Review suggestions are optional. The ATS score runs locally even when AI review is off.

### Hosting AI review on Render

The Docker image starts Express on the public port. The optional FastAPI process listens only on loopback. The launcher generates a new shared token on startup and checks the private service before advertising reviews. Leave `INKMYCV_REVIEW_URL` and `INKMYCV_REVIEW_TOKEN` unset for this setup.

1. Verify the dedicated Groq organization is on [Free](https://console.groq.com/settings/billing) and enable [Zero Data Retention](https://console.groq.com/docs/your-data) before enabling review. A key cannot verify the billing plan.
2. In the existing Docker web service’s Environment settings, set `GROQ_API_KEY` to a private project key and `INKMYCV_GROQ_FREE_CONFIRMED` to `1`. Keep the database settings unchanged. Never put the key in Git, a Docker build argument or a Vite variable.
3. Deploy and check the server log for `Private AI review ready on loopback.` This checks the service without using Groq quota. Test the signed-in flow with fictional data before submitting real content.

To disable bundled review, remove the confirmation variable and redeploy. If the plan changes, disable review before switching. If the private process fails its startup check, the editor still starts with AI review disabled.

## Privacy and account deletion

Anyone who uses the same browser profile can open a guest draft. Clearing site data removes it.

Deleting your account removes your account and saved résumé from the active database and ends all sessions. Guest drafts and downloaded PDFs stay on your devices. Copies in backups may remain until those backups expire.

## Support InkMyCV

InkMyCV is free to use. If it helped you, you can [buy Apoorv a chai](https://buymeachai.in/apoorv).
