#!/usr/bin/env bash
set -euo pipefail

# Kestrel Goods — EC2 Production Deployment Script (Ubuntu 24.04 LTS)
# Usage: chmod +x deployment/deploy.sh && ./deployment/deploy.sh

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE_NAME="kestrel-goods"
NODE_BIN="$(command -v node)"

echo "[deploy] Deploying Kestrel Goods from ${APP_DIR}"

if [[ ! -f "${APP_DIR}/.env" ]]; then
  echo "[deploy] ERROR: ${APP_DIR}/.env not found."
  echo "[deploy] Copy deployment/.env.example to .env and configure it first."
  exit 1
fi

cd "${APP_DIR}"

echo "[deploy] 1/5 Installing dependencies..."
npm ci --no-audit --no-fund

echo "[deploy] 2/5 Building frontend and server bundle..."
npm run build

echo "[deploy] 3/5 Installing systemd service (${SERVICE_NAME})..."
sudo tee "/etc/systemd/system/${SERVICE_NAME}.service" > /dev/null <<EOF
[Unit]
Description=Kestrel Goods Full-Stack E-Commerce Server
After=network.target

[Service]
Type=simple
User=${USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${APP_DIR}/.env
Environment=NODE_ENV=production
ExecStart=${NODE_BIN} ${APP_DIR}/dist/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=${SERVICE_NAME}

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable "${SERVICE_NAME}"
sudo systemctl restart "${SERVICE_NAME}"

echo "[deploy] 4/5 Configuring Nginx reverse proxy..."
sudo cp "${APP_DIR}/deployment/nginx.conf" "/etc/nginx/sites-available/${SERVICE_NAME}"
sudo ln -sf "/etc/nginx/sites-available/${SERVICE_NAME}" "/etc/nginx/sites-enabled/${SERVICE_NAME}"
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo "[deploy] 5/5 Verifying local health check..."
sleep 2
curl -fsS http://127.0.0.1:3000/api/health
echo ""
echo "[deploy] Complete. Check logs with: sudo journalctl -u ${SERVICE_NAME} -f"
