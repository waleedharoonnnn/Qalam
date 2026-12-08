# Deploy and connect

## 1. Vercel project

1. Push the repo to GitHub, then in Vercel: **Add New → Project → import the repo**.
2. **Root Directory: `web`**. Framework preset: Next.js (auto-detected). Leave build and install commands on their defaults; Vercel finds the npm workspace lock file at the repo root.
3. Node.js version comes from `web/package.json` (`engines.node: 22.x`).
4. Add the environment variables below (Settings → Environment Variables, scope **Production**), then deploy.

| Variable | Value |
| --- | --- |
| `KEY_POOL` | JSON array, one line: `[{"id":"g1","baseURL":"https://api.groq.com/openai/v1","apiKey":"gsk_…","model":"…","limits":{"rpm":30,"rpd":1000,"tpm":6000,"tpd":100000}}]` |
| `UPSTASH_REDIS_REST_URL` | From the Upstash console (REST API section) |
| `UPSTASH_REDIS_REST_TOKEN` | From the Upstash console (the read-write token, not the read-only one) |
| `ADMIN_PASSWORD` | A long random password, **at least 12 characters** (shorter turns /admin off) |
| `ALLOWED_EXTENSION_ORIGIN` | `chrome-extension://<id>` (see step 3). Several, comma-separated, e.g. store ID + your unpacked dev ID |
| `DAILY_GLOBAL_TOKEN_BUDGET` | Total tokens per day across all keys, e.g. a bit under the sum of every entry's `tpd` |

Changing an env var needs a redeploy (Deployments → ⋯ → Redeploy).

## 2. Point the extension at production

Put your deployment URL in `extension/.env.production`:

```
VITE_API_URL=https://your-app.vercel.app
```

- `npm run build -w extension`: development build, talks to `http://localhost:3000`.
- `npm run build:prod -w extension`: production build, uses `.env.production`. It refuses to build if the URL is empty, not https, or localhost.

The manifest's `host_permissions` is generated from this URL, so the extension can only talk to that one server.

## 3. Find the extension ID

- **Unpacked (testing):** `chrome://extensions` → turn on Developer mode → Load unpacked → pick `extension/dist`. The ID is the 32-letter string on Qalam's card. It depends on the folder path, so it changes if you load it from somewhere else.
- **Chrome Web Store:** upload the zip as a draft in the developer dashboard. The item ID is shown on the item page (and is the last part of the store URL). You get it before review, so set `ALLOWED_EXTENSION_ORIGIN` and redeploy before you submit.

Use both while testing: `chrome-extension://<store-id>,chrome-extension://<unpacked-id>`.

## 4. Production checklist

Use bash (Git Bash is fine). Set these first:

```bash
API=https://your-app.vercel.app
ID=$(node -e "console.log(crypto.randomUUID())")
BODY='{"selection":"book","mode":"reverse","level":"beginner","lang":"en","arabicType":"auto"}'
```

The examples use an English word on purpose: Git Bash on Windows can garble Arabic in `-d '…'`. To send Arabic, write the body to a file with Node and use `--data-binary @body.json`.

- [ ] **curl test**: returns JSON with `"mode":"reverse"` and an Arabic `vocalized` word.
  ```bash
  curl -s -X POST "$API/api/v1/explain" -H "content-type: application/json" -H "x-install-id: $ID" -d "$BODY"
  ```
- [ ] **Bad requests are friendly**: no install ID → `400` with `{"code":"invalid",…}`.
  ```bash
  curl -s -w " %{http_code}\n" -X POST "$API/api/v1/explain" -H "content-type: application/json" -d "$BODY"
  ```
- [ ] **CORS**: a foreign origin gets no `access-control-allow-origin` header.
  ```bash
  curl -s -i -X OPTIONS "$API/api/v1/explain" -H "origin: https://evil.example" | head -1   # expect 403
  ```
- [ ] **Extension test**: load the production build (`extension/dist` after `build:prod`), highlight Arabic on a news site and on a Quran site, open both "How it's built" and "Word family", try right-click and Alt+Q on an English word, and send a 👎 report.
- [ ] **Rate-limit test (31 requests)**: same install ID, same word (cached after the first call, so it costs no tokens). Expect thirty `200`s, then `429`.
  ```bash
  ID=$(node -e "console.log(crypto.randomUUID())")
  for i in $(seq 1 31); do
    curl -s -o /dev/null -w "$i %{http_code}\n" -X POST "$API/api/v1/explain" \
      -H "content-type: application/json" -H "x-install-id: $ID" -d "$BODY"
  done
  ```
  The 31st body should be the friendly "You've used today's free lookups…" message. This also uses 30 of your IP's 60 daily lookups.
- [ ] **Key failover test**: in `KEY_POOL`, add a copy of your first entry at the **front** with `"id":"bad"` and `"apiKey":"invalid"`, then redeploy. Look up a word that is **not cached yet** (cached words never reach the key pool). The lookup must still succeed, and /admin must show `bad` as **disabled (401/403)**. Afterwards remove the entry and redeploy. (The disabled flag expires on its own after 24h, or delete `kp:off:bad` in the Upstash data browser.)
- [ ] **Admin page**: `/admin` asks for the password; a wrong one says "Wrong password." After signing in you see every key entry, today's token use, the global budget, cache hit rate, lookups per day, top languages and reports. "Mark fixed" removes a report. Sign out works.
- [ ] **Landing page**: the try-it box works on your phone, and /privacy loads.
