# Nivaran — EC2 Hosting Guide

Complete guide to host the Nivaran application on an AWS EC2 instance using Docker.

### How it fits together

```
browser ──► caddy :80/:443  (automatic HTTPS)
              ├─ /api, /socket.io, /uploads ──► backend  (node index.js, :5000 internal)
              └─ everything else ───────────► static React build (web-dist volume)
backend ──► mongo (internal; 127.0.0.1:27017 on the host only)
```

- **Images** come from Docker Hub (`sachinsharmaa07/nivaran-backend`, `sachinsharmaa07/nivaran-frontend`),
  published by GitHub Actions after CI passes on `main`, tagged `latest` and `sha-<commit>`, for amd64 and arm64.
- **frontend** is a one-shot job: it builds the React app for your `PUBLIC_URL`, copies it into a volume and exits.
  Caddy serves those files, so one image works on any domain.
- **Data** lives in the `nivaran_mongo-data` volume; TLS certificates in `nivaran_caddy-data`.

---

## Prerequisites
- AWS account
- Docker Hub images (published by CI at `sachinsharmaa07/nivaran-backend` and `sachinsharmaa07/nivaran-frontend`)
- A `.pem` key pair for SSH access

---

## 1. Launch an EC2 Instance

1. Go to **AWS Console → EC2 → Launch Instance**
2. Settings:
   - **Name:** `nivaran-demo`
   - **AMI:** Ubuntu 24.04 LTS
   - **Instance type:** `t2.small` (2 GB RAM) or `t2.micro` (free tier, 1 GB — tight for Docker)
   - **Key pair:** Create or select an existing `.pem` key
   - **Storage:** 20 GB gp3

3. Under **Network settings**, create a security group with these inbound rules:

   | Type       | Port | Source          |
   |------------|------|-----------------|
   | SSH        | 22   | My IP           |
   | HTTP       | 80   | 0.0.0.0/0       |
   | HTTPS      | 443  | 0.0.0.0/0       |

   Only Caddy is published. MongoDB, the API (5000) and the frontend are not reachable from outside.

4. Click **Launch Instance** and wait for it to start.
5. Note the **Public IPv4 address** from the instance details page.

---

## 2. SSH into the Instance

```bash
chmod 400 your-key.pem
ssh -i your-key.pem ubuntu@<EC2-PUBLIC-IP>
```

Replace `<EC2-PUBLIC-IP>` with your instance's public IP.

---

## 3. Install Docker and Docker Compose

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker ubuntu
newgrp docker
```

Verify installation:

```bash
docker --version
docker compose version
```

---

## 4. Get the Deployment Files

The server only needs `docker-compose.yml`, `deploy/Caddyfile` and a `.env`; cloning the repo is the easiest way
to get them and to update them later.

```bash
git clone https://github.com/sachinsharmaa07/nivaranC.git ~/nivaran
cd ~/nivaran
```

---

## 5. Create the .env File

```bash
cp .env.example .env
nano .env
```

Set at least:

```env
PUBLIC_URL=http://<EC2-PUBLIC-IP>        # or https://YOUR_SUBDOMAIN.duckdns.org (section 10)
SITE_ADDRESS=:80                         # or YOUR_SUBDOMAIN.duckdns.org for automatic HTTPS
JWT_SECRET=<generate: openssl rand -hex 32>
EMAIL_USER=<gmail address>
EMAIL_PASS=<gmail app password>
IMAGEKIT_PUBLIC_KEY=<...>
IMAGEKIT_PRIVATE_KEY=<...>
IMAGEKIT_URL_ENDPOINT=<...>
```

Leave `MONGO_URI` unset to use the bundled MongoDB. `CLIENT_URL` and `VITE_API_URL` are derived from `PUBLIC_URL`;
don't set them. A literal `$` in a value must be written as `$$`.

---

## 6. Pull Images and Start

```bash
docker compose pull
docker compose up -d --wait
docker compose ps -a
```

Expected: `mongo`, `backend` and `caddy` are **Up (healthy)**, and `frontend` is **Exited (0)**, which is correct
(it only builds the site).

---

## 7. Seed the Database (First Time Only)

```bash
docker compose exec backend node seed.js                 # demo cities, staff, reports
docker compose exec backend node scripts/seedShowcase.js # 1-click showcase logins
```

---

## 8. Access the Application

Open `PUBLIC_URL` in your browser (for example `http://<EC2-PUBLIC-IP>`). The API is at `PUBLIC_URL/api`.

---

## 9. Updating and Rolling Back

Every push to `main` that passes CI publishes new images. To update by hand:

```bash
cd ~/nivaran
git pull
docker compose pull
docker compose up -d --remove-orphans
docker image prune -f
```

**Automatic deploys (optional):** in the GitHub repo, set the variable `EC2_HOST` (and optionally `EC2_USER`,
`EC2_APP_DIR`) and the secret `EC2_SSH_KEY` (the private key). The *Push to Docker Hub* workflow then runs the
same commands over SSH after each publish.

**Roll back:** pick a tag from Docker Hub (for example `sha-a33e1b2`), set `IMAGE_TAG=sha-a33e1b2` in `.env`, and
run `docker compose up -d`. Set it back to `latest` to resume normal updates.

---

## 10. Domain and HTTPS with Duck DNS

Duck DNS gives you a free permanent subdomain (e.g. `your-name.duckdns.org`) pointing to your EC2 instance.
Caddy fetches and renews the HTTPS certificate on its own: no nginx or certbot needed.

### Step 1: Create Duck DNS Subdomain
1. Go to [https://www.duckdns.org](https://www.duckdns.org) and log in with GitHub or Google.
2. In the **domains** section, type your desired subdomain (e.g. `nivaran-live`) and click **add domain**.
3. In the **current ip** field, enter your EC2 Public IP and click **update ip**.
4. Note your **Duck DNS Token** displayed at the top of the Duck DNS page.

### Step 2: Auto-Update IP on EC2 (Handles IP changes on restart)

```bash
mkdir -p ~/duckdns && cd ~/duckdns
cat << 'EOF' > duck.sh
echo url="https://www.duckdns.org/update?domains=YOUR_SUBDOMAIN&token=YOUR_DUCKDNS_TOKEN&ip=" | curl -k -o ~/duckdns/duck.log -K -
EOF

# Replace YOUR_SUBDOMAIN and YOUR_DUCKDNS_TOKEN with your actual values
chmod 700 duck.sh
./duck.sh
cat duck.log # Should output: OK

# Add cron job to update every 5 minutes
(crontab -l 2>/dev/null; echo "*/5 * * * * ~/duckdns/duck.sh >/dev/null 2>&1") | crontab -
```

### Step 3: Switch Nivaran to the Domain

Make sure ports 80 and 443 are open in the security group, then in `~/nivaran/.env`:

```env
PUBLIC_URL=https://YOUR_SUBDOMAIN.duckdns.org
SITE_ADDRESS=YOUR_SUBDOMAIN.duckdns.org
```

```bash
cd ~/nivaran && docker compose up -d
```

The frontend is rebuilt for the new URL and Caddy obtains the certificate within a minute
(`docker compose logs caddy` shows progress). Nivaran is live at `https://YOUR_SUBDOMAIN.duckdns.org`.

---

## Migrating From the Old Setup

If the server still runs the old compose file (ports 5000/5173, `./repo` bind mounts, maybe host nginx):

```bash
cd ~/nivaran && docker compose down          # stops old containers; the database volume is kept
sudo systemctl disable --now nginx           # only if you set up host nginx (it would hold ports 80/443)
mv ~/nivaran ~/nivaran-old
git clone https://github.com/sachinsharmaa07/nivaranC.git ~/nivaran
cp ~/nivaran-old/.env ~/nivaran/.env
nano ~/nivaran/.env                          # add PUBLIC_URL and SITE_ADDRESS; remove CLIENT_URL and VITE_API_URL
cd ~/nivaran && docker compose pull && docker compose up -d --wait
```

The compose project is pinned to the name `nivaran`, so the new stack reuses the existing `nivaran_mongo-data`
volume and your data. Then remove the 5000 and 5173 rules from the security group.

---

## Useful Commands

```bash
docker compose logs -f                 # all logs (rotated: 3 x 10 MB per container)
docker compose logs -f backend         # one service
docker compose ps -a                   # status and health
docker compose restart backend         # restart one service
docker compose exec backend sh         # shell in the backend
docker compose down                    # stop everything, keep data
docker compose down -v                 # stop and DELETE all data (database included)

# MongoDB from your laptop (Compass), through SSH instead of an open port:
ssh -i your-key.pem -L 27017:127.0.0.1:27017 ubuntu@<EC2-PUBLIC-IP>
```

---

## Tips

- **Elastic IP:** Attach an Elastic IP to your instance so the public IP stays the same after restarts. Free while the instance is running.
- **Stop when not using:** Stop the EC2 instance from the AWS console when not demoing to avoid charges.
- **t2.micro** is free tier eligible (750 hrs/month for first 12 months).
- **t2.small** costs approximately 17 USD per month if left running.

