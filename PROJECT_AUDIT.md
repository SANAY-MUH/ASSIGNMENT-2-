# Project Audit — CS439 Cloud Computing Assignment No. 2

> **Current Status (Updated Post-Implementation)**: All software, backend API, persistence, auth, AWS SDK integration, EC2/S3/CloudWatch deployment configs, automated unit tests, and CS439 documentation items listed below in the *Initial Audit Snapshot* are now **implemented in this repository**. Only provisioning live resources in your own AWS account (EC2 instance, S3 bucket, IAM role, CloudWatch dashboard/alarms, and AWS Budget alert) remains pending.

| Audit Item | Initial State | Current State | Location |
| --- | --- | --- | --- |
| Frontend Storefront | Empty `src/App.tsx` | Complete | `src/App.tsx`, `src/components/*` |
| Backend API & Server | Missing `server.ts` | Complete | `server.ts` |
| Persistence Layer | None | Complete | `server/store.ts`, `server/seedData.ts` |
| Auth & Authorization | None | Complete | `server/security.ts`, `server.ts` |
| Amazon S3 Integration | Not installed | Complete (IAM + fallback) | `server/aws/s3.ts` |
| Amazon EC2 Deployment | None | Complete (templates ready) | `deployment/*` |
| Amazon CloudWatch | Not installed | Complete (SDK + Agent config) | `server/aws/cloudwatch.ts`, `deployment/cloudwatch-agent-config.json` |
| Security & `.gitignore` | Partial | Complete | `.gitignore`, `server/security.ts` |
| Automated Testing | None | Complete (7/7 passing) | `tests/ecommerce.test.ts`, `TESTING_REPORT.md` |
| University Docs & Viva | None | Complete | `docs/*` |

---

## 1. Initial Audit Snapshot (Before Changes)

Upon inspecting the existing repository before making modifications, the workspace contained a **minimal starter template** rather than a partially completed e-commerce codebase. No existing AWS integrations, backend API routes, database schemas, authentication logic, tests, or deployment configurations were present.

### Existing Directory Structure
```text
/
├── .env.example
├── .gitignore
├── bun.lock
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx       (empty stub returning <div></div>)
    ├── index.css     (Tailwind v4 import only)
    └── main.tsx      (React 19 root mount)
```

---

## 2. Existing Architecture & Technologies

| Layer | Technology | Version | Notes |
| --- | --- | --- | --- |
| Frontend Framework | React | `^19.0.1` | SPA mounted via Vite |
| Language | TypeScript | `^7.0.2` | Strict bundler module resolution |
| Build Tool | Vite | `^8.3.0` | Includes `copy-unbundled-src-assets` plugin for `/src/assets` |
| Styling | Tailwind CSS | `^4.3.3` | Configured via `@tailwindcss/vite` plugin |
| Icon Library | lucide-react | `^0.546.0` | Available for UI affordances |
| Backend Library | Express | `^4.21.2` | Installed in `package.json`, no server entry point created yet |
| Env Loader | dotenv | `^17.2.3` | Installed, unused |
| Runtime TS | tsx | `^4.21.0` | Available for running `server.ts` |
| Bundler | esbuild | `^0.25.0` | Available for production bundling |

---

## 3. Audit Findings

### Completed Functionality
- Vite + React 19 + TypeScript + Tailwind v4 toolchain configured and installed.
- `.gitignore` excludes `node_modules/`, `build/`, `dist/`, `coverage/`, `*.log`, and `.env*` while preserving `.env.example`.
- `vite.config.ts` preserves unbundled assets from `src/assets/` into `dist/src/assets/` during production builds.

### Incomplete / Missing Functionality
1. **Frontend Storefront**: `src/App.tsx` is empty. No homepage, product catalogue, search/filtering, product details (PDP), shopping cart, checkout, order confirmation, customer account, or admin interface exists.
2. **Backend API & Server**: No `server.ts` entry point exists despite `express` being installed. No REST endpoints for products, orders, authentication, image upload, health checks, or AWS diagnostics exist.
3. **Persistence Layer**: No database or persistent store exists to save orders, customer accounts, inventory updates, or admin-managed products.
4. **Authentication & Authorization**: No registration, login, password hashing, session validation, or role-based admin access exists.
5. **Amazon S3 Integration**: `@aws-sdk/client-s3` is not installed. No S3 upload, retrieval, error handling, IAM configuration, or bucket policy documentation exists.
6. **Amazon EC2 Deployment**: No production start script, Nginx reverse proxy config, systemd/PM2 setup, deployment script, or EC2 deployment guide exists.
7. **Amazon CloudWatch Monitoring**: `@aws-sdk/client-cloudwatch` is not installed. No custom metric publisher, CloudWatch Agent configuration, alarm definition, or monitoring guide exists.
8. **Security & Networking**: `.gitignore` does not yet ignore runtime data/uploads or SSH private keys (`*.pem`, `*.key`, `data/`). No security headers, request validation, or server-side price recalculation exist.
9. **Automated Testing**: No test suite or `TESTING_REPORT.md` exists.
10. **University Documentation**: Missing `docs/CS439_CLOUD_COMPUTING_REPORT.md`, `docs/VIVA_PREPARATION.md`, and final compliance checklist.

### Critical Gaps & Risks
- **No Fake Claims Rule**: AWS credentials, EC2 instance IDs, S3 bucket names, and CloudWatch alarms are **not provisioned** in this local development environment. The app must implement real AWS SDK integrations controlled via environment variables and IAM roles, provide honest runtime status indicators, gracefully fall back locally during preview, and supply complete deployment artifacts for provisioning on AWS.
- **Price & Inventory Integrity**: Order totals and stock deductions must be computed and enforced on the server so clients cannot tamper with prices.
- **Credential Hygiene**: AWS secret keys must never be exposed to frontend code or committed to Git. EC2 IAM Instance Profile role is the primary recommended auth mechanism.

---

## 4. Recommended Implementation Sequence

1. **Dependencies & Environment Config**: Install `@aws-sdk/client-s3`, `@aws-sdk/client-cloudwatch`, `multer`, and `@types/multer`. Update `.gitignore`, `.env.example`, `metadata.json`, and `index.html`.
2. **Backend API & AWS Modules (`server/`)**:
   - Persistent JSON store (`server/store.ts`) seeded with 8 curated e-commerce products.
   - Authentication & authorization with `crypto.scryptSync` + in-memory server-verified bearer tokens + one-time admin claim setup.
   - Real Amazon S3 upload/delete helper (`server/aws/s3.ts`) using IAM/default credential provider chain with safe local fallback when unconfigured.
   - Real Amazon CloudWatch custom metrics helper (`server/aws/cloudwatch.ts`).
   - Express server (`server.ts`) mounting Vite middleware in dev and serving `dist/` in production, exposing `/api/*` and `/api/health`.
3. **Product Imagery & Storefront UI (`src/`)**:
   - High-resolution studio product photography generated locally for hero and featured items.
   - Responsive storefront (**Kestrel Goods**) covering Homepage, Catalogue (search, category tabs, sort), PDP (gallery, specs, quantity, related items), Cart drawer, Checkout (validated form, simulated payment), Order Confirmation, Customer Account & Order History, and Admin Console (products/inventory/uploads, orders, AWS runtime status).
4. **AWS Deployment & Monitoring Artifacts (`deployment/`)**:
   - `EC2_DEPLOYMENT.md`, `nginx.conf`, `deploy.sh`, `.env.example`, `cloudwatch-agent-config.json`, `s3-bucket-policy.example.json`, `iam-ec2-policy.example.json`.
5. **Testing & QA (`tests/`, `TESTING_REPORT.md`)**:
   - Automated unit/integration tests for password hashing, input validation, pricing/order logic, and S3 key safety.
6. **University Report & Viva Guide (`docs/`)**:
   - `CS439_CLOUD_COMPUTING_REPORT.md`, `VIVA_PREPARATION.md`, and `ASSIGNMENT_COMPLIANCE_CHECKLIST.md`.
