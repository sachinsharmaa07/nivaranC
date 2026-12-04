# Nivaran: Hosting

Nivaran runs on one AWS EC2 server with Docker Compose: `mongo`, `backend` (Node) and `web`
(nginx + the React build). **Deploy steps: [DEPLOY.md](DEPLOY.md)**

```
browser ──► web (nginx :80) ──► /api, /socket.io, /uploads ──► backend :5000 ──► mongo
                            └─► everything else: React app
```

- **Images:** `sachinsharmaa07/nivaran-backend` and `sachinsharmaa07/nivaran-frontend` on Docker Hub,
  pushed by GitHub Actions after CI passes on `main` (tags `latest` and `sha-<commit>`).
- **Data:** the `nivaran_mongo-data` Docker volume.

## Run the same stack locally

```bash
cp .env.example .env
docker compose pull && docker compose up -d --wait
```

Then open http://localhost.
