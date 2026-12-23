# Viva Preparation Guide — CS439 Cloud Computing Assignment No. 2

All answers below match the **actual Kestrel Goods architecture and codebase**.

---

### 1. What is cloud computing?
Cloud computing is the on-demand delivery of compute power, storage, networking, and monitoring services over the internet with pay-as-you-go pricing instead of buying and maintaining physical servers. In our project, we replace a local laptop server with AWS-managed virtual infrastructure (EC2, S3, and CloudWatch).

### 2. What is AWS?
Amazon Web Services (AWS) is a major cloud computing platform providing Infrastructure-as-a-Service (IaaS), Platform-as-a-Service (PaaS), and managed services globally across regions and availability zones. We use AWS EC2, S3, CloudWatch, IAM, and VPC.

### 3. What is Amazon EC2?
Amazon Elastic Compute Cloud (EC2) provides resizable virtual machines (instances) in the cloud. On our EC2 Ubuntu 24.04 instance, we run **Nginx** (listening on port 80) in front of our **Node.js/Express** server (listening on `127.0.0.1:3000`, serving both the REST API and the built React `dist/` bundle) managed by **`systemd`**.

### 4. Why did we choose EC2?
EC2 directly fulfills the assignment requirement for virtual server hosting, supports Free Tier-eligible sizing (`t3.micro` / `t2.micro` depending on account eligibility), gives full control over Nginx reverse proxy configuration and `systemd` process recovery, and lets us attach an IAM role for secure access to S3 and CloudWatch.

### 5. What is Amazon S3?
Amazon Simple Storage Service (S3) is a highly durable, scalable object storage service designed for storing unstructured files (like product photos) as objects inside buckets identified by keys.

### 6. How does S3 store product images in our project?
When an administrator uploads a JPEG, PNG, or WebP file (up to 5 MB) in the Admin Console, it hits `POST /api/admin/upload`. `multer` validates the MIME type in memory, and `server/aws/s3.ts` uses `@aws-sdk/client-s3` (`PutObjectCommand`) to store the object under a sanitized unique key like `products/<timestamp>-<random>-<name>.jpg`. The returned S3 URL is saved on the product record, and customers' browsers load the image directly from S3. If `S3_BUCKET_NAME` is not configured in local dev, it falls back safely to `/api/uploads/`.

### 7. What is Amazon CloudWatch?
Amazon CloudWatch is AWS's monitoring and observability service for collecting metrics, logs, dashboards, and alarms. In our project, CloudWatch tracks EC2 `CPUUtilization`, network traffic, and status checks; with the optional CloudWatch Agent (`deployment/cloudwatch-agent-config.json`), it also tracks memory, disk usage, and Nginx logs; and `server/aws/cloudwatch.ts` publishes custom metrics (`OrderPlaced`, `OrderValueUSD`) under `CS439/KestrelGoods`.

### 8. What is a VPC?
A Virtual Private Cloud (VPC) is a logically isolated virtual network dedicated to your AWS account where you launch resources like EC2 instances, configure IP address ranges, route tables, gateways, and firewalls.

### 9. What is a subnet?
A subnet is a segmented range of IP addresses inside a VPC located within a single Availability Zone. A **public subnet** has a route (`0.0.0.0/0`) pointing to an Internet Gateway so resources with public IP addresses (like our web server EC2 instance) can accept incoming HTTP requests.

### 10. What is a security group?
A security group is a stateful virtual firewall attached to an EC2 instance that controls allowed inbound and outbound traffic. Our `kestrel-goods-ec2-sg` allows inbound HTTP (`80`) and optional HTTPS (`443`) from `0.0.0.0/0`, restricts SSH (`22`) strictly to the administrator's IP (`/32`), and permits outbound traffic for AWS API calls and updates.

### 11. What is IAM?
AWS Identity and Access Management (IAM) controls authentication and fine-grained authorization to AWS services. Instead of storing static AWS access keys inside `.env` or Git, we attach an **IAM Role** (`KestrelGoodsEC2Role`) directly to the EC2 instance with a least-privilege policy (`deployment/iam-ec2-policy.example.json`) granting access only to our bucket's `products/*` prefix and `cloudwatch:PutMetricData` for our namespace.

### 12. What is the difference between public and private IP addresses?
- A **public IP** is globally routable on the internet so external users can access `http://<EC2_PUBLIC_IP>` (Nginx on port 80).
- A **private IP** is only routable inside the VPC network and is used for internal communication (or loopback `127.0.0.1:3000` between Nginx and Express).

### 13. How does the website communicate with EC2?
A browser sends an HTTP request to the EC2 instance's public IP on port 80. The Internet Gateway routes the request into the public subnet, the Security Group allows TCP 80, Nginx receives it and proxies the request locally to `http://127.0.0.1:3000`, and Express responds with either the built React app (`dist/index.html` & assets) or JSON data from `/api/*`.

### 14. How are cloud costs monitored and controlled?
We monitor spend via the AWS Billing Dashboard and **AWS Budgets** email alerts (e.g., $5/month threshold at 80% and 100%). We keep costs minimal by selecting Free Tier-eligible sizing (`t3.micro`/`t2.micro` where eligible), avoiding expensive services like NAT Gateways or Multi-AZ databases, and terminating EC2/emptying S3 after evaluation.

### 15. What happens when the EC2 instance stops?
When stopped, the EC2 instance shuts down and becomes unreachable publicly; its public IPv4 address changes on next start unless an Elastic IP is assigned. The root EBS volume persists our code and `data/store.json` (and S3 images remain completely unaffected in S3). Note that EBS storage continues incurring small charges while stopped; to eliminate charges entirely, terminate the instance after grading.

### 16. How does the application handle customer orders?
The frontend sends only `{ customer, items: [{ productId, quantity }], paymentMethod }` to `POST /api/orders`. The server validates all customer fields, merges duplicate product IDs, verifies sufficient inventory, looks up authoritative prices from `server/store.ts` (never trusting client-sent totals), atomically decrements product stock, computes subtotal/shipping/total, generates a unique reference (`KG-YYYYMMDD-XXXX`), persists the order to `data/store.json`, optionally publishes `OrderPlaced` and `OrderValueUSD` metrics to CloudWatch, and returns the confirmation receipt. Payment is explicitly simulated for academic safety.
