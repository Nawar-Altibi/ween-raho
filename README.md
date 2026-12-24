# وين راحوا؟

A personal spending notebook: income in dollars, spending in liras. Works offline on phone and laptop. Design and decisions: `docs/design-and-plan.md`.

- `npm run dev` runs it, `npm test` checks the money, line reading and sync logic, `npm run build` makes `dist/`.
- Live at https://ween-raho.web.app since 2026-12-24. Firebase project `ween-raho` (Firestore eur3 with delete protection, Google sign-in, Hosting).
- To publish a change: `npm test`, `npm run build`, then `npx firebase-tools@16 deploy --only hosting`. Add `,firestore` when `firestore.rules` changes.
- Google sign-in works on the live address only, not on localhost.
- Test accounts locally: `npm run emulators` and `npm run dev:account` (ports 9299, 8285 and 5499, so Roznama's can run beside them). If firebase-tools refuses this machine's Java, run auth alone and start the cached Firestore jar with `java -jar … --port 8285 --rules firestore.rules`.
- Changing the shape of the data needs a new `persist` version with a migration in `src/store.ts`, and a new `v` in `src/cloud.ts` and `firestore.rules`.
