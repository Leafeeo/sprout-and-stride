# Sprout & Stride

A private, gamified wellness web app for iPhone Safari. Health data stays on the phone, encrypted in the browser's storage. Not a medical device.

- Phone setup and test steps: `docs/PHONE-TEST-CHECKLIST.md`
- What was tested for privacy and security: `docs/SECURITY-PRIVACY-REVIEW.md`

## Develop
    npm install
    npm run dev          # local server
    npm test             # unit tests (Vitest)
    npm run build && npx playwright test     # browser tests (Safari engine + Chrome)
    node scripts/make-big-export.mjs /tmp/big.zip && BIG_EXPORT=/tmp/big.zip npx playwright test e2e/perf.spec.ts

PAR-Q+ text © 2025 PAR-Q+ Collaboration, used whole and unchanged (eparmedx.com).
