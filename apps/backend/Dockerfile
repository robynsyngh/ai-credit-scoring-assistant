# syntax=docker/dockerfile:1
# Multi-stage build for the backend. Builds shared workspace packages then the
# backend, and produces a lean production image.
FROM node:20-alpine AS base
WORKDIR /app
ENV CI=true

# ---- Install dependencies (full monorepo for workspace resolution) ----
FROM base AS deps
COPY package.json package-lock.json* turbo.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/scoring-rules/package.json packages/scoring-rules/
COPY apps/backend/package.json apps/backend/
RUN npm install

# ---- Build ----
FROM deps AS build
COPY packages ./packages
COPY apps/backend ./apps/backend
RUN npm run build --workspace=@credit-scoring/shared-types \
  && npm run build --workspace=@credit-scoring/scoring-rules \
  && npm run build --workspace=backend

# ---- Runtime ----
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/backend/package.json ./apps/backend/package.json
COPY --from=build /app/apps/backend/dist ./apps/backend/dist
COPY database ./database

EXPOSE 4000
WORKDIR /app/apps/backend
CMD ["node", "dist/server.js"]
