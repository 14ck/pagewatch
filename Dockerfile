# syntax=docker/dockerfile:1
# Pagewatch: SvelteKit + Playwright (Chromium) + SQLite. Build with `docker compose up -d`.

FROM node:26-bookworm-slim AS base
RUN npm install -g pnpm@12.25.1
WORKDIR /app
# Tools to compile better-sqlite3 if no prebuilt binary matches.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod

FROM node:26-bookworm-slim AS runtime
ENV NODE_ENV=production \
	PORT=3000 \
	DATA_DIR=/data \
	MIGRATIONS_DIR=/app/drizzle \
	PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json server.js ./
# Chromium (headless shell) plus its OS libraries, at the exact version the playwright package expects.
RUN node node_modules/playwright/cli.js install --with-deps --only-shell chromium \
	&& rm -rf /var/lib/apt/lists/*
COPY --from=build /app/build ./build
COPY drizzle ./drizzle
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
	CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
