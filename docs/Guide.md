# Qalam — Build Guide

Dec 6, 2026 · @Abdullah Haroon

## Decisions

Qalam is a free, open-source Chrome extension: highlight Arabic on any page, click the small ق icon, and the side panel explains the word's meaning, root, pattern and word family.

| Area                  | Decision                                                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name                  | Qalam (قلم). Store keywords also include "Qalam"                                                                                                                                            |
| Arabic types          | MSA + Quranic, auto-detected, toggle in the panel                                                                                                                                          |
| Directions            | Arabic → explanation, and any language → Arabic (reverse lookup)                                                                                                                           |
| Explanation languages | Tested launch set: English, Urdu, Turkish, Indonesian, Malay, French, Spanish, German. Others marked beta                                                                                  |
| Trigger               | A small ق icon appears only when the selection contains Arabic letters. Reverse lookup uses right-click, Alt+Q or the toolbar search box, so the icon never pops up on ordinary highlights |
| Double-click to open  | Setting, off by default                                                                                                                                                                    |
| Where results show    | Chrome side panel                                                                                                                                                                          |
| Long selections       | Up to 30 words (200 characters). Longer: explain the first 30 words with a short note                                                                                                      |
| Learner level         | Beginner / Intermediate / Advanced, picked in onboarding, changeable later                                                                                                                 |
| Transliteration       | Academic (kitāb, ʿilm)                                                                                                                                                                     |
| Accounts              | None. Saved words stay in the browser, with Anki CSV export                                                                                                                                |
| Limits                | Shared mode: 30 lookups a day per install. Own-key mode (user's Groq key, direct to Groq): 300 a day. The count is never shown; a friendly message appears only when the limit is reached  |
| Audio                 | Browser voices (speechSynthesis), fed the vocalized word. Button hidden if no Arabic voice                                                                                                 |
| Per-site off switch   | Yes, "Disable on this site" in the toolbar popup                                                                                                                                           |
| Look                  | Light theme only, deep teal accent, root letters always drawn in the accent color                                                                                                          |
| Keyboard              | Basic: Alt+Q to look up, Esc to close                                                                                                                                                      |
| Onboarding            | Welcome tab: level + language, Arabic type, try it. A "Skip, use defaults" button on the first screen                                                                                      |
| Rating prompt         | Once, after 6 successful lookups, easy to dismiss                                                                                                                                          |
| Wrong-answer reports  | Yes. Stored in Redis (word, answer, note; no personal data)                                                                                                                                |
| Hosting               | Vercel Hobby, qalam.vercel.app                                                                                                                                                              |
| Code                  | Public GitHub repo                                                                                                                                                                         |
| Pre-filled cache      | Yes: the \~1,000 most common MSA words and frequent Quranic words, generated slowly before launch                                                                                          |
| Versioning            | API under /api/v1; cache keys start with v1 and change when the prompt changes                                                                                                             |
| Admin page            | /admin, password from an env var: key pool health, tokens per key, cache hit rate, reports                                                                                                 |
| Usage stats           | Anonymous server-side counters only: lookups per day, cache hit rate, languages                                                                                                            |
| Icon                  | A ق letter in deep teal                                                                                                                                                                    |

## Architecture

One repo, two apps. The extension never holds your keys; the Vercel server does.

| Part         | Tech                                           | Job                                                                              |
| ------------ | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| `/extension` | Manifest V3, TypeScript, Vite                  | ق icon on Arabic selections, side panel results, saved words, review, onboarding |
| `/web`       | Next.js (App Router) on Vercel Hobby           | Landing page with try-it box, /privacy, /admin, /api/v1/\*                       |
| Redis        | Upstash (free tier)                            | Cache, rate limits, key pool counters and cooldowns, reports, stats              |
| AI           | OpenAI-compatible chat endpoints in a key pool | Word analysis as compact JSON                                                    |

### Request flow

1. User highlights Arabic → ق icon → click. The extension opens the side panel and sends `POST /api/v1/explain` with `{ selection, context, mode, level, lang, arabicType }` and an `x-install-id` header.
2. Server validates input (Zod), checks the per-install and per-IP limits.
3. Server looks up cached word facts, then cached explanation for that language.
4. On a miss, the key pool picks a healthy key and calls the model.
5. Server validates the JSON, caches it, returns layer 1. Layers 2 and 3 load only when the user opens them (`POST /api/v1/details`).

### Key pool with failover

The pool supports any number of entries (10+). Each entry: `{ id, baseURL, apiKey, model, limits: { rpm, rpd, tpm, tpd } }`, all stored in one `KEY_POOL` env var as JSON.

1. **Pick:** among entries that are not cooling down or disabled, choose the one with the most remaining daily tokens. This spreads load evenly instead of draining key 1 first.
2. **Pre-check:** skip an entry if this request's estimated tokens (about 700) would push it past its per-minute or per-day token budget, tracked in Redis.
3. **Call:** 15-second timeout, JSON mode, `max_tokens` capped per request type.
4. **Record:** add the real `usage.total_tokens` from the response to that entry's minute and day counters. When the provider returns `x-ratelimit-remaining-*` headers, store those as the source of truth.
5. **On 429:** read `retry-after` or `x-ratelimit-reset-*`, put the entry in cooldown for that long, try the next entry.
6. **On 401/403:** the key is invalid or revoked. Disable it for 24 hours and flag it on /admin.
7. **On 5xx or timeout:** 30-second cooldown, try the next.
8. **Give up** after 3 entries for one request, and return a friendly "busy, try again in a minute" message.

Note: keys in the same Groq account share that account's quota, so they don't add capacity. Keys from separately registered accounts are against Groq's Acceptable Use Policy. Adding other providers to the pool (Cerebras, Gemini, OpenRouter, Mistral) avoids both issues; the code doesn't change.

### Token budget per request

| Request                                          | Input tokens | Output cap (`max_tokens`) |
| ------------------------------------------------ | ------------ | ------------------------- |
| Layer 1: meaning, transliteration, root, pattern | \~400        | 250                       |
| Layers 2+3: grammar and word family (on expand)  | \~350        | 450                       |
| Sentence, up to 30 words                         | \~500        | 800                       |
| Reverse lookup (any language → Arabic)           | \~300        | 250                       |
| Translate cached facts into another language     | \~250        | 150                       |

Rules that keep tokens low: system prompt under \~300 tokens with one compact example; context trimmed to 15 words each side; tashkeel only on the headword and word-family items; at most 4 related words; conjugation only for verbs (4 persons); short JSON keys expanded in code; smaller model for layer 1 and translations.

### Caching

- `v2:facts:{arabicType}:{normalizedWord}`: root, pattern, readings, word family. Same in every language, kept 90 days.
- `v2:explain:{lang}:{level}:{normalizedWord}`: the explanation text. Kept 30 days.
- `v2:ctx:{lang}:{hash(selection+context)}`: the reading chosen for a specific sentence. Kept 7 days.
- Normalizing for keys: strip tashkeel and Quranic marks (U+064B–U+065F, U+0670, U+06D6–U+06ED), remove tatweel, unify أ إ آ ٱ to ا.
- Never cache an answer that failed validation.

## Setup

Do this before you open Claude Code, so it never waits on a key.

- [ ] Install Node.js LTS, Git, Google Chrome and Claude Code
- [ ] GitHub: create a public repo named `qalam`
- [ ] Vercel: sign in with GitHub (Hobby plan)
- [ ] Upstash: create a Redis database, copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
- [ ] AI keys for `KEY_POOL` (see the key pool note in Architecture)
- [ ] Pick an admin password for `ADMIN_PASSWORD`
- [ ] Chrome Web Store developer account (steps below)

Secrets go only in `/web/.env.local` and in Vercel's Environment Variables. Never in `/extension`, never in Git. Because the repo is public, double-check `.gitignore` before the first push.

```json
KEY_POOL=[
  {"id":"k1","baseURL":"https://api.groq.com/openai/v1","apiKey":"gsk_...","model":"<model>","limits":{"rpm":30,"rpd":1000,"tpm":8000,"tpd":200000}},
  {"id":"k2","baseURL":"...","apiKey":"...","model":"<model>","limits":{"rpm":30,"rpd":1000,"tpm":8000,"tpd":200000}}
]
```

Copy each key's real limits from its provider's console; the numbers above are only an example.

### Chrome Web Store registration (one-time fee)

1. Choose the email carefully: it can't be changed later. A new Gmail used only for publishing is best.
2. Open the Chrome Web Store Developer Dashboard signed into that account.
3. Accept the developer agreement and pay the one-time registration fee shown on screen. Use a card enabled for international online payments; many Pakistani bank cards need this switched on in the bank app first.
4. On the Account page, set the publisher name (shown as "Offered by" on the listing) and verify your contact email through the link Google sends.
5. Optional: add friends' emails as trusted testers so they can install before public release.

## How a Chrome extension works

An extension is a folder of HTML, CSS and JavaScript plus a `manifest.json` that declares what it may do. You load the built folder into Chrome yourself while developing, and upload it as a zip to the store when it's ready.

| Part            | Runs where                         | Job in Qalam                                                                                     |
| --------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| `manifest.json` | Read by Chrome                     | Name, version, permissions, scripts, side panel, Alt+Q command                                  |
| Content script  | Inside every page                  | Shows the ق icon next to Arabic selections; sends the selection and its surrounding sentence    |
| Service worker  | Background                         | Calls the API, opens the side panel, right-click menu, Alt+Q, install ID, onboarding on install |
| Side panel      | Panel beside the page              | The results (three layers), saved words, review                                                 |
| Toolbar popup   | Small window from the toolbar icon | Search box (any language), level, language, "Disable on this site"                              |
| Welcome page    | Tab opened on install              | Onboarding with "Skip, use defaults"                                                            |
| Options page    | Own tab                            | All settings, own Groq key, privacy link                                                        |

Chrome lets an extension open its side panel only in response to a user action. The click on the ق icon, the right-click menu and Alt+Q all count, so the content script passes the click to the service worker, which opens the panel immediately.

### Load and test

1. Run `npm run build` in `/extension`; it creates `dist`.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose `dist`.
4. Open an Arabic page, highlight a word, click ق.
5. After each change: rebuild, click reload on the extension card, reload the page.

Debugging: page errors appear in that page's DevTools Console; service worker errors appear via the **service worker** link on `chrome://extensions`; side panel errors via right-click inside the panel → Inspect.

### Where Qalam can't run

`chrome://` pages, the Chrome Web Store, PDFs in Chrome's viewer, and text inside images. The toolbar popup's search box covers these: type or paste the word there.

## Publishing to the Chrome Web Store

Review can take several days for a first extension. Meanwhile, share the zipped `dist` folder with friends (they use Load unpacked) or add them as trusted testers.

1. Developer Dashboard → **New item** → upload `qalam-v0.1.0.zip`.
2. **Store listing:** paste from STORE_LISTING.md; category Education.
3. **Graphics:** 128×128 icon, at least one 1280×800 screenshot (side panel open beside an Arabic page), 440×280 promo tile.
4. **Privacy:** single-purpose statement, one justification per permission, data disclosure (website content: highlighted text), and your `/privacy` URL.
5. Choose **Unlisted** to test with a link first, or **Public**, then submit.
6. After approval, put the store link in the landing page and the rating prompt.

Each update: bump `version` in manifest.json, `npm run package`, upload. Updates are reviewed too.

## Troubleshooting

| Symptom                             | Likely cause                                                   | Fix                                                                                  |
| ----------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ق icon never appears                | Content script not injected, or site disabled                  | Reload extension and page; check "Disable on this site"; check page Console          |
| Icon appears but panel doesn't open | Side panel opened outside the click's user gesture             | Open the panel first in the click handler, then fetch                                |
| CORS error                          | ALLOWED_EXTENSION_ORIGIN doesn't match the extension ID        | Copy the ID from `chrome://extensions`; it differs between unpacked and store builds |
| Every request returns "busy"        | All pool entries cooling or disabled, or KEY_POOL JSON invalid | Check /admin; delete `kp:cool:*` keys in Upstash; validate the JSON                  |
| Wrong roots or invented words       | Prompt too loose or a weak model                               | Tighten the example; run eval.ts per model and drop the weakest                      |
| Same word cached many times         | Normalization missing a mark                                   | Add the code point to normalize.ts and bump the cache version                        |
| No audio button                     | No Arabic system voice                                         | Expected; the help link explains installing one                                      |
| Store rejection                     | Permissions or privacy mismatch                                | Remove unused permissions; make /privacy match exactly what the code sends           |
