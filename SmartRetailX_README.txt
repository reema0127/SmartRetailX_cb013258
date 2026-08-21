# SmartRetailX

## Cloud-Native Distributed Retail Platform

SmartRetailX is a cloud-native distributed retail platform implemented
using microservices, containerisation, Kubernetes, AWS managed services,
REST APIs and event-driven communication.

------------------------------------------------------------------------

## 1. Architectural Overview & Highlights

-   **Microservices:** Product, Order, Payment, User, Inventory and
    Notification services.
-   **Containerisation:** Docker, Amazon ECR and Amazon EKS.
-   **Event-driven processing:** Amazon EventBridge and Amazon SQS.
-   **Hybrid data stores:** Amazon Aurora and DynamoDB, including
    DynamoDB Global Tables for cross-region data durability.
-   **Application delivery:** CloudFront, API Gateway, VPC Link and
    Application Load Balancer.
-   **Resilience:** Retry handling, dead-letter queues and
    circuit-breaker patterns.
-   **Infrastructure as Code:** Terraform.
-   **Security:** Amazon Cognito, JWT, RBAC, IAM, Secrets Manager,
    private networking and TLS.
-   **Observability:** CloudWatch, AWS X-Ray, Kubernetes logging and k6
    performance testing.

### Deployment flow

``` text
Application Source Code
        ↓
    Docker Image
        ↓
   Amazon ECR
        ↓
    Amazon EKS
        ↓
 Kubernetes Pods
        ↓
 Microservices
```

### Event-driven flow

``` text
Order Service → EventBridge → SQS → Inventory / Notification
```

------------------------------------------------------------------------

## 2. Live Production Hosted Endpoints

### Production Cloud & Edge

  ---------------------------------------------------------------------------------------------
  Resource                            Endpoint
  ----------------------------------- ---------------------------------------------------------
  Production CloudFront Web           https://d3f9d075q2bbyi.cloudfront.net
  Application                         

  API Gateway CloudFront Distribution https://d2ffevlcif0lam.cloudfront.net

  HTTP API Gateway Origin             https://dikjqb51tb.execute-api.ap-south-1.amazonaws.com
  ---------------------------------------------------------------------------------------------

### Backend Microservices Ingress

  ----------------------------------------------------------------------------------------------------------------
  Resource                            Endpoint
  ----------------------------------- ----------------------------------------------------------------------------
  Application Load Balancer (ALB)     http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com

  EKS Ingress Controller ALB          http://k8s-smartretailx-576b2e2fd1-1136982182.ap-south-1.elb.amazonaws.com
  ----------------------------------------------------------------------------------------------------------------

------------------------------------------------------------------------

## 3. Interactive OpenAPI / Swagger Documentation

  ----------------------------------------------------------------------------------------------------------------------------------
  Service                             Swagger UI
  ----------------------------------- ----------------------------------------------------------------------------------------------
  Unified API Documentation           http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs

  Product Catalogue Service           http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/products

  Order Processing Service            http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/orders

  Payment Processing Service          http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/payments

  User & Authentication Service       http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/users

  Notification & Alerts Service       http://smartretailx-alb-production-594568212.ap-south-1.elb.amazonaws.com/docs/notifications
  ----------------------------------------------------------------------------------------------------------------------------------

------------------------------------------------------------------------

## 4. Multi-Role RBAC Specification

  -----------------------------------------------------------------------
  Role                                Main Capabilities
  ----------------------------------- -----------------------------------
  **Customer**                        Browse products, place orders and
                                      view order status

  **Staff**                           Manage orders, store operations and
                                      inventory

  **Driver**                          View assigned deliveries and update
                                      delivery status

  **Admin**                           Manage products, orders, users and
                                      administrative functions
  -----------------------------------------------------------------------

Authentication uses Amazon Cognito and JWT-based access control.

> Demo passwords and sensitive credentials are not committed to this
> repository.

------------------------------------------------------------------------

## 5. Repository Structure

``` text
SmartRetailX/
├── backend/
├── frontend/
├── k8s/
├── services/
├── terraform/
├── performance-reports/
├── docker-compose.yml
└── README.md
```

  Directory                Purpose
  ------------------------ -------------------------------------------------
  `backend/`               Backend application and supporting components
  `frontend/`              Vite/React frontend application
  `k8s/`                   Kubernetes deployment and service configuration
  `services/`              Microservice implementations
  `terraform/`             AWS infrastructure as code
  `performance-reports/`   Generated k6 performance reports

------------------------------------------------------------------------

## 6. Quickstart & Local Development

### Start the local ecosystem

``` bash
docker-compose up -d --build
```

The configured local environment can include LocalStack, MySQL, Kafka,
Grafana, Loki and the SmartRetailX microservices.

### Start the frontend

``` bash
npm run dev
```

Frontend:

``` text
http://localhost:5173/
```

### Local service endpoints

  Service                       Endpoint
  ----------------------------- ------------------------
  Frontend SPA                  http://localhost:5173/
  Product Service               http://localhost:3000
  Order Service                 http://localhost:8000
  Notification Service          http://localhost:9000
  WebSocket Real-Time Gateway   http://localhost:9001

------------------------------------------------------------------------

## 7. Performance Benchmarks

Performance and scalability were evaluated using k6.

  Test               Result
  ------------------ ---------------------------------------
  Baseline -- 1 VU   Performance baseline established
  10--100 VUs        0% validation failures
  50 VUs             p95 response time: 126.99 ms
  10--100 VUs        Peak measured throughput: 91.94 req/s
  200 VUs            22,073 requests
  200 VUs            182.29 req/s
  200 VUs            99.98% check success
  200 VUs            4 failed checks

### Performance report files

``` text
performance-reports/
├── 01-end-to-end-load.html
├── 02-api-response-1vu.html
├── 03-concurrent-10vu.html
├── 04-concurrent-25vu.html
├── 05-concurrent-50vu.html
├── 06-concurrent-75vu.html
├── 07-concurrent-100vu.html
└── 08-stress-200vu.html
```

------------------------------------------------------------------------

## 8. Security & GDPR Privacy Compliance

### Authentication and authorisation

-   Amazon Cognito authentication.
-   JWT-based API access.
-   Role-Based Access Control.
-   Protected endpoints reject unauthorised requests.

### Infrastructure security

-   Private networking for protected components.
-   Security Groups for network restriction.
-   IAM permissions.
-   AWS Secrets Manager for sensitive configuration.
-   TLS-secured communication.
-   AWS WAF protection.

### Privacy and compliance considerations

The architecture considers GDPR and PCI-DSS principles through
encryption, restricted access, secrets management, authentication,
authorisation, monitoring and protection of sensitive information.

------------------------------------------------------------------------

## 9. Infrastructure as Code

Terraform provisions and manages the AWS infrastructure, including:

-   VPC and networking
-   EKS
-   Application Load Balancer
-   Aurora
-   DynamoDB
-   S3
-   CloudFront
-   API Gateway
-   Lambda
-   EventBridge
-   SQS
-   SNS
-   Cognito
-   Secrets Manager
-   CloudWatch

------------------------------------------------------------------------

## 10. Event-Driven Processing

``` text
Order Service
      ↓
 EventBridge
      ↓
     SQS
      ↓
 ┌────┴───────────┐
 ↓                ↓
Inventory      Notification
Service          Service
```

The event-driven architecture provides service decoupling, asynchronous
processing, queue-based buffering, retry handling and dead-letter queue
support.

------------------------------------------------------------------------

## 11. Real-Time Client Updates

The deployed application supports client-facing real-time order-status
updates. Order-status changes can be reflected on the client without
requiring a manual page refresh.

Local development includes a dedicated real-time gateway:

``` text
http://localhost:9001
```

------------------------------------------------------------------------

## 12. Observability & Testing Resources

  Tool                   Endpoint / Resource
  ---------------------- ----------------------------
  Grafana                http://localhost:3001
  Prometheus             http://localhost:9090
  Jaeger                 http://localhost:16686
  CloudWatch Dashboard   `SmartRetailX-Performance`
  AWS Region             `ap-south-1`

The project includes functional, API, integration, end-to-end, security,
load and stress testing.

------------------------------------------------------------------------

## 13. Project Evaluation

The implementation demonstrates:

-   Cloud-native distributed architecture
-   Six independent microservices
-   Docker and EKS deployment
-   Versioned REST APIs
-   Event-driven communication
-   Managed AWS data services
-   Authentication and RBAC
-   Terraform infrastructure automation
-   Real-time client updates
-   Performance and scalability evaluation
-   Monitoring and distributed tracing

The prototype also identifies limitations including the short duration
of the highest-load test and the absence of full multi-region compute
failover.

------------------------------------------------------------------------

## 14. Assessment Resources

The repository provides the source structure, hosted endpoints, API
documentation, performance reports and implementation resources needed
to inspect and evaluate SmartRetailX.

For detailed architectural justification, implementation decisions,
testing methodology, results and critical evaluation, refer to the
accompanying academic report.
