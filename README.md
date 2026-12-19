# Pagewatch

A small self-hosted scraper. You add **pages** (URLs). On a schedule, a headless Chromium (Playwright)
loads each page and picks out **items** with a CSS selector, then reads named fields from each one.
Filters trim the items. The current items from every page make up the **data-set**, which is shown
in one list and served by a small JSON API.

SvelteKit · TypeScript · daisyUI (business theme) · Playwright · SQLite · Docker.

## Run it

```sh
cp .env.example .env     # set ADMIN_PASSWORD, SESSION_SECRET
docker compose up -d     # builds the image the first time, then starts it
```

That's all. The first `up` builds the image, so you need only Docker on the host. Data (SQLite)
lives in `./data`. After pulling new code, run `docker compose up -d --build`.

- The app listens on port `3000` on all of the host's addresses, so a tunnel or reverse proxy on
  another machine can reach it at `http://<host-ip>:3000`. To allow this machine only, bind the port
  line in `compose.yaml` to `127.0.0.1`.
- Behind a tunnel or proxy, leave the `Host` header as the public hostname (no _HTTP Host Header_
  override), so form posts pass the CSRF check. Requests that arrive without `X-Forwarded-Proto`
  are treated as plain http, so LAN access still works.
- `./data` must be writable by uid 1000 (the container's `node` user). If it isn't:
  `sudo chown -R 1000:1000 data`.

## Using it

- **Data-set** (`/`): every item from every page in one list, with page chips, search and per-page
  status. Anyone who can reach the app can read it.
- **Pages** (`/pages`, needs the password): add, edit, enable or disable, reorder, run now, delete.
  - **Item selector**, the identifier: a CSS selector where each match is one item, e.g. `.athing`.
  - **Fields**: a name, a selector inside the item (empty = the item itself), and what to read:
    `text`, `href`, `src`, `html`, or any attribute name. Links are made absolute. The first `text`
    field is shown as the title and the first `href` field as its link.
  - **Wait for**: an optional selector to wait for on pages that render late.
  - **Filters**: include and exclude keywords (case-insensitive, on one field or all fields), a regex
    on a field (keep or drop matches), drop duplicates by a field, and a maximum item count. They are
    applied in that order.
  - **Test scrape**: runs the unsaved form and shows matched, parsed and kept counts, the dropped items
    with the reason for each, the raw items, and a screenshot of what the browser saw. Nothing is saved.
- **Settings** (`/settings`, needs the password): the cron schedule (with presets and the next run
  times) and the API key (generate, regenerate or revoke; it is shown only once).

Each run replaces that page's items. A failed run keeps the previous items and shows the error. Each
page keeps its last 50 runs in its history.

## API

Every endpoint needs the key from Settings, sent as `Authorization: Bearer <key>` or `X-API-Key: <key>`.
Repeated bad keys from one IP are blocked for 15 minutes (429).

| Endpoint                         | Returns                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /api/v1/data-set`           | All pages with their items. `?pages=1,3` picks some pages; `?limit=N` gives the top N per page. |
| `GET /api/v1/pages`              | Pages without items (id, name, url, status, itemCount).                                         |
| `GET /api/v1/pages/:id/data-set` | One page with its items. Takes `?limit=N`.                                                      |
| `GET /api/v1/pages/:id/top`      | The first item of one page (404 if it has none yet).                                            |
| `GET /healthz`                   | `ok` (no key; used by Docker's health check).                                                   |

```sh
curl -H "Authorization: Bearer $PAGEWATCH_KEY" "https://pagewatch.example.com/api/v1/data-set?limit=5"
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

## Configuration (`.env`)

| Variable             | Default  | What it does                                                                                       |
| -------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| `ADMIN_PASSWORD`     | required | Password for Pages and Settings (at least 8 characters).                                           |
| `SESSION_SECRET`     | derived  | Signs login cookies (7 days). Without it, changing the password signs everyone out.                |
| `PAGEWATCH_PORT`     | `3000`   | Host port.                                                                                         |
| `TZ`                 | `UTC`    | Timezone for the cron schedule, e.g. `America/Chicago`.                                            |
| `SCRAPE_CONCURRENCY` | `2`      | Pages scraped at the same time (1–8).                                                              |
| `TRUST_PROXY`        | `true`   | Trust `X-Forwarded-Proto` and `CF-Connecting-IP`. Set `false` only for LAN-only use with no proxy. |

## Development

```sh
pnpm install
pnpm exec playwright install chromium
echo "ADMIN_PASSWORD=devpassword" > .env
pnpm dev                 # http://localhost:5173
pnpm check && pnpm test && pnpm build
pnpm db:generate         # after editing src/lib/server/db/schema.ts
```

Layout: `src/lib/server/` holds the scraper (`scraper/`), the database (`db/`), auth, the scheduler
and the API helpers. Routes live in `src/routes/`. `server.js` is the production entry; it wraps the
adapter-node handler so the app works both behind a tunnel or proxy and over plain http on the LAN.
