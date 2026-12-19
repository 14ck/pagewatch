# Pagewatch

A small self-hosted web scraper with a UI. You add **pages** (URLs) and describe what to pick out of
each one with CSS selectors. On a schedule, a headless Chromium (Playwright) loads every page, reads
the **items** you asked for, and filters them. The current items from all pages make up the
**data-set**, which the app shows in one list and serves through a small JSON API.

It's handy for keeping an eye on things that have no feed or API: software release versions, job
boards, news front pages, product listings, forum threads.

SvelteKit · TypeScript · daisyUI · Playwright · SQLite · Docker.

## Features

- **Real browser.** Pages are loaded in headless Chromium, so sites built with JavaScript work.
  You can wait for a selector on pages that render late.
- **Selectors, no code.** One CSS selector picks the items, and each named field reads text, a link,
  an image source, HTML, or any attribute from inside the item.
- **Filters.** Include or exclude keywords, keep or drop regex matches, drop duplicates, and cap
  the item count.
- **Test before you save.** _Test scrape_ runs the form without saving it. It shows what matched,
  what was dropped and why, and a screenshot of what the browser saw.
- **Scheduled runs.** One cron schedule for all pages, with presets and a preview of the next run
  times. Pages can also be run by hand.
- **JSON API.** Read the data-set from scripts, dashboards or home-automation tools with an API key.
- **Small footprint.** One container and one SQLite file. No external database or queue.
- **Works behind a tunnel or reverse proxy**, and directly over http on your LAN.

## Requirements

- Docker with the Compose plugin (`docker compose`).
- About 1 GB of RAM free while scrapes run (Chromium), and about 1.5 GB of disk for the image.
- An `amd64` or `arm64` host.

## Quick start

```sh
git clone <this-repo-url> pagewatch
cd pagewatch
cp .env.example .env
```

Edit `.env`:

```sh
ADMIN_PASSWORD=<at least 8 characters>
SESSION_SECRET=<output of: openssl rand -hex 32>
TZ=America/Chicago            # your timezone, so "06:00" means 06:00 for you
```

Then start it:

```sh
docker compose up -d          # builds the image the first time, then starts it
```

Open `http://<host-ip>:3000`, go to **Pages**, and sign in with `ADMIN_PASSWORD`.

The first `up` builds the image on the host, so all you need is Docker. The app keeps its data in
`./data/pagewatch.db` (SQLite).

> `./data` must be writable by uid 1000 (the container's `node` user). If the container logs a
> permission error, run `sudo chown -R 1000:1000 data`.

## Using it

### Screens

| Screen       | Path        | Who can open it                                                                                        |
| ------------ | ----------- | ------------------------------------------------------------------------------------------------------ |
| **Data-set** | `/`         | Anyone who can reach the app. Every item from every page, with page chips, search and per-page status. |
| **Pages**    | `/pages`    | Admin. Add, edit, enable or disable, reorder, run now, run all, delete.                                |
| **Settings** | `/settings` | Admin. The cron schedule and the API key.                                                              |

### Adding a page

Each page has:

- **URL**: the page to load.
- **Item selector**: a CSS selector where each match is one item, e.g. `.athing` or `ul.results > li`.
  Up to 1,000 matches are read.
- **Fields**: each has a name, a selector _inside the item_ (leave it empty to use the item itself),
  and what to read: `text`, `href`, `src`, `html`, or any attribute name such as `datetime` or
  `data-id`. Links and image sources are made absolute. The first `text` field is shown as the
  item's title, and the first `href` field as its link.
- **Wait for** (optional): a selector to wait for before reading, for pages that render late.
- **Timeout**: how long to wait for the page, 1 to 60 seconds (default 30).
- **Filters**, applied in this order:
  1. Include keywords and exclude keywords (case-insensitive, on one field or all fields).
  2. A regex on a field, keeping or dropping matches.
  3. Drop duplicates by a field.
  4. A maximum item count.

Use **Test scrape** while you work. It shows the matched, parsed and kept counts, each dropped item
with the reason, the raw items, and a screenshot. Nothing is saved until you press **Save**.

### Writing selectors

Selectors are standard CSS, the same as `document.querySelectorAll()` in a browser. XPath and
Playwright-only syntax (`text=…`, `>>`) are not supported. `:has()` works.

To find one, right-click the element in your browser, choose **Inspect**, and look for a class or
attribute that repeats once per item. Check it in the devtools console:

```js
document.querySelectorAll('.your-selector').length;
```

Prefer classes and attributes that describe the content (`.product-card`, `[data-testid="row"]`)
over generated IDs like `#c331231` or `.css-1x2y3z`. Generated names often change when the site is
rebuilt or the content is updated.

### Examples

**Hacker News front page**

| Setting       | Value                                  |
| ------------- | -------------------------------------- |
| URL           | `https://news.ycombinator.com/`        |
| Item selector | `.athing`                              |
| Field `title` | selector `.titleline > a`, read `text` |
| Field `link`  | selector `.titleline > a`, read `href` |
| Filters       | max items `10`                         |

**A single value, such as the latest version of a piece of software**

Given a page with:

```html
<div class="csc-typography">
	<h2>Example Designer Software v10.5.2</h2>
	<p>Released November 19, 2026</p>
</div>
```

| Setting          | Value                                                     |
| ---------------- | --------------------------------------------------------- |
| Item selector    | `div.csc-typography:has(> h2)`                            |
| Field `version`  | selector `h2`, read `text`                                |
| Field `released` | selector `p`, read `text`                                 |
| Filters          | include `Designer Software v` on `version`, max items `1` |

Then `GET /api/v1/pages/<id>/top` returns just that item.

### Runs and history

- Every enabled page runs on the schedule (default every 30 minutes). Up to `SCRAPE_CONCURRENCY`
  pages run at once.
- _Run now_ and _Run all_ start in the background and return at once. The page refreshes itself
  until the run finishes.
- Each successful run replaces that page's items. A failed run keeps the previous items and shows
  the error.
- Each page keeps its last 50 runs in its history.

### Schedule and timezone

The schedule is a standard 5-field cron expression set in **Settings**, with presets for every 15
or 30 minutes, every hour, every 6 hours, and daily at 06:00. Settings shows the next three run
times so you can check it.

Cron times use the container's timezone, which is **UTC** unless you set `TZ` in `.env`. Use an
[IANA name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones) such as
`America/Chicago` or `Europe/London`, then run `docker compose up -d` to apply it.

## API

Generate a key in **Settings**. It is shown only once, and only its hash is stored. You can
regenerate or revoke it at any time.

Send it as `Authorization: Bearer <key>` or `X-API-Key: <key>`.

| Endpoint                         | Returns                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /api/v1/data-set`           | All pages with their items. `?pages=1,3` picks some pages; `?limit=N` gives the top N per page. |
| `GET /api/v1/pages`              | Pages without items (id, name, url, status, itemCount).                                         |
| `GET /api/v1/pages/:id/data-set` | One page with its items. Takes `?limit=N`.                                                      |
| `GET /api/v1/pages/:id/top`      | The first item of one page (404 if it has none yet).                                            |
| `GET /healthz`                   | `ok`. Needs no key; used by Docker's health check.                                              |

```sh
curl -H "Authorization: Bearer $PAGEWATCH_KEY" "http://pagewatch.local:3000/api/v1/data-set?limit=5"
```

```jsonc
{
	"generatedAt": "2026-12-11T19:13:15.527Z",
	"pages": [
		{
			"id": 2,
			"name": "Hacker News",
			"url": "https://news.ycombinator.com/",
			"enabled": true,
			"lastRunAt": "2026-12-11T19:13:14.461Z",
			"lastStatus": "ok",
			"lastError": null,
			"itemCount": 10,
			"items": [
				{
					"id": 3,
					"pageId": 2,
					"position": 0,
					"scrapedAt": "2026-12-11T19:13:14.461Z",
					"data": { "title": "…", "link": "https://…" }
				}
			]
		}
	]
}
```

Each item's `data` holds one key per field you defined on the page.

## Configuration (`.env`)

| Variable             | Default  | What it does                                                                                  |
| -------------------- | -------- | --------------------------------------------------------------------------------------------- |
| `ADMIN_PASSWORD`     | required | Password for Pages and Settings (at least 8 characters).                                      |
| `SESSION_SECRET`     | derived  | Signs login cookies (valid 7 days). Without it, changing the password signs everyone out.     |
| `TZ`                 | `UTC`    | Timezone for the cron schedule, e.g. `America/Chicago`.                                       |
| `PAGEWATCH_PORT`     | `3000`   | Port on the host.                                                                             |
| `SCRAPE_CONCURRENCY` | `2`      | Pages scraped at the same time (1–8). Each one is a Chromium tab, so raise it with care.      |
| `TRUST_PROXY`        | `true`   | Trust `X-Forwarded-Proto` and `CF-Connecting-IP`. Set `false` for LAN-only use with no proxy. |

After changing `.env`, run `docker compose up -d` to recreate the container.

## Deployment

### Network access

By default the app listens on port `3000` on every address of the host. To allow only the host
itself, change the port line in `compose.yaml` to:

```yaml
- '127.0.0.1:${PAGEWATCH_PORT:-3000}:3000'
```

### Behind a tunnel or reverse proxy

Point your tunnel (Cloudflare Tunnel, Tailscale Funnel, …) or reverse proxy (Caddy, nginx, Traefik,
…) at `http://<host-ip>:3000`. Things to know:

- **Keep the public `Host` header.** Don't override it in the proxy. The app checks that form posts
  come from its own origin, and a rewritten Host makes them fail with
  `403 Cross-site POST form submissions are forbidden`.
- **Send `X-Forwarded-Proto: https`** if the proxy terminates TLS. Most do this by default. The login
  cookie is marked `Secure` when the request came in over https. Requests without the header are
  treated as plain http, so LAN access keeps working.
- **Client IP.** Login rate limiting uses `CF-Connecting-IP` when present, otherwise the connecting
  address. Behind a proxy that doesn't send `CF-Connecting-IP`, all clients look like the proxy, so
  rate limits are shared.
- **Request timeouts.** _Test scrape_ stops itself after 80 seconds, so it fits inside proxies that
  end requests after 100 seconds (Cloudflare's limit).
- **Bot protection.** If your proxy has a bot challenge or WAF, let `/api/` through, or
  server-to-server API calls will get an HTML challenge page in place of JSON.

### Updating

```sh
git pull
docker compose up -d --build
```

Database migrations run automatically at startup.

### Backups

Everything lives in `./data`. Stop the container (`docker compose stop`) and copy the folder, or
back it up live with `sqlite3 data/pagewatch.db ".backup backup.db"`.

## Security

- **Pages** and **Settings** need the admin password. The **Data-set** page (`/`) is readable by
  anyone who can reach the app, and the API needs a key. If the app is reachable from the internet
  and you don't want the data-set public, put it behind your proxy's own login (for example
  Cloudflare Access or an auth middleware).
- After 5 wrong passwords from one IP in 15 minutes, that IP is blocked for 15 minutes. After 30
  wrong passwords from all IPs combined, login is paused. Bad API keys are limited to 20 per IP per
  15 minutes (then `429`).
- Login cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` over https.
- Responses carry a strict Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff` and
  `Referrer-Policy: same-origin`. Admin and API responses are `no-store`.
- The app asks search engines not to index it (`robots.txt` and a `noindex` meta tag).
- The scraper runs pages in a fresh browser context each time, with no stored cookies.

## Troubleshooting

| Symptom                                              | Cause and fix                                                                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Next run time is off by some hours                   | The container is on UTC. Set `TZ` in `.env` and run `docker compose up -d`.                                                   |
| _Test scrape_ says 0 matched                         | The selector is wrong or the content hadn't loaded. Check the screenshot, test the selector in devtools, or set **Wait for**. |
| `Timed out waiting for "…"`                          | The **Wait for** selector never appeared. Check it against the screenshot, or raise the timeout.                              |
| The screenshot shows a captcha or "access denied"    | The site blocks automated browsers. Pagewatch doesn't try to get around this.                                                 |
| `Invalid item selector: …`                           | The selector isn't valid CSS. XPath and Playwright-only syntax aren't supported.                                              |
| `403 Cross-site POST form submissions are forbidden` | Your proxy rewrites the `Host` header or protocol. See [Behind a tunnel or reverse proxy](#behind-a-tunnel-or-reverse-proxy). |
| You sign in and land back on the login page          | The cookie is `Secure` but the browser is on http. Check what your proxy sends, or set `TRUST_PROXY=false` for LAN-only use.  |
| Container restarts with `Invalid configuration: …`   | A required variable in `.env` is missing or invalid; the message says which.                                                  |
| Permission errors on `/data`                         | `sudo chown -R 1000:1000 data`.                                                                                               |
| Chromium crashes on large pages                      | Keep `shm_size: 1gb` in `compose.yaml`, and lower `SCRAPE_CONCURRENCY`.                                                       |

Logs: `docker compose logs -f pagewatch`.

## Scraping responsibly

Check a site's terms of use and `robots.txt` before you watch it, and keep the schedule gentle.
Every 30 minutes is plenty for most pages. Pagewatch loads each page once per run and doesn't
follow links.

## Development

Needs Node.js 24 or newer and pnpm.

```sh
pnpm install
pnpm exec playwright install chromium
echo "ADMIN_PASSWORD=devpassword" > .env
pnpm dev                 # http://localhost:5173
```

```sh
pnpm check               # type-check
pnpm test                # unit tests (Vitest)
pnpm lint                # formatting check (Prettier)
pnpm build               # production build into build/
pnpm db:generate         # new migration after editing src/lib/server/db/schema.ts
```

### Layout

| Path                          | What's there                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/lib/server/scraper/`     | Browser handling, extraction and runs.                                                                     |
| `src/lib/server/db/`          | Drizzle schema and database setup.                                                                         |
| `src/lib/server/scheduler.ts` | The cron job.                                                                                              |
| `src/lib/server/auth.ts`      | Sessions, client IP and API key checks.                                                                    |
| `src/lib/components/`         | UI components, including the page editor and test panel.                                                   |
| `src/routes/`                 | Pages, form actions and the API (`api/v1/`).                                                               |
| `drizzle/`                    | SQL migrations, applied at startup.                                                                        |
| `server.js`                   | Production entry. Wraps the adapter-node handler so the app works both behind a proxy and over plain http. |
