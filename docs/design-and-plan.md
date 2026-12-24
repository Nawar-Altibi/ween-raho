# «وين راحوا؟» : design and plan (approved 2026-12-24)

**Why:** one person in Damascus, paid in dollars and spending in liras, wants to see where the money goes and to save. It must stay simple. It fails if logging a spend feels like work, or if the main number cannot be trusted.

## Approaches
1. **One installable web app, saved on the device, synced through a Google account (picked).** Works on phone and laptop, offline, the same base as Roznama.
2. A page inside Roznama: no second app, but it mixes a planner with money and makes both heavier.
3. A spreadsheet: quick to make, slow to fill in on a phone.

## Decided with the user
- Income and budget in dollars, converted at the rate the user types. No automatic rate: sources disagree.
- One line logs several spends: «خضرة 90، تكسي 50». The app splits and sorts them; one tap corrects.
- Amounts in new liras, old liras (÷100) or dollars.
- Daily number = income − fixed bills − saving, over the days left.
- One saving goal, one observation a week from the user's own figures.
- Offline first, Google sync, Excel export, night mode, the look of a grocer's notebook (replaced on 2026-12-24 by a juice glass that empties as money is spent, in apricot and leaf green).
- Out of version one: bank links, debts, shared accounts.
- Nothing is published before asking.

## My calls
- Each spend keeps the rate of its day, so a new rate never rewrites history.
- Budget sums run in dollars; lira sums add what was really paid.
- Today's share is fixed in the morning: (budget − spent before today) ÷ days left. Going over lowers the coming days.
- The month starts on payday. The first, partial month asks what is in hand now.
- Paying a bill is a spend tied to that bill: it replaces the estimate and never touches the daily number.
- Fixed list of 12 categories. A correction is remembered by title, read back from past spends.
- At month end the app offers to move what was left to the goal; it never assumes it.

## Files
| File | Job |
|---|---|
| `src/types.ts` | shape of the data |
| `src/lib/dates.ts` | days, money months, Arabic names |
| `src/lib/money.ts` | digits, currencies, totals, budget, daily share |
| `src/lib/cats.ts` | categories and their words |
| `src/lib/parse.ts` | reads the typed line |
| `src/lib/insight.ts` | weekly observation |
| `src/lib/sync.ts`, `src/cloud.ts`, `src/account.ts` | joining copies, Firebase, account state |
| `src/store.ts` | state, saving, backup |
| `src/lib/excel.ts` | the .xlsx file |
| `src/views/*` | today, month, plan, setup, sheets |

## Tasks (each: failing tests, code, passing tests)
1. dates + money: payday months, short months, DST-free day math, over budget, last day, zero income, mixed currencies, rate change.
2. parse: several spends, quantities, old liras, word numbers, Arabic digits, thousands separators, و, yesterday, missing amount, bills by name, learned titles.
3. insight: needs enough data, never compares a partial month with a full one, stable through the week.
4. store + sync: two devices, delete against edit, random rounds settle.
5. screens, then account against the local emulator, then a look at 375, 768 and 1440 in both themes.

## Review focus
- A line with no amount is never saved silently.
- «35 ألف» typed as new liras: offer the old reading, never guess.
- Rate empty, zero or typed in old liras (14500): converted or refused, never a division by zero.
- Payday 25 in February and across the new year.
- Midnight passing while the app is open.
