# syntax=docker/dockerfile:1.7
# React app built with Vite, served by unprivileged nginx (port 8080).
ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS build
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
COPY . .
ENV NX_DAEMON=false NX_NO_CLOUD=true
RUN yarn nx build @upwatch/web

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
# Where /api/ requests go. In Kubernetes the Ingress routes /api directly to the api.
ENV API_UPSTREAM=http://api:3000
COPY docker/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
