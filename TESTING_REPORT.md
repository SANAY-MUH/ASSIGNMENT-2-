# Testing Report — Kestrel Goods (Vercel Migration)

This report records automated verification checks executed locally for the Vercel-ready codebase and outlines post-deployment checks to run once live on Vercel.

## 1. Automated Unit Tests (`tests/ecommerce.test.ts`)

| ID | Test Case | Expected Behavior | Status |
| --- | --- | --- | --- |
| T-01 | Password hashing & verification | Unique per-user random salt via `scrypt`, rejects wrong passwords and malformed hashes | Pass |
| T-02 | Stateless HMAC session tokens | Signs/verifies valid tokens, rejects tampered signatures and expired tokens | Pass |
| T-03 | Cloudinary SHA-1 parameter signing | Produces deterministic 40-char lowercase hex signature regardless of key order | Pass |
| T-04 | Constant-time string comparison | Equal strings return `true`; mismatched or different-length strings return `false` | Pass |
| T-05 | Order reference format | Matches `KG-YYYYMMDD-XXXX` with uppercase hex suffix | Pass |
| T-06 | Shipping threshold & total math | Below $150 adds $12 flat fee; ≥ $150 is free; empty bag totals $0 | Pass |
| T-07 | Customer checkout validation | Valid payload accepted with normalized lowercase email; invalid email rejected | Pass |
| T-08 | Storage key & path traversal sanitization | Blocks `../` traversal, strips unsafe chars, rejects `javascript:` URLs, allows Cloudinary & relative URLs | Pass |
| T-09 | Seed catalogue integrity | Contains ≥ 3 items (8 seeded) with valid IDs, names, positive prices, and non-negative stock | Pass |

## 2. Type Check, Build & Dependency Audit

- `npm test` (`tsx --test tests/ecommerce.test.ts`)
- `npm run lint` (`tsc --noEmit`)
- `npm run build` (`vite build && esbuild server.ts ... -> dist/server.js`)
- `bun audit` (no vulnerabilities expected after removing AWS SDK packages)

## 3. Manual Post-Deployment Checks (Run After Deploying to Vercel)

- [ ] `https://<your-app>.vercel.app/api/health` returns `status: "ok"` and `runtime: "vercel-serverless"`.
- [ ] Homepage hero, product images, and navigation load with zero broken images.
- [ ] Direct navigation and page refresh work on nested views without 404 errors.
- [ ] Catalogue search, category tabs, sort, PDP, bag drawer, checkout, and order confirmation work.
- [ ] Admin sign-in works across requests using configured `SESSION_SECRET` and `ADMIN_PASSCODE`.
- [ ] Admin → **System Status** displays accurate Cloudinary and persistence configuration.
