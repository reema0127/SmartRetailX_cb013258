# SmartRetailX Dissertation Performance Graphs & Benchmark Reference

This document provides a comprehensive mapping of the generated academic charts to their corresponding dissertation sections, the exact underlying k6 empirical data, formal academic captions, and an analysis of existing test reports.

---

## Directory Location & File Index
All publication-ready charts are available in high-resolution raster (300 DPI PNG) and scalable vector format (SVG) at:
`C:\Users\reema\Desktop\SmartRetailX\performance-graphs\`

| Figure Filename | Format | Description |
| :--- | :--- | :--- |
| `api-response-time.png` / `.svg` | Raster & Vector | Single-user baseline latency distribution (Average, Median, p90, p95, Maximum) |
| `concurrent-users-vs-p95.png` / `.svg` | Raster & Vector | 95th Percentile latency curve across 10, 25, 50, 75, and 100 concurrent VUs |
| `concurrent-users-vs-failure-rate.png` / `.svg` | Raster & Vector | Request failure rate flatline (0.00%) across all concurrent user tiers |
| `stress-test-performance.png` / `.svg` | Raster & Vector | Stress test latency under 200 VUs with explicit, honest 100% failure rate annotations |

---

## 1. Graph 1: API Response-Time Performance

* **Dissertation Subsection**: Section 5.x / 6.x — *Baseline API Latency & Single-User Benchmark Evaluation*
* **Source Test Script**: `k8s/api-response-test.js`
* **Target Endpoint**: `GET /api/v1/products/test-001` (Kubernetes Application Load Balancer)
* **Execution Parameters**: 1 VU, 60 seconds duration, 55 total HTTP requests.

### Plotted Empirical Data (Verified)
| Metric Identifier | Value (ms) |
| :--- | :--- |
| **Average Latency** | `96.23 ms` |
| **Median ($p_{50}$)** | `77.62 ms` |
| **90th Percentile ($p_{90}$)** | `160.00 ms` |
| **95th Percentile ($p_{95}$)** | `228.16 ms` |
| **Maximum Latency** | `303.45 ms` |
| *HTTP Failure Rate* | `0.00% (0 / 55 failed)` |
| *Checks Passed* | `100.00% (55 / 55 passed)` |

### Suggested Dissertation Figure Caption
> **Figure 5.1**: *Baseline API Response-Time Latency Metrics for `GET /api/v1/products/test-001` under Single-User Workload (1 VU, 1-minute execution duration, N=55 requests). The chart illustrates a steady-state median latency of 77.62 ms and a 95th percentile latency of 228.16 ms with a 100% check success rate.*

---

## 2. Graph 2: Concurrent User Load vs. 95th Percentile Response Time

* **Dissertation Subsection**: Section 5.x / 6.x — *Horizontal Scalability & Multi-Concurrency Performance Scaling*
* **Source Test Script**: `k8s/concurrent-test.js`
* **Target Endpoint**: `GET /api/v1/products/test-001`
* **Execution Parameters**: Multi-tier stepped load testing (10, 25, 50, 75, 100 VUs; 2 minutes per tier).

### Plotted Empirical Data (Verified)
| Concurrent VUs | Total Requests | 95th Percentile Latency ($p_{95}$) | Failure Rate |
| :---: | :---: | :---: | :---: |
| **10 VUs** | 1,090 | `264.85 ms` | 0.00% |
| **25 VUs** | 2,750 | `168.14 ms` | 0.00% |
| **50 VUs** | 5,550 | `123.37 ms` | 0.00% |
| **75 VUs** | 8,288 | `131.81 ms` | 0.00% |
| **100 VUs** | 11,131 | `108.94 ms` | 0.00% |

### Suggested Dissertation Figure Caption
> **Figure 5.2**: *95th Percentile Response Time ($p_{95}$) as a Function of Concurrent Virtual User Load (10 to 100 VUs, N=28,809 total requests). Latency decreases and stabilizes as connection pooling warms up and Kubernetes autoscaling maintains sub-150 ms tail latency across high concurrency tiers.*

---

## 3. Graph 3: Concurrent User Load vs. Request Failure Rate

* **Dissertation Subsection**: Section 5.x / 6.x — *System Reliability, Fault Tolerance & SLA Compliance*
* **Source Test Script**: `k8s/concurrent-test.js`
* **Target Endpoint**: `GET /api/v1/products/test-001`
* **Execution Parameters**: 10 to 100 VUs stepped concurrency.

### Plotted Empirical Data (Verified)
| Concurrent VUs | Total Requests | Successful Requests | Failed Requests | Failure Rate (%) |
| :---: | :---: | :---: | :---: | :---: |
| **10 VUs** | 1,090 | 1,090 | 0 | `0.00%` |
| **25 VUs** | 2,750 | 2,750 | 0 | `0.00%` |
| **50 VUs** | 5,550 | 5,550 | 0 | `0.00%` |
| **75 VUs** | 8,288 | 8,288 | 0 | `0.00%` |
| **100 VUs** | 11,131 | 11,131 | 0 | `0.00%` |

### Suggested Dissertation Figure Caption
> **Figure 5.3**: *HTTP Request Failure Rate (%) across Concurrency Tiers (10 to 100 VUs). The system maintained a 0.00% failure rate across all 28,809 evaluated transactions, demonstrating zero dropped requests under standard and elevated traffic conditions.*

---

## 4. Graph 4: Stress Test Performance at 200 Virtual Users (Failed Test Analysis)

* **Dissertation Subsection**: Section 5.x / 6.x — *System Saturation Limits & API Gateway Stress Analysis*
* **Source Test Script**: `k8s/load-test.js`
* **Target Endpoint**: `https://q9twuzo0b3.execute-api.ap-south-1.amazonaws.com/products`
* **Execution Parameters**: Ramp-up to 50 VUs (1m), spike to 200 VUs (3m), ramp-down (1m).
* **Overall Outcome**: **TEST FAILED (100% Request Failure Rate)**.

### Plotted Empirical Data (Verified)
| Metric Identifier | Value | Significance / Academic Note |
| :--- | :--- | :--- |
| **Peak Concurrency** | `200 VUs` | Stress test target load |
| **Total Requests** | `28,102` | Volume processed by API Gateway |
| **Throughput** | `93.58 RPS` | Request processing rate |
| **Average Response Time** | `67.48 ms` | Reflects fast rejection / gateway error latency |
| **95th Percentile ($p_{95}$)** | `78.80 ms` | Near-uniform rejection duration |
| **Maximum Response Time** | `399.38 ms` | Peak socket / gateway timeout |
| **HTTP Request Failure Rate** | `100.00%` | **28,102 / 28,102 requests failed** |
| **Checks Passed / Failed** | `0% Pass / 100% Fail` | No successful backend 200 OK responses |

### Suggested Dissertation Figure Caption
> **Figure 5.4**: *Latency Breakdown for 200-VU Stress Test on Amazon API Gateway (`/products`), Highlighting Test Failure (100% HTTP Failure Rate across N=28,102 requests). Note: The low average latency (67.48 ms) is attributable to immediate error/rejection responses returned by the gateway layer rather than successful application processing.*

---

## 5. Evaluation of Existing Reports (`performance-report.html`)

An inspection of `performance-report.html` (the bundled k6 dashboard export) was conducted to determine if any embedded graphs should replace the custom-generated dissertation charts:

1. **Scope Mismatch**: `performance-report.html` reflects a single 50-VU local/staging benchmark run executing 2,093 iterations (181.9 RPS, 185 ms $p_{95}$).
2. **Missing Multi-Point Curves**: It does not contain the multi-tier stepped concurrency data (10, 25, 50, 75, 100 VUs) required for Graphs 2 & 3, nor the single-user baseline distribution for Graph 1.
3. **Stress Test Segregation**: The 200-VU stress test against the live API Gateway is distinct and resulted in a 100% failure rate that is not reflected in the 50-VU dashboard report.

**Conclusion**: **None of the existing graphs in `performance-report.html` should replace the generated graphs.** The four newly generated figures precisely match each specific test scenario and provide publication-grade formatting, explicit failure transparency, and vector clarity for your dissertation.
