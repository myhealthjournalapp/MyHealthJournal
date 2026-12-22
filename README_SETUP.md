# My Health Journal: setup

A web app without a build step. Cloudflare Pages publishes the `main` branch. The server is the Cloudflare Worker in `worker/`.

| File | What it does |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Screens |
| `account.js` | Sign-in, PIN, 1-hour lock, readings, sync, files, deletion |
| `health-ranges.js` | Blood pressure, pulse and glucose ranges. The app, PDF, emails and Worker all use it |
| `email-templates.js` | All 54 emails and their triggers. The app and Worker both use it |
| `google-api.js`, `push.js`, `report.js` | Worker calls and Google Drive, bell and phone notifications, PDF report |
| `privacy.html`, `terms.html` | Texts shown in About |
| `sw.js`, `manifest.json` | Offline use and installing on a phone |

## Release

1. Raise the version in `account.js` (`APP_VERSION`), `sw.js` (`CACHE_NAME`) and `manifest.json`.
2. Run `node worker/test.mjs`.
3. Publish the Worker first: `npx wrangler deploy` in `worker/`. Then push to `main`. Both belong together.

Worker secrets stay in Cloudflare. Never put them in this repository.
