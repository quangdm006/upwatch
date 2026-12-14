# UpWatch

Self-hosted uptime monitoring platform: HTTP(S) and TCP checks, uptime %, incidents,
Telegram alerts and public status pages. Built as a DevOps portfolio project; see
[ROADMAP.md](ROADMAP.md) for the plan and [CLAUDE.md](CLAUDE.md) for the architecture.

> Status: phase 1 done — the whole app runs locally with `docker compose up --build`.

## Architecture

```
web (React) ──REST──> api (NestJS) ──> MongoDB
                                         ▲
scheduler (NestJS) ──> RabbitMQ check.jobs ──> worker (NestJS, N replicas) ──┘
                                                 └──> Telegram
```

- **scheduler** (exactly 1 replica) ticks every second, publishes a job for each due
  monitor to exchange `upwatch` / queue `check.jobs`, and moves the monitor's next check
  one interval ahead.
- **worker** (stateless, scale freely) consumes jobs with manual ack and a prefetch limit,
  runs the check, stores the result in the time-series collection `check_results`, opens
  an incident after 2 consecutive failures, resolves it on recovery, and sends Telegram
  messages. Malformed or failing jobs go to the dead-letter queue `check.jobs.dlq`.
- **api** serves `/api/v1` (auth, monitors, uptime, latency, incidents, public status
  pages). Every service exposes `/healthz`, `/readyz` and Prometheus `/metrics`, logs
  JSON, and shuts down gracefully on SIGTERM.

## Repository layout

| Path                        | What                                                             |
| --------------------------- | ---------------------------------------------------------------- |
| `apps/api`                  | NestJS REST API under `/api/v1`                                  |
| `apps/scheduler`            | NestJS scheduler (publishes check jobs)                          |
| `apps/worker`               | NestJS check worker + Telegram notifier                          |
| `apps/web`                  | React + Vite + Ant Design + TanStack Query                       |
| `libs/shared/entities`      | MikroORM entities, time-series setup, `DatabaseModule`           |
| `libs/shared/config`        | Typed config from env vars (zod)                                 |
| `libs/shared/messaging`     | RabbitMQ topology, message contracts, shared RabbitMQ config     |
| `libs/shared/observability` | winston JSON logger, prom-client metrics, health/readiness       |
| `libs/checks`               | HTTP(S) and TCP checks                                           |
| `docker/`                   | Dockerfiles (multi-stage, non-root) and nginx config for the web |
| `docker-compose.yml`        | Full local stack: MongoDB, RabbitMQ, api, scheduler, worker, web |

## API overview

| Method & path                                             | Auth | Purpose                                    |
| --------------------------------------------------------- | ---- | ------------------------------------------ |
| `POST /api/v1/auth/signup`, `/login`                      | —    | Returns `{ accessToken, user }`            |
| `GET/PATCH /api/v1/me`                                    | JWT  | Profile, Telegram chat id                  |
| `GET/POST /api/v1/monitors`                               | JWT  | List (with uptime 24h/7d/30d) / create     |
| `GET/PATCH/DELETE /api/v1/monitors/:id`                   | JWT  | Read / update / delete                     |
| `GET /api/v1/monitors/:id/latency?range=1h\|24h\|7d\|30d` | JWT  | Latency chart points                       |
| `GET /api/v1/monitors/:id/incidents`                      | JWT  | Last 50 incidents                          |
| `GET /api/v1/status/:slug`                                | —    | Public status page (names and states only) |

## Development

Requirements: Node.js 22 (`.node-version`), Corepack, Docker.

```bash
corepack enable && yarn install
cp .env.example .env                    # then edit it
docker compose up -d mongodb rabbitmq   # only the backing services
yarn nx serve api                       # http://localhost:3000/healthz
yarn nx serve scheduler
yarn nx serve worker
yarn nx serve web                       # http://localhost:4200 (proxies /api to :3000)
```

Checks (integration tests start MongoDB/RabbitMQ with testcontainers, so Docker must be
running; or point them at existing servers with `MONGO_TEST_URL` / `RABBITMQ_TEST_URL`):

```bash
yarn nx run-many -t lint typecheck test build
```

---

## Chạy thử ở local

Hướng dẫn này dành cho người **không cần biết code**: chỉ cần gõ vài lệnh rồi dùng thử
trên trình duyệt.

### 1. Cài đặt (làm một lần)

1. Cài **Docker Desktop**: <https://www.docker.com/products/docker-desktop/>.
   Trên Windows, trình cài đặt sẽ yêu cầu bật WSL 2 và khởi động lại máy, cứ làm theo.
   Sau khi cài, mở Docker Desktop và đợi đến khi nó báo "Engine running".
2. Cài **Git**: <https://git-scm.com/downloads>.

### 2. Lấy mã nguồn và tạo file cấu hình

Mở **PowerShell** (Windows) hoặc **Terminal** (macOS/Linux) rồi gõ:

```bash
git clone https://github.com/quangdm006/upwatch.git
cd upwatch
```

Tạo file cấu hình `.env` từ file mẫu:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env
# macOS / Linux
cp .env.example .env
```

Mở file `.env` bằng Notepad (hoặc trình soạn thảo bất kỳ) và sửa các dòng sau:

| Dòng                 | Đổi thành                                                              |
| -------------------- | ---------------------------------------------------------------------- |
| `MONGO_PASSWORD`     | một mật khẩu tự đặt, **chỉ dùng chữ và số**                            |
| `RABBITMQ_PASSWORD`  | một mật khẩu tự đặt khác, chỉ dùng chữ và số                           |
| `JWT_SECRET`         | một chuỗi ngẫu nhiên dài ít nhất 32 ký tự (gõ bừa chữ và số cũng được) |
| `TELEGRAM_BOT_TOKEN` | để trống lúc đầu; xem mục 4.7 nếu muốn nhận thông báo Telegram         |

> File `.env` chứa mật khẩu nên **không bao giờ được đưa lên Git** (đã được chặn sẵn).

### 3. Khởi động

```bash
docker compose up --build
```

- Lần đầu mất khoảng 5–10 phút để tải và build. Những lần sau nhanh hơn nhiều.
- Cửa sổ này sẽ hiện log liên tục, cứ để nó chạy. Mở một cửa sổ PowerShell/Terminal
  khác và gõ `docker compose ps`. Khi các dòng `api`, `scheduler`, `worker` đều có chữ
  **(healthy)** là đã sẵn sàng.
- Mở trình duyệt vào **<http://localhost:8080>**.

### 4. Kiểm tra từng tính năng

**4.1. Đăng ký và đăng nhập**

1. Ở trang đầu, chọn tab **Sign up**, nhập email (không cần là email thật) và mật khẩu
   (ít nhất 8 ký tự), bấm **Create account**. Bạn được chuyển vào trang **Monitors**.
2. Bấm **Log out** (góc trên bên phải), rồi đăng nhập lại ở tab **Log in**.
   Thử nhập sai mật khẩu: trang báo _"Wrong email or password"_.

**4.2. Thêm monitor cho một website (HTTP)**

1. Bấm **Add monitor**. Giữ Type là _HTTP(S)_.
2. Name: `Example`, URL: `https://example.com`, Keyword: `Example Domain`,
   Check interval: _Every 30 seconds_. Bấm **Create**.
3. Trong vòng khoảng 30 giây, cột **Status** chuyển từ `PENDING` sang `UP` (xanh), cột
   **Response** hiện thời gian phản hồi (ms). **Không cần tải lại trang**: bảng tự cập
   nhật mỗi 10 giây.

**4.3. Thêm monitor cho một cổng TCP**

1. **Add monitor**, Type: _TCP port_, Name: `RabbitMQ`, Host: `rabbitmq`, Port: `5672`.
2. Sau khoảng 1 phút monitor này cũng chuyển sang `UP` (đây là RabbitMQ đang chạy bên
   trong docker compose).

**4.4. Giả lập sự cố (incident)**

1. Bấm vào tên monitor `Example` → **Edit** → đổi **Expected status code** thành `201`
   → **Save**. Website vẫn trả về 200 nên mỗi lần kiểm tra sẽ bị coi là lỗi.
2. Sau 2 lần kiểm tra lỗi liên tiếp (khoảng 1 phút), trạng thái chuyển sang `DOWN` (đỏ)
   và mục **Incidents** xuất hiện một dòng _Ongoing_ với lý do
   _"expected status 201, got 200"_. Chỉ 1 lần lỗi thì chưa tính là sự cố.
3. **Edit** lại, đổi về `200` → **Save**. Ở lần kiểm tra tiếp theo, trạng thái về `UP`
   và incident chuyển thành _Resolved_ kèm thời lượng.

**4.5. Uptime và biểu đồ**

- Trang danh sách và trang chi tiết hiển thị **uptime % trong 24 giờ / 7 ngày / 30 ngày**.
  Sau bước 4.4, uptime của `Example` sẽ thấp hơn 100%.
- Ở trang chi tiết, mục **Response time** là biểu đồ thời gian phản hồi. Bấm _1 hour /
  24 hours / 7 days / 30 days_ để đổi khoảng thời gian. Chỗ đứt quãng trên biểu đồ là lúc
  mọi lần kiểm tra đều lỗi.

**4.6. Trang status công khai**

1. Vào **Settings**, mục **Public status page** có một đường link dạng
   `http://localhost:8080/status/ten-cua-ban-xxxxxx`.
2. Mở link đó trong **cửa sổ ẩn danh** (chưa đăng nhập): bạn thấy tên và trạng thái các
   monitor đang hoạt động, nhưng **không** thấy URL hay địa chỉ của chúng.
3. Monitor bị tạm dừng (nút **Pause** ở trang chi tiết) sẽ không hiện trên trang này.

**4.7. Thông báo Telegram (tuỳ chọn)**

1. Trong Telegram, nhắn cho **@BotFather**, gõ `/newbot` và làm theo hướng dẫn. Cuối cùng
   BotFather gửi cho bạn một **token** dạng `123456789:AA...`.
2. Dán token đó vào dòng `TELEGRAM_BOT_TOKEN=` trong file `.env`, lưu lại, rồi chạy
   `docker compose up -d` để khởi động lại với cấu hình mới.
3. Trong Telegram, mở bot bạn vừa tạo và bấm **Start** (bắt buộc, nếu không bot không
   được phép nhắn cho bạn).
4. Nhắn bất kỳ tin gì cho **@userinfobot**; nó trả lời một dãy số, đó là **chat id**.
5. Trên web, vào **Settings** → **Telegram notifications**, dán chat id → **Save**.
6. Làm lại bước 4.4: khi monitor chuyển `DOWN` bạn nhận tin 🔴, khi về `UP` bạn nhận
   tin 🟢 kèm thời gian gián đoạn.

**4.8. Tạm dừng và xoá**

- Trang chi tiết → **Pause**: monitor hiện `PAUSED` và không bị kiểm tra nữa;
  **Resume** để chạy lại.
- **Delete** → xác nhận: monitor bị xoá cùng toàn bộ lịch sử kiểm tra và incident.

**4.9. Xem hàng đợi RabbitMQ (dành cho người tò mò)**

- Mở <http://localhost:15672>, đăng nhập bằng `RABBITMQ_USER` / `RABBITMQ_PASSWORD`
  trong file `.env`. Tab **Queues** có `check.jobs` (việc kiểm tra đang chờ) và
  `check.jobs.dlq` (việc lỗi bị gạt sang một bên).

### 5. Dừng và dọn dẹp

```bash
docker compose down        # dừng, GIỮ lại dữ liệu
docker compose down -v     # dừng và XOÁ toàn bộ dữ liệu (tài khoản, monitor, lịch sử)
```

### 6. Gặp lỗi?

| Hiện tượng                                                                       | Cách xử lý                                                                                                                                 |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `set JWT_SECRET in .env` (hoặc MONGO_USER, ...)                                  | Chưa tạo file `.env` hoặc thiếu dòng đó: làm lại mục 2.                                                                                    |
| `port is already allocated` với 8080                                             | Cổng 8080 đang bị chương trình khác dùng: đặt `WEB_PORT=8081` trong `.env` rồi mở <http://localhost:8081>.                                 |
| Trang web báo _Cannot reach the server_                                          | `api` chưa sẵn sàng: đợi thêm, kiểm tra `docker compose ps`.                                                                               |
| Monitor mãi `PENDING`                                                            | Xem log của worker: `docker compose logs -f worker`.                                                                                       |
| Đổi mật khẩu trong `.env` sau lần chạy đầu thì MongoDB/RabbitMQ báo sai mật khẩu | Mật khẩu chỉ được áp dụng lúc tạo dữ liệu lần đầu: chạy `docker compose down -v` (xoá dữ liệu) rồi `docker compose up --build`.            |
| Không nhận được tin Telegram                                                     | Đã bấm **Start** với bot chưa? Chat id đúng chưa? Xem `docker compose logs worker` (có dòng _Telegram notification ... failed_ kèm lý do). |
