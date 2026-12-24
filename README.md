<div align="center">

<img src="docs/readme/cover.webp" alt="Ween Raho on three phones: the plan, today, and the month at night" width="100%" />

# وين راحوا؟ — Ween Raho

### “Where did it go?” A spending notebook for people paid in dollars who spend in liras.

[![Live](https://img.shields.io/badge/Open_the_app-ween--raho.web.app-00592F?style=for-the-badge)](https://ween-raho.web.app)

![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-optional_sync-DD2C00?style=flat-square&logo=firebase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-works_offline-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

</div>

---

By the 20th the money is gone and nobody saw it leave. Most expense apps answer that with forms, charts and a currency picker. This one gives you **one line to type in** and **one number to trust**: how much you can still spend today.

<table>
<tr>
<td width="40%"><img src="docs/readme/entry.webp" alt="Typing three spends on one line while the juice in the glass goes down" /></td>
<td>

### Type it the way you would say it

`خضرة 90، تكسي 120` is two spends. The app splits the line, sorts each one into a category, and **the glass goes down while you are still typing**, so you see what it leaves before you save it.

- Several spends on one line, in Arabic or Western digits
- New liras, old liras or dollars
- Correct a category once and it remembers your choice
- A line with no amount is never saved quietly

</td>
</tr>
</table>

## What it does

| | |
|---|---|
| 🥤 **The daily number** | Income, minus fixed bills, minus what you want to save, spread over the days left. Overspend today and the coming days shrink to match. |
| 💱 **Two currencies, one truth** | You type the exchange rate. Every spend keeps the rate of its own day, so a new rate never rewrites last week. |
| 🧾 **Fixed bills** | Rent, internet and the generator are marked as paid with one tap and stay out of the daily number. |
| 🔎 **One observation a week** | Taken from your own figures. It never compares half a month with a full one. |
| 🎯 **One saving goal** | At the end of the month the app offers to move what was left. It never assumes. |
| ☁️ **Sync if you want it** | Works offline with no account. Sign in with Google and your phone and laptop join their entries instead of overwriting each other. |
| 📊 **Your data is yours** | Export to Excel, or save a backup file. |

## On a phone, the screen is the glass

<div align="center">

| Where it went | The plan | At night |
|:---:|:---:|:---:|
| <img src="docs/readme/month.webp" width="240" alt="Month by category" /> | <img src="docs/readme/plan.webp" width="240" alt="Budget and fixed bills" /> | <img src="docs/readme/month-dark.webp" width="240" alt="Month in the dark theme" /> |

</div>

- **The juice is what you can still spend today.** It drops as you spend, turns to an empty red glass when you go over, and stays level when you tilt the phone.
- **The month is the same glass, poured in layers:** the more a thing took, the deeper it stands. Swipe it for the month before.
- **The line to write on is always under your thumb,** on every page. What you buy again and again is one tap.
- **Slide a line away** to delete it, and take it back if you did not mean it.

<div align="center">

<img src="docs/readme/laptop.webp" width="86%" alt="On a laptop the notebook opens to two pages" />

<sub>On a laptop the notebook opens to two pages. Screens show sample data.</sub>

</div>

## Run it

```bash
git clone https://github.com/Nawar-Altibi/ween-raho.git
cd ween-raho
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app locally, without an account |
| `npm test` | Check the money, line-reading, insight and sync rules |
| `npm run build` | Type-check and build into `dist/` |
| `npm run emulators` + `npm run dev:account` | Try accounts against a local Firebase |

Google sign-in opens on the published address only, not on localhost.

## How it is built

```
src/
├─ lib/        money, dates, parse, insight, sync, excel: plain functions with tests beside them
├─ views/      today, month, plan, setup, account, the sheets, and the phone’s dock
├─ drag.ts     swipes, the keyboard and the tilt
├─ store.ts    state, saving on the device, backup
├─ cloud.ts    Firestore, loaded only when an account is used
└─ styles/     the apricot and leaf-green theme, light and dark; phone.css is the phone’s own layout
firestore.rules   each save is readable and writable by its owner alone
```

React 19, TypeScript, Vite, Zustand, Motion, Firebase Auth and Firestore. The reasoning behind the daily number and the currency rules is in [docs/design-and-plan.md](docs/design-and-plan.md).

<details>
<summary><b>Notes for publishing</b></summary>

- `npm test`, `npm run build`, then `npx firebase-tools@16 deploy --only hosting`. Add `,firestore` when `firestore.rules` changes.
- Changing the shape of the data needs a new `persist` version with a migration in `src/store.ts`, and a new `v` in `src/cloud.ts` and `firestore.rules`.
- If firebase-tools refuses the installed Java, run auth alone and start the cached Firestore jar with `java -jar … --port 8285 --rules firestore.rules`.

</details>

## License

© Nawar Al-Tibi. All rights reserved. Bug reports are welcome through [Issues](https://github.com/Nawar-Altibi/ween-raho/issues).
