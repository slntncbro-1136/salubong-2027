# SALUBONG 2027 (plain HTML, CSS and JavaScript)

## Run it
- **With the backend (recommended):** install Node.js, then in this folder run `node server.js`
  and open http://localhost:3000. No `npm install` needed.
- **Without a backend:** double-click `index.html`. Wishes stay in that browser, unencrypted,
  and the date lock only checks the device clock.

To let phones on the same Wi-Fi join: `HOST=0.0.0.0 node server.js`
(Windows PowerShell: `$env:HOST="0.0.0.0"; node server.js`), then open `http://YOUR-PC-IP:3000`.

## Approving public names and wishes
New bottles are hidden from the public tree until approved:

    node server.js pending
    node server.js approve <bottle-id>

## Files
| File | What it does |
|---|---|
| `index.html` | The page |
| `css/styles.css` | All styling (generated with Tailwind from the original design) |
| `js/app.js` | Pages, form and pop-ups |
| `js/fireworks.js` | Canvas fireworks |
| `js/api.js` | Talks to the server, or to browser storage |
| `js/icons.js` | Icons |
| `server.js` | The whole backend |

## Put it online (Vercel)
Vercel cannot save files, so online wishes go into a free Neon Postgres database.

1. Put this folder's contents in a **private** GitHub repository (`server.js` at the top level).
2. On vercel.com: **Add New > Project**, import the repository, keep the preset it picks, leave the
   build settings empty, and **Deploy**.
3. In the project, open **Storage** (or Marketplace), add **Neon** (free plan), and connect it
   to the project. This adds `DATABASE_URL`.
4. **Redeploy** (Deployments > latest > Redeploy) so the variables take effect.
5. Test: seal a wish, then check that Neon's table view shows a row in `salubong_bottles`.

### Approve and back up online wishes
Create `.env.local` with the connection string from your Neon dashboard (never upload this file):

    DATABASE_URL=postgresql://...

Then (Node 20.6 or newer), run `npm install` once, followed by any of:

    node --env-file=.env.local server.js pending
    node --env-file=.env.local server.js approve <bottle-id>
    node --env-file=.env.local server.js backup > backup.json

## Keep in mind
- Wishes must survive until 2028, so **back them up** now and then. Never upload backups or `data/`.
- Free plan terms can change within a year, so read any email from Neon.
- Wish text is stored in readable form, so whoever runs the site can read it.
- Wishes saved on your computer do not move online by themselves.
