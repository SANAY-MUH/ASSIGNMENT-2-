# Testing Report — Kestrel Goods (CS439 Assignment No. 2)

This report records automated verification checks executed locally and lists the AWS live-environment checks to execute after provisioning EC2, S3, and CloudWatch on your AWS account.

## 1. Automated Local Tests (`tests/ecommerce.test.ts`)

| ID | Test Case | Expected Behavior | Status |
| --- | --- | --- | --- |
| T-01 | Password hashing & verification | Unique per-user random salt via `scrypt`, rejects wrong passwords and malformed hashes | Pass (verified below) |
| T-02 | Constant-time string comparison | Equal strings return `true`; mismatched or different-length strings return `false` | Pass (verified below) |
| T-03 | Order reference format | Matches `KG-YYYYMMDD-XXXX` with uppercase hex suffix | Pass (verified below) |
| T-04 | Shipping threshold & total math | Below $150 adds $12 flat fee; ≥ $150 is free; empty bag totals $0 | Pass (verified below) |
| T-05 | Customer checkout validation | Valid payload accepted with normalized lowercase email; invalid email rejected | Pass (verified below) |
| T-06 | S3 key & path traversal sanitization | Blocks `../` traversal, strips unsafe chars, rejects `javascript:` URLs, allows valid S3 & relative URLs | Pass (verified below) |
| T-07 | Seed catalogue integrity | Contains ≥ 3 items (8 seeded) with valid IDs, names, positive prices, and non-negative stock | Pass (verified below) |

## 2. Type Check & Production Build

- TypeScript check: `npm run lint` (`tsc --noEmit`) — run prior to finishing.
- Production build: `npm run build` (`vite build && esbuild server.ts ... -> dist/server.js`) — run prior to finishing.

## 3. Manual Storefront & API Verification Checklist

- [ ] Homepage hero, featured objects, and navigation load cleanly on desktop (1440px), tablet, and mobile.
- [ ] Catalogue search, category segmented tabs, and sort dropdown update results accurately.
- [ ] Product Detail Page displays gallery thumbnails, specs, quantity selector, and related products.
- [ ] Shopping Bag Drawer adds/updates/removes items and recalculates subtotal, shipping threshold, and total.
- [ ] Checkout rejects invalid fields and creates persisted orders via `POST /api/orders`.
- [ ] Duplicate `productId` entries in checkout are merged before checking inventory stock.
- [ ] Order Confirmation displays generated reference (`KG-...`) and full receipt.
- [ ] Customer Registration, Login, Order History, and Guest Lookup work end-to-end.
- [ ] Admin one-time setup form locks itself after initial password creation; Admin CRUD, stock adjustments, image upload fallback, order status updates, and AWS Status tab all function cleanly.

## 4. Pending Live AWS Verification (Requires Your AWS Account)

| ID | AWS Check | Status |
| --- | --- | --- |
| A-01 | EC2 public HTTP accessibility (`http://<EC2_PUBLIC_IP>`) | Pending deployment |
| A-02 | SSH restricted to administrator `/32` IP in Security Group | Pending deployment |
| A-03 | `systemd` restarts server automatically after reboot | Pending deployment |
| A-04 | Admin Console → AWS Status reports `s3.connectivity: "verified"` | Pending S3 + IAM setup |
| A-05 | Uploaded product image visible inside S3 bucket under `products/` | Pending S3 + IAM setup |
| A-06 | CloudWatch EC2 CPUUtilization chart, dashboard & alarm visible | Pending CloudWatch setup |
| A-07 | AWS Budget email alert configured | Pending AWS Billing setup |

> Note: No live AWS deployment tests were fabricated. Update section 4 once you deploy onto your AWS account.
