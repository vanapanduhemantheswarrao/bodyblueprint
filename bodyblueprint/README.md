# BodyBlueprint — HealthHub

BMI / BMR calculator, hydration and sleep logger, calorie target, 7-day trend chart and a daily Wellness Index.
Static front-end (HTML, CSS, JavaScript). Data is stored in the browser's localStorage.

## Run
Open `login.html` in a browser (or serve the folder: `npx serve .`). Use **Continue as guest** or create an account.

## Test
Requires Node 18+. No dependencies.
```
npm test
```
Tests cover BMI, BMR (Mifflin-St Jeor), water goal, WHO categories, sleep across midnight, sub-scores,
wellness weights (30/35/35), calorie target and input validation (`tests/logic.test.js`).

## Structure
| File | Purpose |
|---|---|
| `logic.js` | Pure functions (formulas, scoring, validation). No DOM, fully tested. |
| `script.js` | Dashboard UI: state, rendering, events, effects. |
| `auth.js` | Demo login / sign-up (client-side). |
| `index.html`, `login.html`, `style.css` | Pages and styling. |

## Known limitations (by design for a static demo)
- Authentication is client-side only; a real product needs a server (Node/Express + SQLite/PostgreSQL, bcrypt/argon2, sessions/JWT).
- Data lives in localStorage, so it is per-browser and not cross-device.
- BMI/wellness output is educational, not medical advice.
