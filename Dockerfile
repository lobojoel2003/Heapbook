# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG APP_VERSION=""
ARG BUILD_NUMBER=0
ARG GIT_SHA=unknown
ARG BUILD_DATE=""
ENV APP_VERSION=${APP_VERSION} BUILD_NUMBER=${BUILD_NUMBER} GIT_SHA=${GIT_SHA} BUILD_DATE=${BUILD_DATE}
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
ARG APP_VERSION=""
ARG BUILD_NUMBER=0
ARG GIT_SHA=unknown
ARG BUILD_DATE=""
LABEL org.opencontainers.image.title="Heapbook" \
	org.opencontainers.image.description="Drop-offs, piles and reports for community composters." \
	org.opencontainers.image.source="https://github.com/lobojoel2003/Heapbook" \
	org.opencontainers.image.licenses="AGPL-3.0-or-later" \
	org.opencontainers.image.version="${APP_VERSION}" \
	org.opencontainers.image.revision="${GIT_SHA}" \
	org.opencontainers.image.created="${BUILD_DATE}" \
	io.heapbook.build-number="${BUILD_NUMBER}"
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./build
COPY --from=build --chown=node:node /app/migrations ./migrations
COPY --from=build --chown=node:node /app/scripts/migrate.js /app/scripts/seed-demo.js ./scripts/
COPY --from=build --chown=node:node /app/src/lib/server/migrate.js ./src/lib/server/migrate.js
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
	CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1
CMD ["node", "build"]
