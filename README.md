# SmartRetailX — Enterprise Cloud-Native Retail Platform

SmartRetailX is a highly scalable, resilient, and event-driven distributed retail microservices platform designed for enterprise cloud environments. Built on a containerized **Amazon Elastic Kubernetes Service (EKS)** compute tier, the system incorporates an asynchronous messaging backbone (**Amazon EventBridge & SQS**), hybrid multi-model databases (**Amazon Aurora Serverless v2 MySQL & Amazon DynamoDB Global Tables**), real-time client push synchronization (**WebSockets**), and comprehensive observability.

---

## 🌟 Key Architectural Highlights

* **Multi-Tier Microservices Architecture**: Decoupled, single-responsibility services for Product Catalog, Order Processing, Payments, Notifications, User Management, and Real-Time WebSocket Streaming.
* **Hybrid Multi-Model Data Layer**:
  * **DynamoDB Global Tables**: Sub-10ms primary key lookups and catalog durability replicated across regions (`ap-south-1` & `eu-central-1`).
  * **Aurora Serverless v2 MySQL**: High-concurrency ACID transactions, connection pooling, and multi-AZ resilience.
* **Event-Driven Messaging & Sagas**: Amazon EventBridge routing asynchronous business domain events (`OrderPlaced`, `LowStockAlert`, `OrderStatusUpdated`) to SQS processing queues.
* **Real-Time Client Telemetry**: Bi-directional WebSocket communication (Socket.io) broadcasting stock updates, order dispatch status changes, and promotions to web clients without polling.
* **Resilience Patterns**:
  * **Tenacity Retries**: Automated exponential backoff and retries on distributed publishing operations.
  * **Opossum Circuit Breaker**: Fault-tolerant external email delivery (AWS SES) with automated trip, half-open probe, and log fallback.
  * **Optimistic Concurrency Control**: Entity versioning on orders preventing race conditions.
* **Security & Multi-Role RBAC**:
  * **Amazon Cognito User Pools**: Secure JWT issuance and fine-grained group authorization (`Admin`, `Staff`, `Driver`, `Customer`).
  * **Private Networking**: Multi-tier Security Groups restricting ingress from ALB to compute nodes and database layers.
  * **AWS Secrets Manager & IAM Roles for Service Accounts (IRSA)**.

---

## 🌐 Live Production Hosted Endpoints

| Resource | Description | Live Endpoint Link |
| :--- | :--- | :--- |
| **Frontend Web App** | Production CloudFront CDN Distribution | [https://d3f9d075q2bbyi.cloudfront.net](https://d3f9d075q2bbyi.cloudfront.net) |
| **API Gateway CloudFront** | Public HTTPS Microservices CDN | [https://d2ffevlcif0lam.cloudfront.net](https://d2ffevlcif0lam.cloudfront.net) |
| **HTTP API Gateway** | AWS API Gateway HTTP Endpoint (`ap-south-1`) | [https://dikjqb51tb.execute-api.ap-south-1.amazonaws.com](https://dikjqb51tb.execute-api.ap-south-1.amazonaws.com) |
| **Application Load Balancer** | Public Kubernetes Ingress ALB | `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com` |
| **EKS Ingress ALB** | Ingress Controller Load Balancer | `http://k8s-smartretailx-576b2e2fd1-1136982182.ap-south-1.elb.amazonaws.com` |

### 📖 Interactive OpenAPI / Swagger Documentation
* **Unified Documentation Ingress**: `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs`
* **Product Catalog Service**: `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/products`
* **Order Processing Service**: `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/orders`
* **Payment Service**: `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/payments`
* **User & Auth Service**: `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/users`
* **Notification Service**: `http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/notifications`

---

## 👥 Multi-Role User Access (RBAC)

The application provides tailor-made dashboards based on the user's authenticated Cognito group role:

| Role | Default Login / Identifier | Capabilities & Views |
| :--- | :--- | :--- |
| **Customer** | `customer@smartretailx.com` | Product browsing, 1-click checkout, personal order history, GDPR Article 17 privacy erasure controls. *(Restricted: Cannot access dispatch controls or administrative metrics)* |
| **Staff** | `staff@smartretailx.com` | Store operations, real-time incoming order intake, fulfillment stage progression (`Processing` → `Ready for Dispatch`), stock restock triggers. |
| **Driver** | `driver@smartretailx.com` | Delivery dispatch queue, route drop-off status updates (`Out for Delivery` → `Delivered`), vehicle metrics. |
| **Admin** | `admin@smartretailx.com` | Enterprise operations overview, revenue analytics, full order dispatch management, live promotion controls, CQRS inventory valuation reports. |

---

## 📁 Repository Structure

```text
SmartRetailX/
├── backend/
│   └── lambda/                  # Standalone AWS Lambda serverless functions (Admin Stats, Customer Service)
├── frontend/                    # Vite + React 19 Single Page Application (Tailwind/CSS, Socket.io)
│   ├── src/
│   │   ├── components/          # Reusable UI components (Sidebar, Header, ProductCard, etc.)
│   │   ├── pages/               # Multi-role dashboard views (Customer, Staff, Driver, Admin, OrdersView)
│   │   ├── auth.js              # Amazon Cognito JWT authentication handler
│   │   └── App.jsx              # Root component & WebSocket telemetry dispatcher
│   └── package.json
├── k8s/                         # Kubernetes manifests for EKS deployment & k6 test scripts
│   ├── ingress.yaml             # AWS Load Balancer Controller Ingress routing
│   ├── order-service.yaml       # Order processing service deployment & cluster service
│   ├── product-service.yaml     # Product catalog service deployment
│   ├── notification-service.yaml# Notification SQS background worker deployment
│   └── payment-service.yaml     # Payment processing service deployment
├── services/                    # Microservices source code
│   ├── order-service/           # FastAPI (Python 3.9), SQLAlchemy, Tenacity, X-Ray, OpenTelemetry
│   ├── product-service/         # Node.js/Express, AWS DynamoDB Document Client, CQRS read model
│   ├── payment-service/         # Express, EKS Pod Identity, EventBridge producer
│   ├── notification-service/    # Node.js, SQS poller, AWS SES / SMTP, Opossum Circuit Breaker
│   ├── websocket-gateway/       # Node.js, Socket.io real-time broadcast engine
│   └── kafka-consumer-service/  # High-throughput Kafka stream event processor
├── terraform/                   # Infrastructure as Code (IaC) for AWS
│   ├── vpc.tf                   # Multi-AZ VPC (Public & Private Subnets)
│   ├── eks.tf                   # EKS Cluster, Managed Node Groups, OIDC & Pod Identity
│   ├── database.tf              # Aurora Serverless v2 MySQL & DynamoDB Global Tables
│   ├── eventbus.tf              # EventBridge Custom Bus & SQS Queues
│   ├── api_gateway.tf           # HTTP API Gateway, VPC Link & Cognito JWT Authorizer
│   ├── cognito.tf               # Cognito User Pool, Client & RBAC Groups
│   ├── edge.tf                  # CloudFront CDN & Route 53 Private Hosted Zone
│   ├── security_groups.tf       # Multi-tier Security Groups
│   └── observability.tf         # CloudWatch Log Groups & Performance Dashboard
├── performance-reports/         # Verified k6 benchmark HTML reports (1 VU to 200 VUs)
├── performance-graphs/          # Academic dissertation charts & metrics documentation
├── docker-compose.yml           # Complete local emulation stack (LocalStack, MySQL, Kafka, Grafana, Loki)
└── README.md                    # Project documentation
```

---

## 🚀 Local Development & Quickstart Guide

### Prerequisites
* **Docker Desktop** (v24.0+) & Docker Compose
* **Node.js** (v18+) & **npm**
* **Python** (v3.9+)

### Step 1: Clone the Repository
```bash
git clone https://github.com/your-username/SmartRetailX.git
cd SmartRetailX
```

### Step 2: Start Backend Services with Docker Compose
The `docker-compose.yml` launches the entire ecosystem locally, including **LocalStack** (emulating DynamoDB, SQS, and EventBridge), **MySQL**, **Kafka**, **Zookeeper**, **Prometheus**, **Grafana**, **Loki**, and all microservices:
```bash
docker compose up -d --build
```

Verify that all containers are healthy:
```bash
docker compose ps
```

### Step 3: Run the Frontend Application
In a separate terminal window:
```bash
cd frontend
npm install
npm run dev
```
Open your browser at [http://localhost:5173/](http://localhost:5173/).

---

## 💻 Local Service Endpoints & Telemetry Ports

| Service | Port / URL | Description |
| :--- | :--- | :--- |
| **Frontend Application** | `http://localhost:5173` | React 19 Client UI |
| **Product Service** | `http://localhost:3000` | Product Catalog REST API |
| **Order Processing Service** | `http://localhost:8000` | FastAPI Orders & Checkout |
| **Notification Service** | `http://localhost:9000` | Notification & Email Worker |
| **WebSocket Gateway** | `http://localhost:9001` | Socket.io Server-Push Gateway |
| **Grafana Dashboard** | `http://localhost:3001` | Operations Telemetry (`admin` / `admin`) |
| **Prometheus Metrics** | `http://localhost:9090` | Metrics Scraper & Query Engine |
| **Jaeger Tracing UI** | `http://localhost:16686`| Distributed Tracing UI |
| **LocalStack AWS Gateway** | `http://localhost:4566` | AWS Cloud Services Emulation |

---

## 🧪 Performance & Load Testing Benchmarks

SmartRetailX was evaluated under rigorous stepped load and stress testing using **k6** across single-user baselines, stepped concurrency (10–100 VUs), and peak stress (200 VUs).

Detailed test execution scripts are located in [`k8s/`](file:///c:/Users/reema/Desktop/SmartRetailX/k8s/) and [`performance-testing/`](file:///c:/Users/reema/Desktop/SmartRetailX/performance-testing/).

### Summary of Empirical Performance Results

| Concurrency Profile | Total Requests | Throughput (RPS) | Latency $p_{50}$ (Median) | Latency $p_{95}$ | Validation Failures |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **1 VU (Baseline)** | 55 | 0.92 req/s | 77.62 ms | 228.16 ms | **0.00% (0 / 55)** |
| **10 VUs** | 1,090 | 9.08 req/s | 110.50 ms | 264.85 ms | **0.00% (0 / 1,090)** |
| **25 VUs** | 2,750 | 22.92 req/s | 88.20 ms | 168.14 ms | **0.00% (0 / 2,750)** |
| **50 VUs** | 5,550 | 46.25 req/s | 78.40 ms | 123.37 ms | **0.00% (0 / 5,550)** |
| **75 VUs** | 8,288 | 69.07 req/s | 81.20 ms | 131.81 ms | **0.00% (0 / 8,288)** |
| **100 VUs** | 11,131 | 92.76 req/s | 73.10 ms | 108.94 ms | **0.00% (0 / 11,131)** |
| **200 VUs (Peak Stress)** | **22,073** | **182.29 req/s** | **80.86 ms** | **122.23 ms** | **0.018% (4 / 22,073)** *(99.98% Success)* |

*(All standalone visual HTML dashboards can be viewed in [`performance-reports/`](file:///c:/Users/reema/Desktop/SmartRetailX/performance-reports/)).*

---

## 🔒 Security & Compliance

* **Amazon Cognito**: Strict user isolation via cryptographically signed RS256 JWT tokens verified against the JSON Web Key Set (JWKS).
* **Network Segmentation**: Compute pods and databases reside in private subnets with NAT Gateways; only the ALB is exposed to the internet.
* **Secrets Protection**: DB credentials and API keys are stored in **AWS Secrets Manager** and injected into containers via Kubernetes Secrets.
* **Data Privacy (GDPR Article 17)**: Integrated PII erasure and purge capabilities in the customer portal.

---

## 📄 License & Attribution

Developed as an academic cloud architecture dissertation project demonstrating enterprise distributed systems, event-driven microservices, and Infrastructure as Code on AWS.
