# Amazon EC2 Deployment Guide — Kestrel Goods (Ubuntu 24.04 LTS)

This guide explains how to deploy **Kestrel Goods** to an Amazon EC2 instance using Nginx as a reverse proxy, `systemd` for automatic restarts, an IAM Instance Profile role for Amazon S3 and CloudWatch, and cost-efficient Free Tier-eligible resources where available.

> **Honesty Note**: No EC2 instance has been provisioned automatically from this workspace. Follow these steps on your own AWS account and verify current Free Tier eligibility and regional pricing before launching resources.

---

## 1. Prerequisites & Recommended AWS Setup

1. **AWS Region**: Select a region close to your users (e.g., `us-east-1`).
2. **VPC & Networking**:
   - Use a dedicated VPC or the default VPC with a **Public Subnet**.
   - Confirm an **Internet Gateway (IGW)** is attached to the VPC.
   - Confirm the subnet **Route Table** routes `0.0.0.0/0` to the Internet Gateway.
3. **Security Group** (`kestrel-goods-ec2-sg`):
   - **Inbound TCP 80** (`HTTP`) — Source `0.0.0.0/0` (public website access).
   - **Inbound TCP 443** (`HTTPS`) — Source `0.0.0.0/0` (when TLS/domain is enabled).
   - **Inbound TCP 22** (`SSH`) — Source **`YOUR_PUBLIC_IP/32`** only (never leave SSH open to `0.0.0.0/0`).
   - **Outbound**: Allow all outbound traffic (`0.0.0.0/0`) so EC2 can reach package repos, S3, and CloudWatch APIs.
4. **EC2 Instance**:
   - AMI: **Ubuntu Server 24.04 LTS (64-bit x86)**
   - Instance type: `t3.micro` or `t2.micro` (check current AWS Free Tier eligibility in your account/region).
   - Storage: 15–20 GB `gp3` EBS root volume.
   - Key pair: Create and store your `.pem` file securely outside Git.
5. **IAM Role (`KestrelGoodsEC2Role`)**:
   - Trusted entity: AWS Service → EC2.
   - Attach a least-privilege inline policy based on `deployment/iam-ec2-policy.example.json` (replace `<YOUR_BUCKET_NAME>` and `<YOUR_ACCOUNT_ID>`).
   - Attach `CloudWatchAgentServerPolicy` if installing the CloudWatch Agent.
   - Assign this IAM Role to the EC2 instance so **no AWS access keys** are stored on disk.

---

## 2. Create & Configure the Amazon S3 Bucket

1. Open **Amazon S3 → Create bucket**.
2. Choose a globally unique bucket name, e.g., `kestrel-goods-media-<student-id>`.
3. Region: match your EC2 region (e.g., `us-east-1`).
4. **Block Public Access**:
   - Keep **Block public access to buckets and objects granted through new/any ACLs** ON.
   - Keep **Block public and cross-account access through public bucket policies** ON if using CloudFront OAC (recommended), OR uncheck only public bucket policy blocking if applying the read-only `products/*` policy in `deployment/s3-bucket-policy.example.json`.
   - **Never** make the bucket publicly writable.
5. Upload existing images from `src/assets/images/` under prefix `products/` if migrating bundled images, or upload new product images directly through the Admin Console once live.

---

## 3. Connect to EC2 & Deploy

Restrict key permissions and connect via SSH:

```bash
chmod 400 /path/to/your-key.pem
ssh -i /path/to/your-key.pem ubuntu@<EC2_PUBLIC_IP>
```

Install Node.js 22 LTS, Nginx, and Git:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx git
node -v && npm -v
```

Clone your repository into `/var/www/kestrel-goods` and configure `.env`:

```bash
sudo mkdir -p /var/www/kestrel-goods
sudo chown -R $USER:$USER /var/www/kestrel-goods
git clone <YOUR_REPO_URL> /var/www/kestrel-goods
cd /var/www/kestrel-goods

cp deployment/.env.example .env
nano .env
```

Set at minimum:

```env
PORT=3000
NODE_ENV=production
APP_URL="http://<EC2_PUBLIC_IP>"
ADMIN_PASSCODE="<STRONG_UNIQUE_PASSWORD>"
AWS_REGION="us-east-1"
S3_BUCKET_NAME="<YOUR_BUCKET_NAME>"
CLOUDWATCH_ENABLED="true"
CLOUDWATCH_NAMESPACE="CS439/KestrelGoods"
```

Run the deployment script (installs deps, builds frontend & server bundle, installs Nginx config, creates `systemd` service, and checks `/api/health`):

```bash
chmod +x deployment/deploy.sh
./deployment/deploy.sh
```

---

## 4. Verify Public Deployment

```bash
# Check systemd service status and logs
sudo systemctl status kestrel-goods
sudo journalctl -u kestrel-goods -n 50 --no-pager

# Check Nginx status and logs
sudo nginx -t
sudo tail -n 20 /var/log/nginx/kestrel_access.log

# Check local health endpoint
curl -s http://127.0.0.1:3000/api/health
```

Open `http://<EC2_PUBLIC_IP>` in a browser and verify:
- Homepage loads with all product images.
- Product search, filtering, detail page, cart, checkout, and order confirmation work.
- Admin Console → **AWS Status** displays `mode: "s3"` and `connectivity: "verified"`.
- Uploading a new product image in Admin stores it inside S3 under `products/`.

---

## 5. Configure Amazon CloudWatch Monitoring

1. **Default EC2 Metrics**: In **CloudWatch → Metrics → EC2 → Per-Instance Metrics**, inspect `CPUUtilization`, `NetworkIn`, `NetworkOut`, and `StatusCheckFailed`.
2. **Optional CloudWatch Agent** (memory & disk utilization):
   - Copy `deployment/cloudwatch-agent-config.json` to `/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json`.
   - Start agent:
     ```bash
     sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
       -a fetch-config -m ec2 -s \
       -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json
     ```
3. **Create a CloudWatch Dashboard** (`KestrelGoods-EC2-Monitor`):
   - Widget 1: EC2 `CPUUtilization` (Line chart, 5 min period).
   - Widget 2: Custom `CWAgent` `mem_used_percent` and `disk_used_percent`.
   - Widget 3: Custom `CS439/KestrelGoods` `OrderPlaced` (Sum) and `OrderValueUSD` (Sum).
   - Widget 4: EC2 `NetworkIn` / `NetworkOut`.
4. **Create a Meaningful Alarm**:
   - Metric: `EC2 > CPUUtilization > Average`
   - Condition: `Greater > 70%` for `2 consecutive datapoints` of `5 minutes`.
   - Notification: Send to an Amazon SNS topic subscribed to your university email.
   - Optional second alarm: `StatusCheckFailed >= 1` for 1 period of 5 minutes.

---

## 6. Cost Optimization & Cleanup After Evaluation

1. Configure an **AWS Budget** alert (e.g., USD $5.00 monthly threshold at 80% and 100% forecasted/actual spend).
2. Avoid leaving unneeded services running (no NAT Gateway, no RDS unless required, no idle Elastic IPs).
3. After assignment grading and viva:
   - Empty and delete the S3 bucket (if no longer needed).
   - Terminate the EC2 instance (or stop it if preserving temporarily — note EBS volume storage continues to bill small amounts while stopped).
   - Delete unused EBS volumes, snapshots, SNS topics, CloudWatch alarms, and dashboards.
