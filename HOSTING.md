# Nivaran: Hosting

Nivaran runs on one AWS EC2 server with Docker Compose. The server is created with
Terraform, configured with Ansible, and updated automatically by GitHub Actions after
every push to `main`.

**Full guide: [infra/README.md](infra/README.md)** (first setup, redeploys, rollbacks,
backups, tear-down).

```
browser ──► web: Caddy :80/:443 (automatic HTTPS) + built React app
              └─ /api, /socket.io, /uploads ──► backend (node index.js, :5000 internal)
backend ──► mongo (internal; 127.0.0.1:27017 on the host only)
```

- **Images:** `sachinsharmaa07/nivaran-backend` and `sachinsharmaa07/nivaran-frontend` on Docker Hub,
  built by `.github/workflows/docker-push.yml` after CI passes on `main`, tagged `latest` and
  `sha-<commit>`, for amd64 and arm64. The frontend image is Caddy with the React build inside;
  it calls the API on its own origin, so the same image works on any domain.
- **Data:** the `nivaran_mongo-data` volume. TLS certificates: `nivaran_caddy-data`.

## Running the same stack anywhere else

Any Linux machine with Docker works:

```bash
cp .env.example .env    # set PUBLIC_URL, SITE_ADDRESS and the secrets
docker compose pull && docker compose up -d --wait
```

## Useful commands (on the server, in ~/nivaran)

```bash
docker compose ps -a                   # status and health
docker compose logs -f backend         # one service's logs (rotated: 3 x 10 MB)
docker compose restart backend         # restart one service
docker compose exec backend sh         # shell in the backend
docker compose down                    # stop everything, keep data
docker compose down -v                 # stop and DELETE all data (database included)
```
