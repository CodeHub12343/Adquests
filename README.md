# AdQuests

Get paid to watch ads and answer questions about them. This one project holds the website, the earner app, the business portal, the admin center and the server behind them.

## Run it on your computer

You need Node.js 20.9 or newer.

```
npm install
npm run dev
```

Then open http://localhost:3000. There's nothing else to set up: the app makes its own database in a `.data` folder. In test mode, http://localhost:3000/samples signs you in as a sample person, business or staff member.

| Address | What's there |
|---|---|
| `/` | The public website |
| `/app` | The earner app |
| `/business/dashboard` | The business portal |
| `/admin` | The admin center |

## Check it

```
npm run typecheck
npm test
npm run build
```

## Settings

Copy `.env.example` to `.env.local`. Every setting is explained in that file. Never commit the filled-in copy.

## Where things are

- `src/app`: pages and API routes
- `src/features`: the screens, one folder for each part
- `src/server`: accounts, ads, money, payments, AI and safety checks
- `src/data`: sample ads and other fixed lists
- `public`: artwork and icons

## Status

It isn't live yet. Payments, emails, text messages and AI run in test mode until real companies are connected, and no real money moves.
