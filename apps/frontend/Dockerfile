# syntax=docker/dockerfile:1
# Build the SPA and serve it with nginx, proxying /api to the backend.
FROM node:20-alpine AS build
WORKDIR /app
ENV CI=true
COPY package.json package-lock.json* turbo.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/scoring-rules/package.json packages/scoring-rules/
COPY apps/frontend/package.json apps/frontend/
RUN npm install
COPY packages ./packages
COPY apps/frontend ./apps/frontend
RUN npm run build --workspace=@credit-scoring/shared-types \
  && npm run build --workspace=frontend

FROM nginx:1.27-alpine AS runtime
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
