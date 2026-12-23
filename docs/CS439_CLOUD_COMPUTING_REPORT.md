# CS439 Cloud Computing — Assignment No. 2 Report

---

## 1. Title Page

- **Course**: CS439 — Cloud Computing
- **Assignment**: Assignment No. 2 — Cloud-Deployed E-Commerce Web Application
- **Project Title**: **Kestrel Goods** — Full-Stack E-Commerce Storefront with AWS EC2, S3, and CloudWatch
- **Submitted To**: `[Instructor Name]`
- **University / Department**: `[University Name] — Department of Computer Science`
- **Submission Date**: `[Submission Date]`
- **Live Website URL**: `http://<EC2_PUBLIC_IP>` *(replace after deploying to Amazon EC2)*

### Group Members
| # | Student Name | Student ID / Roll No. | Responsibility |
| --- | --- | --- | --- |
| 1 | `[Member 1 Name]` | `[ID-001]` | Frontend UI/UX & Storefront |
| 2 | `[Member 2 Name]` | `[ID-002]` | Backend API & Security |
| 3 | `[Member 3 Name]` | `[ID-003]` | AWS EC2, S3 & CloudWatch |

---

## 2. Project Overview

**Kestrel Goods** is a responsive full-stack e-commerce web application offering minimalist architectural desk and home objects (lighting, audio hardware, stoneware tableware, leather carry goods, and everyday objects). It provides a complete shopping flow — browsing, searching, filtering, product details, shopping bag management, validated checkout with simulated payments, order confirmation receipts, customer accounts with order history, guest order lookup, and a protected administrator console.

The application is prepared for deployment on **Amazon Web Services (AWS)** using **Amazon EC2** (application hosting), **Amazon S3** (scalable object storage for product images), and **Amazon CloudWatch** (infrastructure metrics, custom application metrics, logs, and alarms).

---

## 3. Problem Statement

Traditional locally hosted web applications cannot easily serve public internet users reliably, scale static media delivery independently from compute, or alert administrators when server resources become saturated. This assignment demonstrates how a practical e-commerce storefront can be engineered cleanly around core AWS infrastructure services while preserving strict credential security, availability, observability, and cost discipline.

---

## 4. Project Objectives

1. Complete a modern, responsive, functional e-commerce storefront with realistic product data and end-to-end order workflows.
2. Deploy the application publicly on **Amazon EC2** behind an **Nginx** reverse proxy managed by **`systemd`**.
3. Integrate **Amazon S3** for product image uploads and retrieval using least-privilege IAM permissions (without hardcoded keys).
4. Monitor server health and business activity using **Amazon CloudWatch** dashboards, logs, and alarms.
5. Apply AWS networking and security best practices (VPC, public subnet, IGW, route table, Security Groups, least-privilege IAM).
6. Control costs using Free Tier-eligible sizing, AWS Budgets alerts, and documented resource cleanup.

---

## 5. Website Features

- **Homepage**: Brand header, editorial hero section, featured best-selling objects, discipline links, cloud architecture summary, and footer.
- **Product Catalogue**: 8 curated seed items across 5 categories (`Lighting`, `Audio`, `Tableware`, `Carry`, `Objects`) with live search, category filter tabs, and sort controls (`Featured`, `Newest`, `Price: Low/High`).
- **Product Details (PDP)**: Image gallery, SKU, category, stock availability, full description, technical specification table, quantity selector, Add to Bag action, and related objects.
- **Shopping Bag**: Slide-over drawer with quantity steppers, item removal, free shipping threshold progress bar ($150), subtotal/shipping/total calculation, and empty bag state.
- **Checkout**: Validated customer shipping form, itemized order summary, and three clearly marked **simulated** payment options (Cash on Delivery, Simulated Card Authorization, Simulated Bank Transfer). Server recalculates all totals and decrements inventory atomically.
- **Order Confirmation**: Unique generated reference (`KG-YYYYMMDD-XXXX`), full customer and payment summary, itemized receipt, and quick navigation.
- **Customer Account & Guest Lookup**: Customer registration/login using server-side salted `scrypt` password hashing, order history list, and guest order tracking by reference + email.
- **Admin Console**: Protected via server-verified admin authentication (with one-time first-run password setup or `ADMIN_PASSCODE` env override). Includes product CRUD, stock adjustments, image uploads (S3 or local fallback), order status management, and a live AWS Runtime Status tab.

---

## 6. Technologies Used

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite 8 | Modular SPA user interface |
| Styling | Tailwind CSS v4 | Responsive utility styling and design tokens |
| Icons | lucide-react | Accessible UI affordance icons |
| Backend | Node.js, Express 4 | REST API, validation, auth, static asset serving |
| Persistence | Atomic JSON store (`data/store.json`) | Zero-cost persistent storage for products, users, and orders |
| File Upload | Multer (memory storage) | Safe 5 MB image validation before S3 or local write |
| Cloud SDK | `@aws-sdk/client-s3`, `@aws-sdk/client-cloudwatch` | Real AWS S3 and CloudWatch integrations |
| Web Server | Nginx (on EC2) | Reverse proxy forwarding port 80 → port 3000 |
| Process Manager | `systemd` (on EC2) | Automatic restarts on reboot or crash |

---

## 7. AWS Services Selected & Justification

| AWS Service | Role in Project | Justification |
| --- | --- | --- |
| **Amazon EC2** | Virtual server hosting Node.js/Express backend, built React frontend, and Nginx | Required by CS439; gives full Linux server control, predictable sizing (`t3.micro`/`t2.micro`), and direct Nginx/systemd configuration. |
| **Amazon S3** | Object storage for product imagery uploaded from the Admin Console | Decouples media storage from EC2 disk space, offers high durability, supports controlled public reads, and works cleanly with IAM roles. |
| **Amazon CloudWatch** | Server CPU/memory/disk metrics, Nginx log collection, custom order metrics, and alarms | Enables proactive detection of high CPU load or failed health checks before customer checkout flows degrade. |
| **AWS IAM** | EC2 Instance Profile Role (`KestrelGoodsEC2Role`) | Eliminates static AWS access keys on disk by providing temporary rotated credentials scoped to S3 and CloudWatch only. |
| **Amazon VPC & Security Groups** | Virtual network, public subnet, Internet Gateway, route table, firewall rules | Isolates EC2 traffic so HTTP (80) is public while SSH (22) is restricted exclusively to the administrator's IP. |

---

## 8. AWS Architecture Diagram

```text
                       Internet Users & Admin
                                 |
                      HTTP :80 (HTTPS :443 opt.)
                      SSH  :22 (Admin IP /32 only)
                                 v
                  +-------------------------------+
                  |        Internet Gateway       |
                  +-------------------------------+
                                 |
   +-----------------------------v-----------------------------+
   | AWS VPC — Public Subnet (Route: 0.0.0.0/0 -> IGW)         |
   |  +-----------------------------------------------------+  |
   |  | Security Group: kestrel-goods-ec2-sg                |  |
   |  |   Inbound:  80/443 (0.0.0.0/0), 22 (AdminIP/32)     |  |
   |  |   Outbound: All (for S3, CloudWatch, OS updates)    |  |
   |  |                                                     |  |
   |  |  +-----------------------------------------------+  |  |
   |  |  | Amazon EC2 (Ubuntu 24.04, t3.micro/t2.micro)  |  |  |
   |  |  |   IAM Role: KestrelGoodsEC2Role               |  |  |
   |  |  |                                               |  |  |
   |  |  |   Nginx (:80) ---> Node/Express (:3000)       |  |  |
   |  |  |    (systemd)        - React dist/ SPA         |  |  |
   |  |  |                     - REST /api/* routes      |  |  |
   |  |  |                     - data/store.json         |  |  |
   |  |  |   CloudWatch Agent (optional mem/disk/logs)   |  |  |
   |  |  +---------------+-----------------+-------------+  |  |
   |  +------------------|-----------------|----------------+  |
   +---------------------|-----------------|-------------------+
                         |                 |
         S3 Put/Get/Del  |                 | PutMetricData & Logs
         (IAM role auth) v                 v
             +-------------------+   +-----------------------+
             |     Amazon S3     |   |   Amazon CloudWatch   |
             |  products/* media |   |  - EC2 CPU & Status   |
             |  (read-only pub)  |   |  - Custom OrderPlaced |
             +-------------------+   |  - Dashboard & Alarms |
                                     +-----------------------+
```

---

## 9. Implementation Details

### Backend (`server.ts` & `server/`)
- `server/seedData.ts`: Initial 8-product catalog and shipping constants ($150 free threshold, $12 flat fee).
- `server/security.ts`: Salted `scrypt` password hashing, constant-time comparisons, input validation, order total calculation, URL scheme validation, S3 key sanitization, and path-traversal guard (`path.resolve` + `path.sep` check).
- `server/store.ts`: Atomic write-via-rename JSON persistence (`data/store.json`) and in-memory bearer session map with 12-hour TTL.
- `server/aws/s3.ts`: Real `@aws-sdk/client-s3` implementation (`PutObjectCommand`, `DeleteObjectCommand`, `HeadBucketCommand`). Automatically falls back to `/api/uploads/` when `S3_BUCKET_NAME` is unset during local development.
- `server/aws/cloudwatch.ts`: Real `@aws-sdk/client-cloudwatch` custom metric emitter (`OrderPlaced`, `OrderValueUSD`) under namespace `CS439/KestrelGoods` when `CLOUDWATCH_ENABLED=true`.

### Security Highlights
- Zero hardcoded AWS keys or application secrets.
- Server-side price verification and atomic inventory deduction prevent client-side checkout tampering.
- Duplicate `productId` entries in checkout requests are aggregated before checking inventory.
- `.gitignore` excludes `.env*` (keeping `.env.example`), `*.pem`, `*.key`, `*.ppk`, and runtime `data/`.
- Security response headers set: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`.

---

## 10. EC2 Deployment Process

Complete reproducible commands and templates are stored under `deployment/`:
- `deployment/EC2_DEPLOYMENT.md` — Step-by-step Ubuntu 24.04 setup guide.
- `deployment/nginx.conf` — Reverse proxy configuration forwarding port 80 to `127.0.0.1:3000`.
- `deployment/deploy.sh` — Automates `npm ci`, `npm run build`, `systemd` unit installation, Nginx enablement, and `/api/health` check.
- `deployment/.env.example` — Production environment variable template (no real secrets).

> **Deployment Status Placeholder**: Insert your actual EC2 Instance ID (`i-...`), Public IPv4 (`...`), and verification output **after** running `deployment/deploy.sh` on your AWS account.

---

## 11. Amazon S3 Integration

- **Upload Flow**: Admin selects a JPEG/PNG/WebP file (≤ 5 MB) → `POST /api/admin/upload` (admin-authenticated) → `multer` validates MIME type in memory → `server/aws/s3.ts` generates a sanitized unique key under `products/` → sends `PutObjectCommand` to S3 using the EC2 IAM Role → returns public object URL → URL saved on the product record.
- **Retrieval Flow**: Frontend renders `<img src={product.imageUrl} referrerPolicy="no-referrer" />` inside `ProductVisual.tsx`. If an image URL fails to load or is missing, a graceful styled fallback container displays instead of a broken image icon.
- **Security**: Bucket is never publicly writable; `deployment/s3-bucket-policy.example.json` grants read-only `s3:GetObject` strictly on `products/*`.

---

## 12. Amazon CloudWatch Monitoring

- **Infrastructure Metrics**: EC2 `CPUUtilization`, `NetworkIn`, `NetworkOut`, and `StatusCheckFailed`.
- **Extended Agent Metrics** (`deployment/cloudwatch-agent-config.json`): `mem_used_percent`, `disk used_percent`, and Nginx access/error log streaming.
- **Custom Application Metrics**: `OrderPlaced` (Count) and `OrderValueUSD` (None) in namespace `CS439/KestrelGoods`.
- **Recommended Alarm**: `CPUUtilization > 70%` for 2 consecutive 5-minute datapoints sending an SNS email notification.
- **Dashboard Name**: `KestrelGoods-EC2-Monitor`.

---

## 13. Testing Summary

Automated unit tests and build checks are recorded in `TESTING_REPORT.md`. Live AWS end-to-end tests (EC2 public URL reachability, S3 live bucket upload, CloudWatch dashboard/alarm screenshots) must be executed after provisioning resources in your AWS account.

---

## 14. Cost Management & Cleanup

- Choose `t3.micro` or `t2.micro` EC2 instance (verify current AWS Free Tier eligibility in your account and region).
- Avoid paid extras not required for the assignment (NAT Gateway, Multi-AZ RDS, unused Elastic IPs).
- Configure an **AWS Budgets** notification (e.g., $5/month alert at 80% and 100%).
- **Cleanup Checklist After Grading**:
  1. Empty and delete the S3 bucket.
  2. Terminate the EC2 instance and confirm attached EBS volume deletion.
  3. Delete CloudWatch alarms, custom dashboards, log groups, and SNS topics created for this assignment.

---

## 15. Screenshots Placeholders

Replace each placeholder below with genuine screenshots captured from your deployed AWS account and live website:

1. `[Screenshot 1: Kestrel Goods Homepage loaded via EC2 Public IP]`
2. `[Screenshot 2: Product Catalogue with search and category filtering]`
3. `[Screenshot 3: Product Detail Page and Shopping Bag Drawer]`
4. `[Screenshot 4: Checkout Form and Order Confirmation Receipt]`
5. `[Screenshot 5: Admin Console — Products, Orders & AWS Status Tab]`
6. `[Screenshot 6: AWS Console — Running EC2 Instance & Security Group Rules]`
7. `[Screenshot 7: AWS Console — S3 Bucket showing uploaded product image under products/]`
8. `[Screenshot 8: AWS Console — CloudWatch Dashboard & CPU Alarm configuration]`
9. `[Screenshot 9: AWS Console — Billing Dashboard / AWS Budget alert]`

---

## 16. Conclusion

Kestrel Goods demonstrates a clean, secure, end-to-end e-commerce web application purposefully architected for AWS EC2, S3, and CloudWatch. By separating compute hosting (EC2), durable media storage (S3), and observability (CloudWatch) behind least-privilege IAM roles and strict security defaults, the project fulfills the academic objectives of CS439 Assignment No. 2 while remaining economical and straightforward to deploy, demonstrate, and tear down.
