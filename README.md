# Tauche — self-hosted dive logbook

**Tauche** *(Swiss German for “diving”)* is a self-hosted dive logbook and
telemetry dashboard. One Spring Boot JAR serves the API and the React SPA, so
the whole app runs as a single container plus PostgreSQL.

[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0.6-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://docs.docker.com/compose/)

## What you get

- **Dive logging** — date, site, depth, duration, gas, pressures, tank,
  visibility, temperature, weather, buddy, notes, photos, and the gear used.
- **Analytics** — SAC, depth timeline, gas mix, thermal exposure, no-fly
  countdown, personal records.
- **Dive planner** — recreational no-decompression bottom time, gas limits and
  a surface-interval estimate (a planning aid, not a dive computer).
- **3D globe + sites** — every dive plotted on a globe; sites aggregate the
  full history (depth/temperature averages, monthly breakdown, dive list).
- **Equipment closet** — service intervals plus cylinder hydro/VIP tracking.
- **Certifications, trips, buddies, packing lists** and a marine-life
  sightings gallery.
- **Printable PDF logbook** for a certifying agency, dive op or insurer.
- **Installable PWA** with offline app shell and an in-app update check.

Your data stays on your server: PostgreSQL plus an uploads volume.

---

## Deploy with Docker Compose

Requirements: Docker 20.10+ with Compose v2. You do **not** need Java or Node
on the host — everything is built inside Docker.

```bash
git clone https://github.com/Swissschoggi/Tauche.git
cd Tauche

cp .env.example .env
# edit .env and set POSTGRES_PASSWORD and JWT_SECRET
# JWT_SECRET must be hex; generate one with: openssl rand -hex 64

docker compose up -d --build
```

Open **http://localhost:8989** and register an account.

- The app is served on one origin; there is no separate frontend host.
- Data lives in the Docker named volumes `tauche_postgres_data` and
  `tauche_uploads_data`.
- Want a different host port? Set `APP_PORT` in `.env`.

### Use the prebuilt image

```bash
docker compose pull
docker compose up -d
```

This pulls `swissschoggi/tauche:latest`. It is the quickest option, but it can
lag behind `main`; build from source (above) if you want the latest code.

### First user / admin

- Register a normal account at `/register`.
- To create an admin on first boot, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in
  `.env` before starting the app.

---

## Configuration

All variables live in `.env` (see `.env.example`). The important ones:

| Variable | Default | Notes |
|---|---|---|
| `APP_PORT` | `8989` | Host port for the app. |
| `POSTGRES_PASSWORD` | — | **Required.** Database password. |
| `JWT_SECRET` | — | **Required.** Hex string, e.g. `openssl rand -hex 64`. |
| `ALLOWED_ORIGINS` | `http://localhost:8989` | Only needed for split-host setups. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | empty | Optional admin bootstrap. |
| `GIT_COMMIT` / `APP_VERSION` | `unknown` / empty | Optional version shown in Settings. |

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the full production guide:
reverse proxy/HTTPS, backups, upgrades, troubleshooting and manual deploys.

### Upgrading

```bash
git pull
docker compose up -d --build
```

If the browser keeps showing an old cached app after a deploy, use
**Settings → About & Updates → Reset cached app** or open
`https://your-host/api/reset`.

### Backups

```bash
# Database
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  > "tauche-db-$(date +%F).sql"

# Uploaded images
docker compose exec -T app tar czf - -C /app/uploads . \
  > "tauche-uploads-$(date +%F).tar.gz"
```

Restore steps are in [DEPLOYMENT.md](./DEPLOYMENT.md#backups--restore).

---

## Local development

Prerequisites: Java 21, Node.js 20+, npm, and a running PostgreSQL 15.

### Backend

```bash
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:5432/divelog_db"
export SPRING_DATASOURCE_USERNAME="dive_master"
export SPRING_DATASOURCE_PASSWORD="your-password"
export JWT_SECRET="$(openssl rand -hex 64)"

./mvnw spring-boot:run
```

The API runs on `http://localhost:8080`; uploads go to `./uploads/`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The dev server runs on `http://localhost:5173` and targets the backend on port
8080 automatically.

---

## Tech stack

| Layer | What |
|---|---|
| Backend | Java 21, Spring Boot 4, Spring Security, JPA/Hibernate |
| Frontend | React 19, Vite, React Router, react-globe.gl / Three.js, Leaflet |
| Database | PostgreSQL 15 |
| Auth | JWT (plus optional API keys) |
| Images | Local disk, served from `/uploads` |
| Packaging | Single Docker image (frontend baked into the JAR) |

## Project structure

```
Tauche/
├── docker-compose.yml     # app + postgres, named volumes
├── Dockerfile             # 3-stage: frontend → backend JAR → JRE
├── .env.example
├── pom.xml
├── src/main/java/com/tauche/tauche/
│   ├── config/            # security, JWT, CORS, static files
│   ├── controller/        # REST endpoints
│   ├── dto/               # request/response objects
│   ├── model/             # JPA entities
│   ├── repository/
│   └── service/
├── src/main/resources/db/migration/   # reference SQL (ddl-auto=update)
├── frontend/
│   ├── src/
│   └── public/
└── uploads/               # only used for manual/non-Docker runs
```

## Documentation

- **[DEPLOYMENT.md](./DEPLOYMENT.md)** — production Docker Compose guide.
- **[MAINTAINER.md](./MAINTAINER.md)** — notes for the repository maintainer
  (image publishing, Coolify).

## License

GNU General Public License v3.0 — see [LICENSE](./LICENSE).
