# CS439 Assignment No. 2 — Compliance Checklist

Status legend:
- **Complete (Code/Docs)**: Implemented and verified inside this repository.
- **Pending AWS Account Action**: Configuration templates and code are ready; requires running on your own AWS account with your credentials.

| Requirement | Status | Location / Evidence |
| --- | --- | --- |
| Existing project audited before changes | Complete (Code/Docs) | `PROJECT_AUDIT.md` |
| Modern responsive homepage, nav, hero, featured, categories, footer | Complete (Code/Docs) | `src/App.tsx` |
| Product catalogue (≥ 3 products; 8 implemented) with search, filter, sort | Complete (Code/Docs) | `server/seedData.ts`, `src/App.tsx` |
| Product detail view (gallery, specs, qty, Add to Bag, related) | Complete (Code/Docs) | `src/components/ProductDetailView.tsx` |
| Shopping bag (add, remove, qty steppers, subtotal, total, empty state) | Complete (Code/Docs) | `src/components/CartDrawer.tsx` |
| Checkout (name, email, phone, address, simulated payment, validation) | Complete (Code/Docs) | `src/components/CheckoutView.tsx` |
| Order confirmation (generated reference, summary, continue shopping) | Complete (Code/Docs) | `src/components/OrderConfirmationView.tsx` |
| Customer account, login/register, order history & guest lookup | Complete (Code/Docs) | `src/components/AccountView.tsx` |
| Admin product CRUD, inventory, order status, live AWS status tab | Complete (Code/Docs) | `src/components/AdminView.tsx` |
| Real Amazon S3 SDK integration (IAM role, no hardcoded keys, fallback) | Complete (Code/Docs) | `server/aws/s3.ts` |
| Live S3 bucket creation & image upload test on AWS account | Pending AWS Account Action | Follow `deployment/EC2_DEPLOYMENT.md` §2 |
| EC2 deployment artifacts (`nginx.conf`, `deploy.sh`, `.env.example`, guide) | Complete (Code/Docs) | `deployment/` |
| Live EC2 public deployment & public IP verification | Pending AWS Account Action | Follow `deployment/EC2_DEPLOYMENT.md` §3–4 |
| CloudWatch SDK custom metrics + Agent config + alarm instructions | Complete (Code/Docs) | `server/aws/cloudwatch.ts`, `deployment/cloudwatch-agent-config.json` |
| Live CloudWatch dashboard, alarm, SNS notification screenshots | Pending AWS Account Action | Follow `deployment/EC2_DEPLOYMENT.md` §5 |
| Security & `.gitignore` hardening (keys, `.env*`, `data/`, scrypt, validation) | Complete (Code/Docs) | `.gitignore`, `server/security.ts`, `deployment/iam-ec2-policy.example.json` |
| Automated unit tests | Complete (Code/Docs) | `tests/ecommerce.test.ts` |
| Testing report | Complete (Code/Docs) | `TESTING_REPORT.md` |
| Cost optimization & cleanup documentation | Complete (Code/Docs) | `deployment/EC2_DEPLOYMENT.md` §6, `docs/CS439_CLOUD_COMPUTING_REPORT.md` §14 |
| University assignment report (with honest placeholders) | Complete (Code/Docs) | `docs/CS439_CLOUD_COMPUTING_REPORT.md` |
| Viva preparation guide (16 Q&As) | Complete (Code/Docs) | `docs/VIVA_PREPARATION.md` |
