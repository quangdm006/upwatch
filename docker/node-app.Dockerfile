# syntax=docker/dockerfile:1.7
# One image recipe for the NestJS apps: docker build --build-arg APP=api|scheduler|worker
ARG NODE_IMAGE=node:22-alpine

# ---- 1. Install every dependency (shared by all apps, cached on package.json/yarn.lock)
FROM ${NODE_IMAGE} AS deps
WORKDIR /repo
RUN corepack enable
COPY package.json yarn.lock .yarnrc.yml ./
COPY apps/api/package.json apps/api/
COPY apps/scheduler/package.json apps/scheduler/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
COPY libs/checks/package.json libs/checks/
COPY libs/shared/config/package.json libs/shared/config/
COPY libs/shared/entities/package.json libs/shared/entities/
COPY libs/shared/messaging/package.json libs/shared/messaging/
COPY libs/shared/observability/package.json libs/shared/observability/
RUN --mount=type=cache,target=/root/.yarn/berry/cache \
    yarn install --immutable

# ---- 2. Build the app bundle (workspace libs are bundled in by webpack)
FROM deps AS build
ARG APP
COPY . .
ENV NX_DAEMON=false NX_NO_CLOUD=true NODE_ENV=production
RUN yarn nx build @upwatch/${APP}

# ---- 3. Production dependencies of this app only
FROM deps AS prod-deps
ARG APP
RUN --mount=type=cache,target=/root/.yarn/berry/cache \
    yarn workspaces focus @upwatch/${APP} --production \
 && mkdir -p apps/${APP}/node_modules

# ---- 4. Runtime: non-root, no build tools, no sources
FROM ${NODE_IMAGE} AS runtime
ARG APP
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=prod-deps /repo/apps/${APP}/node_modules ./apps/${APP}/node_modules
COPY --from=build /repo/apps/${APP}/dist ./apps/${APP}/dist
WORKDIR /app/apps/${APP}
# The "node" user (uid 1000) ships with the official image. Files stay root-owned and
# read-only for it; the container can also run with a read-only root filesystem.
USER node
CMD ["node", "dist/main.js"]
