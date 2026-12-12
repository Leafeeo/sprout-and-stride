# Stage 1 security and privacy review

This lists what was tested and what was not. It is not a claim that the app is secure.

## Tested (automated, passing)
- **No outside requests.** A browser test records every network request through onboarding, a Shortcut import, logging and the red-flag screen. All went to the app's own address (Safari's engine and Chrome).
- **Encrypted at rest.** A browser test reads IndexedDB directly and finds no readable health values; unit tests check every stored value is AES-256-GCM ciphertext and the key cannot be exported.
- **Key survives a reload** (stored as a non-extractable CryptoKey in IndexedDB).
- **Backup:** wrong passphrase rejected; tampered file rejected; iteration count outside 100,000 to 10,000,000 rejected.
- **Export CSV** neutralises spreadsheet formulas (cells starting with = + - @).
- **Delete everything** removes the whole database (unit test).
- **Shortcut link:** health data travels only after `#`, which browsers never send to a server; the app clears it from the address bar after import. Implausible values are dropped with a warning.
- **Content Security Policy** allows scripts, styles, connections and workers only from the app's own origin.
- **No `console` logging** anywhere in app code; no `innerHTML`; no analytics, ads or third-party scripts.
- **Dependencies:** `npm audit --omit=dev` reports 0 known vulnerabilities in what ships. One moderate advisory (css-what) is in a test-only tool and is not shipped.

## Known limits (by design or not yet addressed)
- The encryption key is on the same phone as the data. It protects against someone reading the raw storage files, not against someone using your unlocked phone and Safari.
- Not encrypted: record ids, the date of each record, the metric type (for example "steps"), and whether it came from the Shortcut or the export file. Values, notes, symptoms and profile answers are encrypted.
- Safari may delete website data for sites not opened for a long time. The app asks for persistent storage, but iOS decides. Keep a backup.
- The page is served from GitHub Pages (once set up). Anyone who can change that hosting could change the app's code.
- No penetration test or third-party review was done.
