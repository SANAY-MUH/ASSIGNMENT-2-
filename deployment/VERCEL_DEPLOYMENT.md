# Vercel Production Deployment Guide — Kestrel Goods

> **Honesty Note**: This repository is prepared and verified locally for Vercel deployment, but no live Vercel deployment has been triggered from this workspace. Follow the steps below to deploy on your own Vercel account.

---

## 1. Project Architecture

- **Frontend**: React 19 + Vite 8 + Tailwind CSS v4 compiled to `dist/` and served from Vercel's global CDN.
- **Static Media**: Hero and product photography live in `src/assets/images/` and are copied into `dist/src/assets/images/` during `npm run build`.
- **Backend API**: Shared Express 4 application (`server/app.ts`) exposed as a Vercel Serverless Function through `api/index.ts` (`/api/*`).
- **Dynamic Uploads**: Optional signed **Cloudinary** uploads (`server/storage.ts`) or direct `https://` image URLs from the Admin Console.
- **Auth**: Salted `scrypt` password hashing + stateless HMAC-SHA256 bearer tokens (`SESSION_SECRET`).

---

## 2. Prerequisites

- A GitHub, GitLab, or Bitbucket account.
- A free Vercel account.
- Node.js 20+ installed locally (if deploying via CLI).
- Optional free Cloudinary account (only needed if you want to upload new product image files from the live Admin Console).

---

## 3. GitHub Repository Setup

1. Create a new repository on GitHub (e.g., `kestrel-goods`).
2. Confirm `.env`, `*.pem`, `*.key`, and `data/` are excluded (already listed in `.gitignore`).
3. Push the project:
   ```bash
   git init
   git add .
   git commit -m "Migrate Kestrel Goods to Vercel"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USER>/kestrel-goods.git
   git push -u origin main
   ```

---

## 4. Connect Vercel & Import Repository

1. Sign in at [vercel.com](https://vercel.com).
2. Click **Add New → Project**.
3. Connect your GitHub account and select `kestrel-goods`.

---

## 5. Framework, Root Directory, Build & Output Settings

`vercel.json` pre-configures these defaults automatically:

| Setting | Value |
| --- | --- |
| Framework Preset | `Vite` |
| Root Directory | `./` (repository root) |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | Default (`npm install` or `bun install`) |

---

## 6. Environment Variables

Configure these in **Vercel Project Settings → Environment Variables** (never put secrets in `VITE_*` variables):

| Variable | Required | Description |
| --- | --- | --- |
| `SESSION_SECRET` | **Yes (Production)** | Random 32-byte hex string signing auth tokens across serverless instances (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `ADMIN_PASSCODE` | **Recommended** | Strong administrator password for the `/admin` console |
| `CLIENT_URL` | Optional | Leave empty for same-origin Vercel deployment, or specify external allowed frontend origin(s) |
| `VITE_API_URL` | Optional | Leave empty for same-origin `/api/*` routes on Vercel |
| `CLOUDINARY_CLOUD_NAME` | Optional | Required only for dynamic image file uploads on Vercel |
| `CLOUDINARY_API_KEY` | Optional | Server-side Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Server-side Cloudinary API secret |
| `CLOUDINARY_FOLDER` | Optional | Defaults to `kestrel-goods` |

---

## 7. Database / Persistence Limitation on Serverless

Because Vercel serverless functions run on a read-only, ephemeral filesystem:
- Locally (`npm run dev`), `server/store.ts` persists products, accounts, and orders to `data/store.json`.
- On Vercel (`VERCEL=1`), the app boots cleanly with all 8 seeded products, and new orders/accounts stay in warm-instance memory (clearly reported in **Admin → System Status** as `ephemeral-memory`).
- For permanent multi-instance order history in production, connect an external hosted database such as **MongoDB Atlas** (`MONGODB_URI`), **Neon Postgres**, or **Upstash Redis/KV** and replace the read/write functions inside `server/store.ts`.

---

## 8. Deploy via Vercel Dashboard

1. After setting environment variables, click **Deploy**.
2. Wait for build completion.
3. Open the assigned `https://<project>.vercel.app` URL.
4. Verify:
   - `GET /api/health` returns `{"status":"ok","runtime":"vercel-serverless",...}`.
   - Homepage and all product images load cleanly.
   - Search, filtering, PDP, bag, checkout, and order confirmation work.
   - Admin login works and **System Status** displays honest storage and persistence details.

---

## 9. Deploy via Vercel CLI

```bash
npm install -g vercel
vercel login
vercel              # preview deployment
vercel --prod       # production deployment
```

Set environment variables via CLI:
```bash
vercel env add SESSION_SECRET production
vercel env add ADMIN_PASSCODE production
```

---

## 10. Custom Domain Configuration

1. Open **Project Settings → Domains** in Vercel.
2. Enter your domain name and click **Add**.
3. Configure the suggested DNS records (`A` / `CNAME`) at your registrar.
4. Vercel automatically provisions and renews HTTPS TLS certificates.

---

## 11. Troubleshooting

- **API returns 404 on `/api/...`**: Confirm `api/index.ts` exists and `vercel.json` contains the `/api/(.*)` → `/api` rewrite.
- **Sessions invalidate between requests**: Ensure `SESSION_SECRET` is set in Vercel Production environment variables, then redeploy.
- **Image upload fails on Vercel**: Either add all three `CLOUDINARY_*` variables or paste a direct `https://` image URL in the Admin product form.
- **Build fails with missing module**: Inspect Vercel build logs and ensure `package.json` dependencies match your lockfile.

---

## 12. Redeployment Instructions

- Push new commits to `main` for automatic Vercel production deployments.
- Pull requests automatically receive isolated preview deployment URLs.
- To rebuild manually without new commits, open **Deployments → ... → Redeploy** in the Vercel dashboard.
