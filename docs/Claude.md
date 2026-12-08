## CLAUDE.md

Save this as `CLAUDE.md` in the repo root before the first prompt. Claude Code reads it at the start of every session, so it stays consistent.

```markdown
# Qalam (قلم)

Free, open-source Chrome extension for Arabic learners. Highlight Arabic on any page → small ق icon → the side panel explains the word: meaning, academic transliteration, root, pattern (wazn), grammar, word family. Also reverse lookup: any language → Arabic.

## Repo

- /extension — Chrome MV3, TypeScript, Vite. Content script, service worker, side panel, toolbar popup, welcome page, options page.
- /web — Next.js App Router on Vercel Hobby. Landing page (with try-it box), /privacy, /admin, API under /api/v1.
- npm workspaces at root.

## Hard rules

- No secrets in /extension or Git. Secrets only in /web env vars.
- Validate every request and every AI response with Zod. Never cache invalid output.
- TypeScript strict. Small, single-purpose files. No dead code.
- Light theme only. Accent: deep teal. Root letters always rendered in the accent color.
- Arabic text: dir="rtl", Noto Naskh Arabic, min 22px for headwords.
- User-friendly first: friendly error messages, never raw errors; never show remaining-lookup counts.

## Product rules

- ق icon appears ONLY when the selection contains Arabic letters [؀-ۿ] and is ≤ 200 chars. Non-Arabic selections never show the icon; reverse lookup is via right-click menu, Alt+Q, or the toolbar popup search.
- Selections over 30 words: explain the first 30, with a note.
- Arabic types: "msa" | "quranic" | "auto". Auto = quranic if Quranic marks (U+06D6–U+06ED) are present or the host is a known Quran site.
- Levels: beginner | intermediate | advanced. Transliteration is academic (ā ī ū, ʿ for ع, ʾ for ء).
- Explanation languages: en, ur, tr, id, ms, fr, es, de (stable) + beta list.
- Limits: shared mode 30 lookups/day per install ID (+ per-IP backstop). Own-key mode: user's Groq key in chrome.storage.local, requests go directly from extension to Groq, local cap 300/day.
- Audio: speechSynthesis with an ar-\* voice, always speak the vocalized form. Hide the button if no Arabic voice.
- Rating prompt once after 6 successful lookups.

## Results UI (side panel, three layers)

1. Headword with tashkeel, transliteration, meaning in context, audio, save, "also possible" readings when ambiguous.
2. "How it's built" (lazy loaded): clitic breakdown chips, root, pattern + pattern meaning, POS, gender/number, plural; verbs: form I–X, past/present/masdar/active participle, 4-person past table.
3. "Word family" (lazy loaded): up to 4 related words from the root.
   Footer: 👎 Wrong? report button.

## API (all under /api/v1)

- POST /explain { selection, context, mode: "word"|"sentence"|"reverse", level, lang, arabicType } → layer 1
- POST /details { word, lang, level, arabicType } → layers 2+3
- POST /report { word, answer, note }
- Header x-install-id (UUID) required.

## Key pool

KEY_POOL env var = JSON array of { id, baseURL, apiKey, model, limits: { rpm, rpd, tpm, tpd } }, all OpenAI-compatible.
Pick healthy entry with most remaining daily tokens → pre-check estimated tokens vs Redis minute/day counters → call (15s timeout, JSON mode, max_tokens cap) → record usage.total_tokens and x-ratelimit-remaining-\* headers → 429: cooldown until reset header, next entry → 401/403: disable 24h, flag on /admin → 5xx/timeout: 30s cooldown, next → max 3 entries per request, then friendly 503.

## Token budgets (max_tokens)

Layer 1: 250 · details: 450 · sentence: 800 · reverse: 250 · translation of cached facts: 150. System prompt < 300 tokens, one compact example. Context ≤ 15 words each side. Short JSON keys, expanded in code.

## Cache (Upstash Redis)

- v1:facts:{arabicType}:{normWord} — 90 days
- v1:explain:{lang}:{level}:{normWord} — 30 days
- v1:ctx:{lang}:{hash} — 7 days
  Normalize: strip U+064B–U+065F, U+0670, U+06D6–U+06ED, tatweel U+0640; unify أ إ آ ٱ → ا.

## Env vars (/web)

KEY_POOL, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, ADMIN_PASSWORD, ALLOWED_EXTENSION_ORIGIN, DAILY_GLOBAL_TOKEN_BUDGET

## Privacy

Send only the selection, up to 15 words of context each side, settings, and a random install ID. Store no user text tied to users. Reports store word, answer, note only.
```

## Claude Code prompts

Run them in order, one at a time, at your own pace. After each one: test it, then commit (`git commit -am "step N"`) so you can roll back. When something breaks, paste the exact error and say whether it came from web or extension. CLAUDE.md holds the details, so the prompts stay short.

### Backend

**1. Scaffold**

```text
Read CLAUDE.md. Scaffold the monorepo exactly as described: npm workspaces, /web (Next.js App Router, TypeScript strict, Tailwind) and /extension (MV3, TypeScript, Vite with multiple entries: content script, service worker, side panel, popup, welcome, options). Add /web/.env.example with every env var from CLAUDE.md and make sure .env.local is gitignored. `npm run dev` must work in /web and `npm run build` in /extension. Add Vitest to both.
```

**2. Foundations: validation, normalizing, limits**

```text
In /web/lib create: redis.ts (Upstash client), schemas.ts (Zod schemas for every API request and for the AI's compact JSON plus its expanded form), normalize.ts (Arabic normalization from CLAUDE.md, plus a function that detects Quranic marks), ratelimit.ts (@upstash/ratelimit sliding window: 30/day per install ID, 60/day per IP; returns resetAt). Unit-test normalize.ts with MSA and Quranic Uthmani examples.
```

**3. Key pool**

```text
Build /web/lib/keypool.ts exactly as the Key pool section of CLAUDE.md describes. Parse KEY_POOL with Zod once. Redis keys: kp:tok:min:{id}:{minute}, kp:tok:day:{id}:{date}, kp:req:day:{id}:{date}, kp:cool:{id} (TTL), kp:off:{id} (TTL 24h). Export callModel({ messages, maxTokens, estimateTokens }) returning { content, usage, entryId }. Also enforce DAILY_GLOBAL_TOKEN_BUDGET across all entries. Write Vitest tests with mocked fetch: picks entry with most remaining tokens, skips cooled-down entries, handles 429 with retry-after, disables on 401, gives up after 3 entries. Never log keys.
```

**4. AI prompts and API routes**

```text
Build /web/lib/ai.ts and the routes POST /api/v1/explain, /api/v1/details, /api/v1/report as in CLAUDE.md.
- One short system prompt per request type (under 300 tokens each), one compact few-shot example, temperature 0.2, JSON mode, short keys expanded in code, max_tokens from the budget table.
- explain: mode word (layer 1, uses context to pick the reading and lists other readings if ambiguous), sentence (natural translation + per-word meaning/root/role, max 30 words), reverse (non-Arabic input → best Arabic equivalent with tashkeel, then layer 1 for it).
- Quranic type: classical meaning, note when it differs from modern use.
- Caching as in CLAUDE.md: facts cached once per word, explanations per language and level; translate cached facts instead of re-analyzing.
- CORS only for ALLOWED_EXTENSION_ORIGIN and the site's own origin; handle OPTIONS.
- Friendly error JSON: { code: "limit"|"busy"|"invalid"|"offline", message }.
Then write /web/scripts/eval.ts: 30 MSA words, 10 Quranic words, 5 sentences, 5 reverse lookups, in en and ur, saved to eval-results.json for manual review.
```

### Extension

**5. ق icon and side panel (layer 1)**

```text
Build the core extension flow from CLAUDE.md.
- manifest.json: name Qalam, permissions storage, sidePanel, contextMenus; host_permissions only for VITE_API_URL; content script on <all_urls> with all_frames true; command "lookup" with suggested key Alt+Q.
- Content script: on mouseup, if selection has Arabic letters and ≤ 200 chars, show a small round teal ق icon just below the selection end (Shadow DOM so page CSS can't touch it). Hide it on scroll, click elsewhere, Esc, or new selection. Never show it for non-Arabic text. Collect up to 15 words of context on each side.
- Clicking the icon sends the selection to the service worker, which opens the side panel for that tab immediately (user gesture) and calls /api/v1/explain with x-install-id.
- Side panel: layer 1 as in CLAUDE.md, loading skeleton, friendly errors (limit reached: "You've used today's free lookups. Come back tomorrow or add your own free Groq key in settings.").
- Root letters in the headword drawn in the accent color.
- Service worker creates the install ID on install and keeps a local cache of the last 200 results.
```

**6. Layers 2 and 3, audio, save, report**

```text
In the side panel add the collapsible "How it's built" and "Word family" sections, fetched from /api/v1/details only when opened, then cached locally. Add: clitic breakdown chips, pattern meaning line, verb table. Audio button using speechSynthesis with an ar-* voice speaking the vocalized form, hidden if no Arabic voice exists. Save star (stores word, vocalized, meaning, root, pattern, source sentence, page URL, date; deduplicated by normalized word). "👎 Wrong?" opens a small note field and posts to /api/v1/report. For Quranic results, show one quiet line: "Word meaning only; for tafsir consult scholars." Each word in a sentence result is clickable and opens its own result.
```

**7. Other ways in, popup and settings**

```text
Add: right-click menu "Look up with Qalam" (works for any language, reverse lookup when not Arabic); the Alt+Q command (looks up the current selection, any language); toolbar popup with a search box (any language), level and language selectors, Arabic type, and "Disable on this site" (stored per hostname, content script respects it). Options page: all settings, double-click to look up (off by default), own Groq key field with a "Test key" button (own-key mode calls Groq directly from the service worker using the same prompts, local cap 300/day), privacy link. Settings in chrome.storage.sync, own key in chrome.storage.local only.
```

**8. Onboarding and rating prompt**

```text
On install, open welcome.html: screen 1 level + explanation language (with a clear "Skip, use defaults" button), screen 2 Arabic type (MSA / Quranic / Auto), screen 3 a sample Arabic sentence to try highlighting, plus a tip to pin Qalam to the toolbar. Defaults: beginner, English, auto. After the 6th successful lookup, show once in the side panel a small dismissible card asking for a Chrome Web Store rating (link placeholder).
```

**9. Saved words and review**

```text
In the side panel add tabs: Result, Saved, Review. Saved: newest first, search, group by root (root letters in accent color), delete, "Export for Anki" CSV (front: vocalized Arabic; back: meaning, transliteration, root). Review: SM-2 spaced repetition (Again/Hard/Good/Easy), Space to reveal, 1–4 to rate, due count shown as the toolbar badge.
```

### Website and operations

**10. Landing page and privacy**

```text
In /web build the landing page: headline "See how every Arabic word is built", Add to Chrome button (placeholder link), a try-it box that calls /api/v1/explain and renders the same three-layer result (this is also the mobile version), a short root + pattern explainer showing ك ت ب becoming كِتَاب / كَاتِب / مَكْتَبَة, "Who it's for" (Quran students, MSA learners, Urdu speakers), a free-and-private section with the GitHub link, FAQ. Light theme, deep teal accent, Noto Naskh Arabic. Then /privacy in plain language: what is sent (selection, short context, settings, random install ID), that the server forwards text to the AI providers in the pool, caching by word not by user, own-key mode sends text directly to Groq, reports store word/answer/note only, saved words stay in the browser, contact email placeholder, last-updated date.
```

**11. Admin page and stats**

```text
Build /admin protected by ADMIN_PASSWORD (httpOnly cookie session). Show: each key pool entry with status (ok / cooling / disabled), tokens and requests used today vs limits; global token budget used; cache hit rate today; lookups per day for 14 days; top languages; wrong-answer reports with "mark fixed". Stats come from anonymous Redis counters incremented in the API (no install IDs or text stored in stats).
```

**12. Cache pre-fill**

```text
Write /web/scripts/prefill.ts that reads a word list (wordlists/msa-top-1000.txt and wordlists/quran-frequent.txt, one word per line, I will supply them), skips words already cached, and generates facts + English explanations slowly enough to stay under 50% of the pool's per-minute token limits. It must be resumable, log progress, and stop cleanly when the daily budget is near.
```

**13. Deploy and connect**

```text
Prepare /web for Vercel (project root /web) and list every env var to add in the dashboard. Make the extension build read VITE_API_URL so I can point it at production, and tell me how to find my extension ID for ALLOWED_EXTENSION_ORIGIN. Give me a production checklist: curl test, extension test, rate-limit test (31 requests), key failover test (put an invalid key first), admin page check.
```

**14. Hardening and store package**

```text
Review the whole repo for: secrets in the extension bundle or Git history, missing validation, unhandled promise rejections, CORS mistakes, and broader permissions than needed. Fix and list what you changed. Add `npm run package` in /extension that builds with the production URL and zips dist as qalam-v{version}.zip. Create icons (teal ق) at 16/32/48/128 px. Write STORE_LISTING.md: 132-character summary, full description (mention the name "Qalam" and its meaning, قلم = pen), single-purpose statement, and one justification sentence per permission.
```
