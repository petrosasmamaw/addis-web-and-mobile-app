# syntax=docker/dockerfile:1
# Electro Market API — multi-stage build, runs as a non-root user.
#
#   docker build -t electro-market-api ./backend
#   docker run --env-file backend/.env -p 5050:5050 electro-market-api
#
# Release step (run once per deploy, before the new version takes traffic):
#   docker run --rm --env-file backend/.env electro-market-api npm run migrate:prod

# ---- build: install all deps, compile TypeScript ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ---- deps: production dependencies only ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---- runtime ----
FROM node:22-alpine
ENV NODE_ENV=production PORT=5050
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node db ./db
USER node
EXPOSE 5050
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["node", "dist/server.js"]
