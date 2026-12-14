# UpWatch — Uptime Monitoring Platform

Portfolio project: a self-hosted uptime monitor (like UptimeRobot) deployed on a
self-managed **kubeadm** Kubernetes cluster ("on-prem style") on GCP VMs, with a self-hosted
**Harbor** registry, fronted by **Cloudflare** (free plan). Goal: showcase DevOps skills — CI/CD, GitOps, observability, autoscaling.

The app stack mirrors what the author uses at work (NestJS + Nx + MikroORM/MongoDB + RabbitMQ),
but this is an **original, personal project**: never copy code, names, configs or secrets from
any employer codebase.

Communicate with the user in **Vietnamese**. Code, comments, commits and docs in **English**.

## Scope
Build **only the core** described in this file. Anything under "Mở rộng sau" in `ROADMAP.md`
(Vault, Terraform/Ansible, Loki, realtime UI, email, …) is out of scope unless the
user explicitly asks for it. Don't add extra features or tools on your own.

## Features (MVP)
- User signup/login (JWT, Passport).
- CRUD monitors: HTTP(S) (expected status code, optional keyword), TCP port. Interval 30s–10m.
- Check results stored with latency + status; uptime % for 24h / 7d / 30d.
- Incident = UP→DOWN confirmed after 2 consecutive failures; resolved on DOWN→UP.
- Notifications on incident open/resolve: **Telegram bot** only.
- Public status page per user: `/status/<slug>`.
- Dashboard refreshes by polling the API every 10 s (TanStack Query, paused when tab hidden).

## App architecture
```
web (React) ──REST──> api (NestJS) ──> MongoDB
                                         ▲
scheduler (NestJS) ──> RabbitMQ check.jobs ──> worker (NestJS, N replicas) ──┘
                                                 └──> Telegram
```
- **api**: REST JSON under `/api/v1`, `/healthz`, `/readyz`, `/metrics`.
- **scheduler**: `@nestjs/schedule` tick every second, finds due monitors, publishes jobs to
  exchange `upwatch` / queue `check.jobs`. Runs as exactly **1 replica**.
- **worker**: consumes `check.jobs` (prefetch-limited, manual ack, dead-letter queue
  `upwatch.dlx`), runs checks with timeouts, writes results, detects state changes, sends
  Telegram messages. Stateless; scaled by **KEDA** on queue length.
- Messaging via `@golevelup/nestjs-rabbitmq`.
- Every service: Prometheus metrics (prom-client: `upwatch_checks_total`,
  `upwatch_check_duration_seconds`, …), JSON logs (winston), graceful shutdown on SIGTERM
  (`app.enableShutdownHooks()`: stop consuming, finish in-flight checks, close connections).

## Data (MongoDB via MikroORM)
- Collections: `users`, `monitors`, `incidents`, `check_results`.
- `check_results` is a MongoDB **time-series collection** (timeField `ts`, metaField
  `monitorId`), TTL 90 days. Uptime % via aggregation pipelines.

## Infrastructure (GCP, asia-southeast1, Ubuntu 24.04)
| VM | Type | Role |
|---|---|---|
| `cp-1` | e2-medium (2 vCPU / 4 GB) | kubeadm control plane |
| `worker-1` | e2-medium (2 vCPU / 4 GB) | worker, static public IP, runs ingress-nginx |
| `worker-2` | e2-medium (2 vCPU / 4 GB) | worker |
| `platform-1` | e2-standard-2 (2 vCPU / 8 GB) | **Harbor** + **GitLab Runner** |

- Total **8 vCPU** = GCP free-trial limit. Do not add VMs or bigger machine types.
- Harbor is **outside the cluster** on purpose: the cluster can still pull images while it is
  broken or being rebuilt.
- Created by hand / `gcloud`; set up with idempotent, commented **bash scripts**
  (`set -euo pipefail`, safe to re-run) in `infra/scripts/`. **No Terraform/Ansible** for now.
- Firewall: internal rules for kubeadm + Calico VXLAN; 80/443 on worker-1 **only from Cloudflare
  IP ranges**; 443 on platform-1 open (Harbor); SSH 22 only from the owner's IP.

## Kubernetes cluster
- kubeadm, containerd, **Calico in VXLAN mode** (IPIP is blocked by GCP VPC).
- **No cloud LoadBalancer, no MetalLB** (no L2/ARP in GCP VPC): ingress-nginx runs with
  `hostNetwork` on worker-1.
- cert-manager + Let's Encrypt via **DNS-01 (Cloudflare)**, wildcard `*.<domain>`. The Cloudflare
  API token is stored as a SealedSecret.
- ingress-nginx trusts Cloudflare: `use-forwarded-headers`, `real-ip-header: CF-Connecting-IP`,
  `proxy-real-ip-cidr` = Cloudflare ranges, so logs and rate limits see the real client IP.
- MongoDB + RabbitMQ: single replica each (Bitnami charts or RabbitMQ Cluster Operator), small
  memory limits (MongoDB `wiredTigerCacheSizeGB: 0.25`).
- **Secrets: Sealed Secrets.** Secrets are encrypted with `kubeseal` and committed as
  `SealedSecret` to Git; only the in-cluster controller can decrypt. Never commit a plain
  `Secret`. The controller's private key must be backed up by the owner (password manager).
  Apps read secrets only as env vars from K8s Secrets (so a later move to Vault + External
  Secrets needs no app change).
- **Argo CD** (app-of-apps) deploys everything from Git: the UpWatch chart and platform
  components (ingress-nginx, cert-manager, sealed-secrets, MongoDB, RabbitMQ, monitoring, KEDA).
  Auto-sync with self-heal and prune.
- Observability: kube-prometheus-stack (trimmed for 4 GB nodes), ServiceMonitors for the apps
  and RabbitMQ, node_exporter on platform-1, Grafana dashboards, alerts to Telegram.
- Autoscaling: HPA on api (CPU), **KEDA** on worker (RabbitMQ queue length).

## Edge: Cloudflare (free plan)
The domain's nameservers point to Cloudflare. Configured **by hand in the dashboard**; every
setting is recorded as a checklist in `docs/cloudflare.md` (no Terraform).

| Hostname | Proxy | Target | Protection |
|---|---|---|---|
| `upwatch.<domain>` (web + api + status pages) | 🟠 proxied | worker-1 | WAF managed rules, rate limit on `/api/v1/auth/*`, cache static assets |
| `grafana.<domain>`, `argocd.<domain>` | 🟠 proxied | worker-1 | **Cloudflare Access** (Zero Trust, email OTP, owner only) |
| `harbor.<domain>` | ⚪ DNS only | platform-1 | Harbor auth |

- **Harbor is DNS-only** because the free plan caps request bodies at 100 MB, which breaks
  `docker push` of large layers through the proxy.
- SSL/TLS mode **Full (strict)** (origin has a valid Let's Encrypt cert), Always Use HTTPS,
  HSTS, min TLS 1.2, Bot Fight Mode.
- **Origin lockdown**: worker-1 only accepts 80/443 from https://www.cloudflare.com/ips/, so
  nobody can bypass the WAF by hitting the IP directly.
- API token scope: `Zone:DNS:Edit` on this zone only; owner creates and keeps it.

## Harbor (on platform-1)
- Official offline installer, HTTPS at `harbor.<domain>` (Let's Encrypt via certbot DNS-01
  with the Cloudflare plugin).
- Private project `upwatch`; Trivy scan on push; block pulls of images with Critical CVEs.
- Robot accounts: `ci` (push, used by GitLab CI) and `k8s` (pull, used as imagePullSecret).
- Retention: keep last 10 tags per repo. Disable components not needed.
- RAM budget: Harbor ~3.5 GB + Runner/build ~2 GB → add a 4 GB swap file on platform-1.

## CI/CD: GitLab
- Repo on **gitlab.com** (free). Runner: self-hosted on `platform-1` (docker executor,
  `concurrent = 1`, tag `upwatch`). Images built with Docker-in-Docker.
- `.gitlab-ci.yml` stages: `lint` → `test` → `build` → `scan` → `push` → `deploy`.
  - `rules:` MR pipelines run lint/test/build/scan; `main` also pushes and deploys.
  - `needs:` for a DAG, `cache:` keyed on `yarn.lock`, Nx affected.
  - GitLab templates `Jobs/SAST` + `Jobs/Secret-Detection`; Trivy image scan (fail on Critical).
  - `deploy` job only **bumps the image tag** in `deploy/helm/upwatch/values-prod.yaml` and
    pushes the commit with a project access token. **Argo CD** does the deployment; CI never
    gets cluster credentials.
- CI/CD variables (masked + protected): `HARBOR_ROBOT_USER`, `HARBOR_ROBOT_TOKEN`,
  `GITLAB_PUSH_TOKEN`. Never echo them.
- Image: `harbor.<domain>/upwatch/<app>:<commit-sha>`.

## Tech stack
- Node.js 22 LTS, TypeScript (strict), NestJS 10, Nx monorepo, Yarn (berry).
- MikroORM + MongoDB 7, RabbitMQ 3.13, `@nestjs/schedule`, Passport + JWT, zod validation,
  winston, prom-client, undici for HTTP checks.
- Tests: Jest + testcontainers (MongoDB, RabbitMQ).
- Web: React 18 + Vite + TypeScript + Ant Design + TanStack Query, served by nginx (unprivileged).
- Local dev: docker compose.

## Repository layout
```
apps/api/                  NestJS REST API
apps/scheduler/            NestJS scheduler
apps/worker/               NestJS check worker + Telegram notifier
apps/web/                  React frontend
libs/shared/entities/      MikroORM entities
libs/shared/config/        typed config from env
libs/shared/messaging/     RabbitMQ exchanges/queues/message contracts
libs/shared/observability/ logger, metrics, health
libs/checks/               HTTP/TCP check implementations
deploy/helm/upwatch/       Helm chart (all app services)
deploy/argocd/             Argo CD app-of-apps
deploy/platform/           values for ingress-nginx, cert-manager, sealed-secrets, MongoDB,
                           RabbitMQ, kube-prometheus-stack, KEDA
deploy/secrets/            SealedSecret manifests (encrypted, safe to commit)
infra/scripts/             create-vms.sh, firewall.sh (gcloud), k8s-node-prep.sh,
                           kubeadm-init.sh, kubeadm-join.sh, install-harbor.sh,
                           install-gitlab-runner.sh
.gitlab-ci.yml, ci/        pipeline + job templates
docs/                      architecture diagram, runbooks, ADRs
docker-compose.yml
```

## Constraints
- Cluster nodes have 4 GB RAM: keep requests small (api/worker ~50m CPU / 128Mi); everything
  including monitoring must fit on 2 workers.
- 12-factor config via env vars. Local dev uses `.env` (gitignored, `.env.example` committed).
- Containers: multi-stage builds (`nx build <app>` + generated package.json), `node:22-alpine`
  or distroless, non-root, read-only root FS.

## Conventions
- Conventional Commits; small, focused commits.
- One NestJS module per feature (auth, monitors, checks, incidents, notifications, status-page).
- Business logic has unit tests; `yarn nx run-many -t lint test build` must pass.
- Validate all API input; never use `any`.
- Update `README.md` / `docs/` when behavior or setup changes.
- Work phase by phase per `ROADMAP.md`; don't start the next phase until the current one runs.

## Commands
- `yarn install`
- `docker compose up --build` — full stack locally (MongoDB, RabbitMQ, all apps)
- `yarn nx serve api` / `yarn nx serve worker`
- `yarn nx run-many -t lint test build`
- `yarn nx affected -t test`
