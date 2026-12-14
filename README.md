# UpWatch

Self-hosted uptime monitoring platform (HTTP(S) and TCP checks, incidents, Telegram alerts,
public status pages), built as a DevOps portfolio project. See [ROADMAP.md](ROADMAP.md) for
the plan and [CLAUDE.md](CLAUDE.md) for the full architecture.

> Status: phase 1, step 1 — repository skeleton. Apps only expose `/healthz` so far.

## Architecture

```
web (React) ──REST──> api (NestJS) ──> MongoDB
                                         ▲
scheduler (NestJS) ──> RabbitMQ check.jobs ──> worker (NestJS, N replicas) ──┘
                                                 └──> Telegram
```

## Repository layout

| Path                        | What                                                                             |
| --------------------------- | -------------------------------------------------------------------------------- |
| `apps/api`                  | NestJS REST API under `/api/v1` (default port 3000)                              |
| `apps/scheduler`            | NestJS scheduler, publishes check jobs (port 3001, 1 replica)                    |
| `apps/worker`               | NestJS check worker (port 3002)                                                  |
| `apps/web`                  | React + Vite frontend (dev server port 4200)                                     |
| `libs/shared/entities`      | MikroORM entities: `users`, `monitors`, `incidents`, time-series `check_results` |
| `libs/shared/config`        | Typed config from env vars (zod)                                                 |
| `libs/shared/messaging`     | RabbitMQ topology and message contracts                                          |
| `libs/shared/observability` | Logger, metrics, health (placeholder)                                            |
| `libs/checks`               | HTTP/TCP checks (placeholder)                                                    |
| `docker-compose.yml`        | Local MongoDB 7 + RabbitMQ 3.13                                                  |

## Local development

Requirements: Node.js 22 (`.node-version`), Corepack (ships with Node 22), Docker.

```bash
corepack enable                 # provides the Yarn version pinned in package.json
yarn install
cp .env.example .env            # then change the passwords
docker compose up -d            # MongoDB on :27017, RabbitMQ on :5672 (UI :15672)

yarn nx serve api               # http://localhost:3000/healthz
yarn nx serve scheduler
yarn nx serve worker
yarn nx serve web               # http://localhost:4200
```

## Checks

```bash
yarn nx run-many -t lint test build typecheck
yarn nx affected -t test
```
