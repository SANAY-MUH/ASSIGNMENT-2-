# Vercel Migration Audit — Kestrel Goods

## 1. Architecture Identified (Before Migration)
- **Frontend**: React `19.0.1` + Vite `8.3.0` + Tailwind CSS `4.3.3` + TypeScript `7.0.2`.
- **Backend**: Express `4.21.2` bundled via `esbuild` from `server.ts`, previously designed as a persistent process on Amazon EC2.
- **Storage**: Bundled product images in `src/assets/images/` plus `server/aws/s3.ts` (`@aws-sdk/client-s3`) with local fallback.
- **Monitoring**: `server/aws/cloudwatch.ts` (`@aws-sdk/client-cloudwatch`).
- **Sessions & Persistence**: In-memory `Map` sessions and local file `data/store.json`.

## 2. AWS Code & Dependencies Removed
| Removed / Replaced Item | Action Taken |
| --- | --- |
| `@aws-sdk/client-s3`, `@aws-sdk/client-cloudwatch` | Uninstalled via `bun remove` (removed from `package.json` & `bun.lock`) |
| `server/aws/s3.ts`, `server/aws/cloudwatch.ts` | Deleted; `server/aws/` removed |
| `AWS_REGION`, `S3_BUCKET_NAME`, `S3_PUBLIC_BASE_URL`, `S3_KEY_PREFIX`, `CLOUDWATCH_ENABLED`, `CLOUDWATCH_NAMESPACE` | Removed from `.env.example` and runtime code |
| `deployment/EC2_DEPLOYMENT.md`, `nginx.conf`, `deploy.sh`, `.env.example`, `cloudwatch-agent-config.json`, `s3-bucket-policy.example.json`, `iam-ec2-policy.example.json` | Preserved in `archive/aws-deployment/` as historical CS439 evidence |
| Frontend AWS references (`src/App.tsx`, `src/components/AdminView.tsx`, `src/components/ProductDetailView.tsx`, `src/lib/api.ts`, `src/types.ts`) | Replaced with Vercel / Cloudinary / System Status terminology |

## 3. Vercel Adaptations Implemented
- **Serverless API Entry**: Extracted Express routes into `server/app.ts` (`createApiApp()`), exposed via `api/index.ts` for Vercel Serverless Functions while keeping `server.ts` for local dev and standalone Node preview.
- **Routing (`vercel.json`)**: Configures Vite build output (`dist`), rewrites `/api/(.*)` → `/api`, adds SPA fallback to `/index.html`, and applies cache + security headers.
- **Stateless Auth (`server/security.ts`)**: Upgraded from an in-memory session `Map` to HMAC-SHA256 signed bearer tokens verified using `SESSION_SECRET` (with random dev fallback).
- **Media Storage (`server/storage.ts`)**: Replaced S3 with dependency-free signed **Cloudinary** uploads (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), direct `https://` image URL support in Admin, and safe local dev fallback.
- **CORS (`server/app.ts`)**: Same-host reflection and optional `CLIENT_URL` allowlist (no wildcard `*`).
- **Serverless Persistence Notice (`server/store.ts`)**: Detects read-only Vercel runtime (`process.env.VERCEL === '1'`) and cleanly holds updates in warm-instance memory without crashing, reporting `persistence.mode: "ephemeral-memory"` in Admin → System Status until a hosted database is attached.
