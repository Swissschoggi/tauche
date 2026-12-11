# Deploying Tauche

Tauche is designed to be deployed as **one Docker Compose stack**:

- `app` — one Spring Boot JAR that serves `/api`, `/uploads`, and the built
  React SPA
- `postgres` — PostgreSQL 15
- two named volumes — database data and uploaded images

There is no separate frontend host and no external service required.

> Companion files: `docker-compose.yml`, `.env.example`, `Dockerfile`.
> Maintainer-only notes (image publishing, Coolify) live in
> [MAINTAINER.md](./MAINTAINER.md).

---

## 1. Architecture at a glance

```
Browser ──HTTPS──▶ reverse proxy ──HTTP──▶ app (Spring Boot :8080)
                                              │
                                   ┌──────────┴──────────┐
                                   ▼                     ▼
                            Postgres 15           /app/uploads volume
```

Key implications:

- **Single origin.** The frontend calls the same origin (`/api`), so no CORS
  configuration is needed for a normal deployment.
- **One app instance.** The JWT logout blacklist and rate limiter are in-memory.
  Run one `app` container unless you add shared storage.
- **Images live on disk**, not in the database. Back up the uploads volume
  together with PostgreSQL.
- **No health actuator.** `GET /api/config` is a lightweight liveness check.

---

## 2. Requirements

| Component | Version |
|---|---|
| Docker | 20.10+ |
| Docker Compose | v2 (`docker compose`) |
| RAM | ~1 GB for the stack; more while building |
| Disk | a few hundred MB + your dive photos |

You do **not** need Java, Maven, Node or PostgreSQL installed on the host.

---

## 3. Quick start (Docker Compose)

```bash
git clone https://github.com/Swissschoggi/Tauche.git
cd Tauche

cp .env.example .env
# edit .env:
#   POSTGRES_PASSWORD = a strong password
#   JWT_SECRET        = output of: openssl rand -hex 64

docker compose up -d --build
```

Verify:

```bash
docker compose ps
curl -sS http://localhost:8989/api/config
# -> {"BACKEND_PORT":"8080"}
```

Open `http://localhost:8989`, register an account, and start logging dives.

### 3.1 Use the prebuilt image instead of building

```bash
docker compose pull
docker compose up -d
```

This pulls `swissschoggi/tauche:latest`. It is faster but may lag behind
`main`; build from source for the latest code.

### 3.2 Ports and volumes

- Host port: `APP_PORT` in `.env` (default `8989`). The container listens on
  `8080`.
- PostgreSQL is **not** published to the host. Use `docker compose exec
  postgres ...` for admin work. If you need a host connection, add a port
  mapping in a `docker-compose.override.yml` (and mind the security risk).
- Named volumes: `tauche_postgres_data`, `tauche_uploads_data`. They survive
  `docker compose down`; only `down -v` deletes them.

### 3.3 First login and admin

- Register a normal account at `/register` (password: 8+ chars, upper + lower +
  digit).
- To bootstrap an admin on first start, set `ADMIN_EMAIL` + `ADMIN_PASSWORD` in
  `.env` **before** the first `up`.

---

## 4. Configuration

Compose reads `.env` automatically. The full template is `.env.example`.

### 4.1 Required

| Variable | Notes |
|---|---|
| `POSTGRES_PASSWORD` | Strong database password. |
| `JWT_SECRET` | **Hex** string, ≥ 64 hex chars. `openssl rand -hex 64`. The app will not start without it. |

### 4.2 Common

| Variable | Default | Notes |
|---|---|---|
| `APP_PORT` | `8989` | Host port for the app. |
| `POSTGRES_USER` | `dive_master` | |
| `POSTGRES_DB` | `divelog_db` | |
| `ALLOWED_ORIGINS` | `http://localhost:8989` | Only needed for split-host browsers; same-origin is auto-allowed. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | empty | Optional admin bootstrap on first start. |
| `PROMOTE_ADMIN_EMAIL` | empty | Promote an existing account to admin on start. |
| `GIT_COMMIT` / `APP_VERSION` | `unknown` / empty | Optional version metadata shown in Settings. |
| `BUILD_TIME` | `unknown` | Optional backend build timestamp. |

### 4.3 Version metadata

The app shows its version/commit in **Settings → About & Updates**. For a
source build you can pass the commit explicitly:

```bash
GIT_COMMIT="$(git rev-parse --short HEAD)" docker compose up -d --build
```

Without it the UI shows `unknown`; nothing breaks.

### 4.4 Ports inside the container

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `8080` | Spring Boot listen port. Keep in sync with the compose mapping. |
| `BACKEND_PORT` | `8080` | Only used by `/api/config`; informational. |

---

## 5. Persistence, backups & restore

### 5.1 Volumes

| Volume | Contents |
|---|---|
| `tauche_postgres_data` | PostgreSQL data directory |
| `tauche_uploads_data` | uploaded dive/gallery images (`/app/uploads`) |

Back up **both**. A database dump without the uploads volume leaves broken
image links.

### 5.2 Backups

```bash
# Database
docker compose exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  | gzip > "tauche-db-$(date +%F).sql.gz"

# Uploads
docker compose exec -T app \
  tar czf - -C /app/uploads . \
  > "tauche-uploads-$(date +%F).tar.gz"
```

### 5.3 Restore

```bash
# Database
gunzip -c tauche-db-2026-01-01.sql.gz \
  | docker compose exec -T postgres \
      sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

# Uploads
docker compose exec -T app \
  tar xzf - -C /app/uploads < tauche-uploads-2026-01-01.tar.gz
```

### 5.4 Migrating an existing bind-mounted `./uploads`

Older deployments used a host bind mount. To move those files into the named
volume:

```bash
docker compose down

docker run --rm \
  -v tauche_uploads_data:/to \
  -v "$PWD/uploads":/from \
  alpine sh -c 'cp -a /from/. /to/'

docker compose up -d
```

A bind mount also works if you prefer it — add a
`docker-compose.override.yml` with a `volumes:` entry and make sure the host
directory is writable by uid `100` / gid `101`.

---

## 6. Upgrades & rollbacks

```bash
git pull
docker compose up -d --build
```

- Prebuilt image: `docker compose pull && docker compose up -d`.
- Use a new tag or build a specific commit if you need a rollback.
- Schema changes use Hibernate `ddl-auto=update`. Reference SQL lives in
  `src/main/resources/db/migration/`; it is not applied automatically.
- **Stale browser after a deploy:** the PWA may keep an old app shell. Use
  **Settings → About & Updates → Reset cached app**, or open
  `https://your-host/api/reset`, then reload.

---

## 7. Reverse proxy & HTTPS

Terminate TLS in front of the app. Keep a single origin: proxy `/` (API, SPA
and uploads) to the app.

### 7.1 Nginx

```nginx
server {
    listen 443 ssl http2;
    server_name tauche.example.com;

    ssl_certificate     /etc/letsencrypt/live/tauche.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tauche.example.com/privkey.pem;

    client_max_body_size 12m;   # above the app's 10 MB upload limit

    location / {
        proxy_pass         http://127.0.0.1:8989;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name tauche.example.com;
    return 301 https://$host$request_uri;
}
```

- Do not strip the `Authorization` header.
- The app already sends CSP/HSTS headers; don't override them unless you know
  what you're doing.
- If you change `APP_PORT`, update `proxy_pass`.

### 7.2 Caddy

```caddy
tauche.example.com {
    reverse_proxy 127.0.0.1:8989
}
```

Caddy handles TLS and a generous request body size automatically.

---

## 8. Manual (non-Docker) deployment

Only needed if you want to run the JAR directly.

```bash
# 1. Build the frontend
cd frontend
npm ci
npm run build
cd ..

# 2. Bake it into the backend resources
rm -rf src/main/resources/static
mkdir -p src/main/resources/static
cp -r frontend/dist/* src/main/resources/static/

# 3. Build the JAR
./mvnw clean package -DskipTests

# 4. Run from /app so the uploads path matches WebConfig
sudo mkdir -p /app/tauche /app/uploads
sudo chown -R "$USER":"$USER" /app/uploads
sudo cp target/tauche-0.0.1-SNAPSHOT.jar /app/tauche/app.jar

cd /app
export JWT_SECRET="$(openssl rand -hex 64)"
export SPRING_DATASOURCE_URL="jdbc:postgresql://127.0.0.1:5432/divelog_db"
export SPRING_DATASOURCE_USERNAME="dive_master"
export SPRING_DATASOURCE_PASSWORD="change-me"
export ALLOWED_ORIGINS="https://tauche.example.com"
java -jar /app/tauche/app.jar
```

Run it from `/app` (or set the working directory in systemd) so uploads land
in `/app/uploads`.

---

## 9. Security hardening

- [ ] `JWT_SECRET` is 64+ hex chars, unique per environment, and not committed.
- [ ] `POSTGRES_PASSWORD` is strong and not the example.
- [ ] `.env` is not committed (it is git-ignored).
- [ ] PostgreSQL is not exposed publicly (the default compose does not publish
      it).
- [ ] HTTPS is enforced by the reverse proxy.
- [ ] `ADMIN_PASSWORD` is strong and not committed.
- [ ] Uploads are served through `/uploads/**` (no directory listing).
- [ ] Backups are automated and tested.
- [ ] Dependencies are updated periodically.

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| App exits: `Could not resolve placeholder 'JWT_SECRET'` | Secret not set | Set `JWT_SECRET` (hex, ≥ 64 chars) in `.env`. |
| `WeakKeyException` / JWT signing fails | Secret not hex / too short | `openssl rand -hex 64`. |
| `Connection refused` to Postgres | DB not ready / wrong URL | Check `docker compose ps`; the app waits for the DB healthcheck. |
| App container unhealthy | Startup failure | `docker compose logs -f app`. |
| Port already in use | Another process on 8989 | Change `APP_PORT`. |
| Upload returns 413 | Proxy body limit | Raise `client_max_body_size` to `12m` or more. |
| Uploaded image 404 | Uploads volume missing / restore incomplete | Check `tauche_uploads_data`; run from `/app` for manual deploys. |
| CORS error | Split-host origin not allowed | Add the browser origin to `ALLOWED_ORIGINS`. |
| UI stuck on old build / blank map after deploy | Cached PWA shell | Open `/api/reset` once, or Settings → Reset cached app. |
| Schema missing columns after upgrade | `ddl-auto` didn't migrate | Apply the SQL in `db/migration/` manually. |
| Disk full | Uploads/database growth | Inspect volumes; prune old backups. |

For local development or maintainer setup, see the README and
[MAINTAINER.md](./MAINTAINER.md).
