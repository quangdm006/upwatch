# Lộ trình làm UpWatch với Claude Code

Mỗi giai đoạn: **(1)** dán prompt mẫu vào Claude Code → **(2)** đọc kế hoạch nó đưa ra (bật Plan mode)
→ **(3)** cho làm → **(4)** tự chạy thử → **(5)** commit. Xong giai đoạn này mới sang giai đoạn sau.

> Mẹo: gõ prompt bằng tiếng Việt cũng được. Claude Code tự đọc `CLAUDE.md` mỗi lần khởi động
> nên không cần giải thích lại dự án.

---

## Giai đoạn 1 — App chạy được ở máy local (1–2 tuần)
**Kết quả:** `docker compose up` là có web + api + scheduler + worker + MongoDB + RabbitMQ chạy đầy đủ.

Prompt mẫu (chia nhỏ, làm lần lượt):
1. `Khởi tạo cấu trúc repo theo CLAUDE.md: Nx workspace dùng Yarn, 3 app NestJS (api, scheduler, worker) + app React, các lib shared, docker-compose với MongoDB và RabbitMQ, MikroORM entities cho users, monitors, incidents và time-series collection check_results.`
2. `Làm service api: đăng ký/đăng nhập JWT, CRUD monitors, tính uptime %, kèm test.`
3. `Làm scheduler và worker giao tiếp qua RabbitMQ (có dead-letter queue): check HTTP và TCP, lưu kết quả, phát hiện incident (2 lần fail liên tiếp).`
4. `Thêm notifier gửi Telegram khi incident mở/đóng.`
5. `Làm frontend React: login, danh sách monitor, biểu đồ latency, trang status công khai; polling 10 giây bằng TanStack Query.`

## Giai đoạn 2 — Container hoá + GitLab CI (2–3 ngày)
**Kết quả:** push lên GitLab → pipeline chạy lint, test, build image và quét lỗ hổng. Giai đoạn này dùng **shared runner của gitlab.com** (miễn phí 400 phút/tháng).
- Tạo repo trên gitlab.com, bật **protected branch** cho `main`, bắt buộc pipeline pass mới được merge.
- `Viết Dockerfile multi-stage chạy non-root cho api/scheduler/worker/web, và .gitlab-ci.yml theo CLAUDE.md: stage lint, test, build, scan; rules cho merge request và main; cache theo yarn.lock; nx affected; include template SAST và Secret Detection; Trivy scan image (fail khi có lỗ hổng Critical).`

## Giai đoạn 3 — Dựng hạ tầng: domain + 4 VM + cluster (4–6 ngày)
**Kết quả:** `kubectl get nodes` ra 3 node Ready.
- **Domain + Cloudflare:** mua 1 tên miền thật (khoảng 30–100k/năm; DuckDNS **không dùng được** vì không chuyển nameserver được), thêm vào Cloudflare gói Free, đổi nameserver ở nơi mua sang Cloudflare.
- Tạo Cloudflare API token **chỉ có quyền DNS Edit trên zone này**. Token bạn tự tạo, tự giữ, không dán vào chat.
- **Tạo 4 VM** (tự làm trên Console để quen giao diện, hoặc nhờ Claude viết `infra/scripts/create-vms.sh` bằng gcloud): Ubuntu 24.04, asia-southeast1, cp-1 / worker-1 / worker-2 (e2-medium) và platform-1 (e2-standard-2). Static IP cho worker-1 và platform-1.
- `Viết infra/scripts/firewall.sh bằng gcloud: rule nội bộ cho kubeadm + Calico VXLAN; 80/443 của worker-1 chỉ nhận từ dải IP Cloudflare (https://www.cloudflare.com/ips/); 443 của platform-1 mở cho Harbor; SSH 22 chỉ cho IP của tôi.`
- **Cấu hình Cloudflare bằng tay** (để học từng mục): bản ghi DNS theo bảng trong CLAUDE.md (`harbor` để DNS only), SSL Full (strict), Always HTTPS, HSTS, TLS 1.2+, WAF managed rules, rate limit `/api/v1/auth/*`, Bot Fight Mode. Nhờ Claude viết checklist `docs/cloudflare.md` ghi lại từng bước và giải thích từng tuỳ chọn.
- `Viết các script bash có comment, chạy lại không lỗi: k8s-node-prep.sh (tắt swap, sysctl, containerd, kubeadm/kubelet/kubectl), kubeadm-init.sh cho cp-1 kèm cài Calico VXLAN, kubeadm-join.sh cho worker.`
- Phần kubeadm **bạn tự chạy lệnh** và tự xử lý lỗi. Đây là phần kể chuyện khi phỏng vấn.

## Giai đoạn 4 — Harbor + GitLab Runner trên platform-1 (2–3 ngày)
**Kết quả:** mở được `https://harbor.<domain>`; pipeline chạy trên runner tự host và push image lên Harbor.
- `Viết infra/scripts/install-harbor.sh: tạo swap 4GB, cài Harbor bằng offline installer, HTTPS Let's Encrypt (certbot DNS-01 qua Cloudflare), tắt component không cần, bật Trivy. Viết hướng dẫn tạo project upwatch (private), robot account ci (push) và k8s (pull), retention giữ 10 tag, chặn pull image có lỗ hổng Critical.`
- `Viết infra/scripts/install-gitlab-runner.sh: GitLab Runner docker executor, concurrent = 1, đăng ký vào project với tag upwatch.` (Token đăng ký bạn tự dán khi chạy script, không lưu trong repo.)
- `Chuyển pipeline sang runner tự host, thêm stage push lên Harbor bằng biến HARBOR_ROBOT_USER / HARBOR_ROBOT_TOKEN (masked + protected).`

## Giai đoạn 5 — Nền tảng trong cluster (2–3 ngày)
**Kết quả:** cluster có Ingress, HTTPS, Sealed Secrets, MongoDB, RabbitMQ.
- `Cài ingress-nginx dạng hostNetwork trên worker-1, cấu hình lấy IP thật từ header CF-Connecting-IP (chỉ tin dải IP Cloudflare).`
- `Cài cert-manager, ClusterIssuer Let's Encrypt DNS-01 qua Cloudflare, cấp chứng chỉ wildcard *.<domain>; API token Cloudflare lưu bằng SealedSecret.`
- **Cloudflare Access (Zero Trust) làm bằng tay**: chỉ email của bạn vào được grafana và argocd (OTP). Ghi vào `docs/cloudflare.md`.
- `Cài Sealed Secrets controller. Viết hướng dẫn dùng kubeseal để tạo SealedSecret (Mongo, RabbitMQ, JWT, Telegram token, Cloudflare token, imagePullSecret cho Harbor) trong deploy/secrets/.`
- **Backup private key của Sealed Secrets** vào password manager. Mất key này là mất toàn bộ secret khi dựng lại cluster.
- `Cài MongoDB và RabbitMQ bản 1 replica, cấu hình nhẹ cho node 4GB, mật khẩu lấy từ SealedSecret.`

## Giai đoạn 6 — Deploy app bằng Helm (2–3 ngày)
**Kết quả:** mở được `https://upwatch.<domain>`, app chạy trên cluster.
- `Viết Helm chart deploy/helm/upwatch cho các service: image từ Harbor (imagePullSecret), probes, resources nhỏ, securityContext non-root, secret lấy từ K8s Secret do Sealed Secrets tạo, HPA cho api, Ingress có TLS.`

## Giai đoạn 7 — GitOps với Argo CD (1–2 ngày)
**Kết quả:** merge vào main → GitLab CI build, push Harbor → job deploy cập nhật tag → Argo CD tự deploy.
- Làm quen trước bằng app mẫu `guestbook` trong phần Getting Started của Argo CD (khoảng 1 giờ).
- `Cài Argo CD, thiết lập app-of-apps (deploy/argocd) quản lý chart upwatch và các thành phần ở deploy/platform; auto-sync, self-heal, prune. Argo CD đọc repo GitLab bằng deploy token chỉ đọc.`
- `Thêm job deploy trong .gitlab-ci.yml: sửa image tag trong values-prod.yaml rồi commit bằng project access token, có environment production.`
- Thử `kubectl scale` tay rồi xem Argo CD tự kéo về như cũ.

## Giai đoạn 8 — Observability (2–3 ngày)
**Kết quả:** dashboard Grafana và cảnh báo gửi về Telegram.
- `Cài kube-prometheus-stack bản gọn cho node 4GB qua Argo CD, ServiceMonitor cho app và RabbitMQ, node_exporter trên platform-1; dashboard Grafana (checks/s, latency p95, độ dài queue, RAM platform-1); PrometheusRule cảnh báo (pod crash, Harbor down, cert sắp hết hạn, ổ đĩa đầy) gửi Telegram.`

## Giai đoạn 9 — Autoscaling + load test (1–2 ngày)
**Kết quả:** chứng minh worker tự scale khi tải tăng, có ảnh chụp minh hoạ.
- `Cài KEDA, scale worker theo số message tồn trong queue check.jobs. Viết script k6 tạo 1000 monitor để test tải.`

## Giai đoạn 10 — Hoàn thiện cho CV (2–3 ngày)
- README: sơ đồ kiến trúc, ảnh chụp, hướng dẫn chạy, link demo.
- `docs/`: ADR (vì sao RabbitMQ, vì sao Harbor nằm ngoài cluster, vì sao Sealed Secrets, vì sao Harbor để DNS only trên Cloudflare, vì sao không dùng MetalLB), runbook (node NotReady, Harbor đầy ổ, khôi phục Sealed Secrets key).
- Backup MongoDB bằng CronJob `mongodump`.
- Thêm chính UpWatch và Harbor làm monitor để tự giám sát.

---

## Mở rộng sau (chỉ làm khi cần)
Không nằm trong core. Xong giai đoạn 10 mà muốn làm thêm thì chọn từ đây:
- **Vault + External Secrets** thay Sealed Secrets (app không phải sửa code)
- Cloudflare Tunnel thay cho IP public
- **Terraform + Ansible** thay script bash
- Bastion, MinIO cho backup
- Loki gom log; ký image bằng cosign + Kyverno
- Gửi thông báo qua email, dashboard realtime
- DR drill (dựng lại cluster từ đầu), thử restore backup

---

## Gợi ý dòng ghi trong CV
> **UpWatch – Uptime Monitoring Platform** · NestJS, Nx, MongoDB, RabbitMQ, React, Kubernetes (kubeadm), GitLab CI, Cloudflare, Harbor, Argo CD, Sealed Secrets, Prometheus, Grafana, KEDA
> - Built a distributed uptime monitor (scheduler + horizontally-scaled NestJS workers over RabbitMQ with dead-lettering).
> - Provisioned a 3-node self-managed Kubernetes cluster on GCP with kubeadm (Calico VXLAN), automated with idempotent bash scripts.
> - Fronted the platform with Cloudflare (DNS, WAF, rate limiting, Zero Trust Access for admin UIs, origin locked to Cloudflare IPs, wildcard TLS via DNS-01).
> - Ran a self-hosted Harbor registry (Trivy scanning, robot accounts, retention) and a self-hosted GitLab Runner.
> - Built GitLab CI pipelines (MR/main rules, DAG, caching, SAST + secret detection, Trivy) and GitOps delivery with Argo CD — CI never touches the cluster; secrets stored encrypted in Git with Sealed Secrets.
> - Added observability (Prometheus/Grafana, Telegram alerting) and event-driven autoscaling with KEDA, load-tested with k6.

## Chi phí và tiết kiệm credit
- 3 × e2-medium + 1 × e2-standard-2 ≈ **125 USD/tháng** nếu chạy 24/7 → 300 USD dùng được khoảng **2,5 tháng**.
- Tắt (Stop) VM khi không dùng: chỉ còn tính tiền ổ đĩa. Bật 8 tiếng/ngày thì credit đủ dùng hết 90 ngày.
- Giai đoạn 1–2 làm hoàn toàn ở máy local, **chưa cần bật VM**.
- Đặt Budget alert ở mức 50% / 90% credit.
- Cloudflare gói Free không mất phí; chi phí ngoài GCP chỉ có tên miền.
