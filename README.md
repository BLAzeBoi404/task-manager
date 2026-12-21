# Task Manager in Docker

Final project for the Basics of Virtualization course.
Authors: Oleksii Lytvyn, Anton Arbuzov (Group 1&2).

A web task manager that runs as four containers and starts with one command.
You add a task with a title, a priority (urgent, important, low priority, long-term)
and an optional deadline. The app records when you added it, shows both dates on a
calendar, sorts the list by priority and shows a live clock in your local time zone.

![Architecture](docs/architecture.png)

## Containers

| Service | Image | Built from | Role | Networks | Host port |
|---|---|---|---|---|---|
| `frontend` | `taskmanager-frontend:1.0` | `frontend/Dockerfile` (2 stages: Node build, then Nginx) | Serves the Vue app, forwards `/api/*` to the backend | public | 8080 → 80 |
| `backend` | `taskmanager-backend:1.0` | `backend/Dockerfile` | REST API (Node.js 22 + Express), reads and writes tasks | public, data | none |
| `db` | `postgres:17-alpine` | official image | Stores the tasks | data | none |
| `backup` | `taskmanager-backup:1.0` | `backup/Dockerfile` | Dumps the database every hour, restores on demand | data | none |

Start order: `db` turns healthy, then `backend` and `backup` start; `frontend`
starts after `backend` turns healthy. Each service has a healthcheck, a restart
policy and a memory limit. `backend` and `backup` run as non-root users.

## Networks

| Network | Driver | Members | Purpose |
|---|---|---|---|
| `taskmanager_public` | bridge | frontend, backend | Browser traffic: Nginx forwards `/api` calls to the API |
| `taskmanager_data` | bridge, `internal: true` | backend, db, backup | Database traffic only. No route to the internet or the host |

Allowed paths: browser → frontend (port 8080), frontend → backend:3000,
backend → db:5432, backup → db:5432.

Blocked paths: frontend → db (no shared network, the name `db` does not resolve),
host → backend or db (no published ports), db → internet (internal network).

## Storage

| Name | Type | Mounted in | Content |
|---|---|---|---|
| `taskmanager_pgdata` | named volume | `db:/var/lib/postgresql/data` | PostgreSQL data files |
| `taskmanager_backups` | named volume | `backup:/backups` | `pg_dump` files (`*.dump`), newest 24 kept |
| `./db/init.sql` | bind mount, read-only | `db:/docker-entrypoint-initdb.d/01-init.sql` | Table schema and 4 example tasks |

PostgreSQL runs `init.sql` only when `pgdata` is empty. After that the tasks live in
the volume: removing or recreating the `db` container does not touch them.
`docker compose down` keeps volumes; `docker compose down -v` deletes them.

## Requirements

- Docker Desktop (Windows, macOS) or Docker Engine with the Compose plugin (Linux)
- Free port 8080 (change `APP_PORT` in `.env` if it is taken)
- Internet access on the first build, to pull base images and npm packages

## Run

```bash
cp .env.example .env            # then set your own POSTGRES_PASSWORD in .env
docker compose up -d --build
docker compose ps               # wait until every service shows "healthy"
```

Open http://localhost:8080.

Stop: `docker compose down` (keeps data). Remove everything, data included:
`docker compose down -v --rmi all`.

## Demonstration commands

Container-to-container communication:

```bash
docker compose exec frontend wget -qO- http://backend:3000/api/health
docker compose exec backup pg_isready -h db
docker compose logs backend --tail 10
```

Network isolation:

```bash
docker compose exec frontend wget -qO- -T 3 http://db:5432        # wget: bad address 'db'
docker compose exec db wget -qO- -T 3 http://example.com          # fails: internal network
curl http://localhost:3000/api/health                              # fails: port not published
docker network inspect -f "{{range .Containers}}{{.Name}} {{end}}" taskmanager_public
docker network inspect -f "{{range .Containers}}{{.Name}} {{end}}" taskmanager_data
```

Persistent storage (add a task in the browser first):

```bash
docker compose rm -sf db        # stop and delete the db container
docker compose ps -a            # db is gone
docker volume ls                # taskmanager_pgdata is still there
docker compose up -d db         # new db container, same volume
docker compose exec db psql -U taskmanager -d taskmanager -c "SELECT id, title, created_at FROM tasks ORDER BY id;"
```

Backup and restore:

```bash
docker compose exec backup backup.sh once
docker compose exec backup ls -lh /backups
docker compose exec backup restore.sh          # restores the newest dump
```

Recreate the whole application from the files in this folder:

```bash
docker compose down -v --rmi all
docker compose up -d --build
```

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Backend status, container name, database reachability |
| GET | `/api/tasks?sort=priority\|due\|created&priority=urgent` | List tasks |
| GET | `/api/tasks?from=ISO&to=ISO` | Tasks created or due in a time range (calendar) |
| POST | `/api/tasks` | Create: `{ "title", "priority", "due_date" }` |
| PATCH | `/api/tasks/:id` | Change any of `title`, `priority`, `due_date`, `done` |
| DELETE | `/api/tasks/:id` | Delete |

The API stores and returns every time in UTC. The browser converts it to local time.

## Project structure

```
task-manager/
├── docker-compose.yml      all services, networks, volumes
├── .env.example            settings template (copy to .env)
├── frontend/               Vue 3 + FullCalendar app, Nginx config, Dockerfile
├── backend/                Express API, Dockerfile
├── db/init.sql             database schema and example tasks
├── backup/                 backup.sh, restore.sh, Dockerfile
└── docs/                   architecture diagram
```

## Division of work

| Member | Responsibilities |
|---|---|
| Oleksii Lytvyn | Live clock and time formatting, calendar view (FullCalendar), date-range API endpoint |
| Anton Arbuzov | Database schema, tasks API (create, edit, delete), task list and form, priority sorting and filters |
| Together | Dockerfiles, docker-compose.yml, network and volume design, backup service, testing, documentation, presentation |
