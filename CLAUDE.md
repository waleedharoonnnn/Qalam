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

- v2:facts:{arabicType}:{normWord} — 90 days (bump the version whenever a prompt changes)
- v2:explain:{lang}:{level}:{arabicType}:{normWord} — 30 days
- v2:ctx:{lang}:{hash} — 7 days
  Normalize: strip U+064B–U+065F, U+0670, U+06D6–U+06ED, tatweel U+0640; unify أ إ آ ٱ → ا.

## Env vars (/web)

KEY_POOL, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, ADMIN_PASSWORD, ALLOWED_EXTENSION_ORIGIN, DAILY_GLOBAL_TOKEN_BUDGET

## Privacy

Send only the selection, up to 15 words of context each side, settings, and a random install ID. Store no user text tied to users. Reports store word, answer, note only.
