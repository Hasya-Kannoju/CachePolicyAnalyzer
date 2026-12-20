# CachePolicyAnalyzer
### A Simulation-Based Comparison of Cache Replacement Algorithms Under Breaking News Traffic

## Overview

CachePolicyAnalyzer is a simulation-based application designed to analyze and compare the performance of cache replacement algorithms under different news traffic patterns.

Modern news platforms experience highly unpredictable traffic. While normal traffic consists of requests distributed across various articles, breaking news events can cause sudden surges in requests for specific articles.

These unpredictable traffic patterns can significantly affect cache performance.

CachePolicyAnalyzer simulates such scenarios and evaluates three widely used cache replacement algorithms:

- **Least Recently Used (LRU)**
- **Least Frequently Used (LFU)**
- **First In, First Out (FIFO)**

By executing the same request workload across all three algorithms, the application provides a comparative analysis of their performance and identifies which algorithm performs best under different traffic conditions.

## Problem Statement

News platforms must efficiently handle changing user request patterns while maintaining fast content retrieval.

A cache with limited capacity cannot store every requested article. When the cache becomes full, a replacement algorithm must decide which existing article should be removed to accommodate a new one.

Different traffic patterns can influence the effectiveness of these replacement strategies.

For example:
- During normal traffic, requests may be distributed across several articles.
- During trending events, a particular article may receive repeated requests.
- During breaking news events, a sudden request spike may occur for a newly published article.
- During multiple trending events, several articles may compete for limited cache space.

The project addresses this problem by simulating these traffic patterns and evaluating how different cache replacement strategies respond.

## Objectives

- Simulate realistic news article request patterns.
- Analyze cache behavior under normal and high-demand traffic.
- Implement and compare LRU, LFU, and FIFO algorithms.
- Evaluate all algorithms using identical request sequences.
- Measure cache performance using standard performance metrics.
- Identify the most effective replacement strategy for each simulated scenario.
- Provide visual representations of cache operations and performance comparisons.

## Key Features

### 1. News-Based Workload Simulation

The application uses sample news articles and simulated user request sequences to represent different traffic conditions.

### 2. Multiple Simulation Scenarios

The system supports different traffic patterns:

| Scenario | Description |
|---|---|
| Normal Traffic | Requests are distributed across multiple news articles. |
| Trending News | One or more articles receive increased repeated requests. |
| Breaking News Spike | A sudden surge of requests occurs for a particular article. |
| Multiple Trending Topics | Multiple articles experience increased demand. |

### 3. Cache Replacement Algorithms

The system evaluates three cache replacement strategies:

**LRU (Least Recently Used)**

Replaces the article that has not been accessed for the longest period.

**LFU (Least Frequently Used)**

Replaces the article with the lowest access frequency.

**FIFO (First In, First Out)**

Replaces the article that has been in the cache for the longest time, regardless of its access frequency.

### 4. Cache Simulation Visualization

Visualizes cache operations during simulation, including:
- Cache hits and misses.
- Article insertion.
- Article access.
- Cache eviction.
- Changes in cache contents.

### 5. Performance Analysis

Each algorithm is evaluated using the following metrics:

| Metric | Description |
|---|---|
| Cache Hits | Number of requests successfully served from the cache. |
| Cache Misses | Number of requests that are not found in the cache. |
| Hit Ratio | Percentage of requests successfully served from the cache. |
| Miss Ratio | Percentage of requests that result in cache misses. |
| Eviction Count | Total number of articles removed from the cache. |
| Execution Time | Time taken by the algorithm to process the workload. |

### 6. Comparative Analysis

The application presents the results of LRU, LFU, and FIFO side by side to help users understand how their performance changes across different traffic scenarios.

It also identifies the best-performing algorithm based on the selected scenario and measured performance metrics.

## System Architecture

The application consists of three primary layers:

1. **Frontend Layer**
   - Provides the user interface (Lab, Simulator, Replay, Results, News desk).
   - Lets users choose a traffic pattern and settings, with a live preview of the traffic shape.
   - Replays every request side by side for LRU, LFU and FIFO, with play, pause, scrub and speed control.
   - Compares policies with cards, a sortable table, CSV export, a hit-rate timeline and a verdict.
   - Supports light and dark themes and works on mobile.

2. **Backend Layer**
   - Handles simulation requests and validates them against size limits.
   - Manages communication between the frontend and algorithm modules.
   - Serves news through a real LRU cache so hits and misses are genuine.
   - Keeps the most recent runs so a replay can be restored after a page reload.

3. **Algorithm Layer**
   - Implements LRU, LFU, and FIFO.
   - Processes the generated request sequences.
   - Maintains cache state.
   - Calculates performance metrics.

### Simulation Workflow

1. The user selects a news traffic scenario.
2. The system generates or retrieves the corresponding request workload.
3. The same request sequence is supplied to all three algorithms.
4. Each algorithm processes the requests independently using the configured cache capacity.
5. Cache hits, misses, evictions, and execution time are recorded.
6. The backend returns the simulation results.
7. The frontend displays the cache behavior and comparative performance analysis.

## Technology Stack

The project uses a modular frontend, backend, and algorithm architecture.

| Component | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, Recharts (loaded on demand) |
| Backend | Express.js 5 (Node.js), in-memory news store and LRU cache service |
| Algorithm Implementation | JavaScript (CommonJS) |
| Testing | Jest (`algorithms`), Node test runner (`backend`), Vitest (`frontend`) |
| Version Control | Git and GitHub |

### Backend API Endpoints

- `GET /api/health` — API health check.
- `GET /api/news` — List sample breaking news articles (cached via `CacheService`).
- `GET /api/news/search?keyword=...` — Keyword search across article title, description, category, and source. Searches use their own small cache so they cannot evict articles.
- `GET /api/news/:id` — Fetch an individual news article by ID.
- `POST /api/simulations` — Run `LRU`, `LFU`, and `FIFO` simulations over a news `workloadType` (`normalNews`, `trendingNews`, `breakingNewsExplosion`, `multipleBreakingStories`), `scenario` (`normal`, `trending`, `breakingNews`, optionally with a `seed`), legacy workloads (`uniform`, `zipfian`, `recencyBiased`), or custom `requests`. The response includes a `comparison` against FIFO and, when steps are recorded, a `runId`.
- `GET /api/simulations/:id` — Fetch a recent run recorded with steps (the last ten are kept in memory).

Requests are limited to 20,000 requests per simulation, a cache capacity of 100,000, and a step-recording size of requests × cache size ≤ 1,000,000. Oversized requests get HTTP 400. Full details are in [docs/api-documentation.md](docs/api-documentation.md); the design is described in [docs/architecture.md](docs/architecture.md) and [docs/algorithm-explanation.md](docs/algorithm-explanation.md).

## Getting Started

### Prerequisites

- Node.js 22 recommended
- npm
- Git

### Installation

Clone the repository and install dependencies in `algorithms`, `backend`, and `frontend`:

```bash
git clone https://github.com/Hasya-Kannoju/CachePolicyAnalyzer.git
cd CachePolicyAnalyzer
```

```bash
cd algorithms && npm install
cd ../backend && npm install
cd ../frontend && npm install
```

### Running the Application

Start the backend API server (default `http://localhost:5000`). Optionally copy `backend/.env.example` to `backend/.env` to change the port or restrict CORS:

```bash
cd backend
npm run dev
```

Start the frontend development server in a separate terminal (default `http://localhost:5173`):

```bash
cd frontend
npm run dev
```

### Running Tests

```bash
cd algorithms && npm test
cd ../backend && npm test
cd ../frontend && npm test && npm run build
```

## Experimental Methodology

To ensure a fair comparison, all three algorithms are evaluated under identical experimental conditions.

The following parameters are controlled:

- Cache capacity.
- Request sequence.
- Number of requests.
- Initial cache state.

Each algorithm independently processes the same workload. Its performance is then measured and compared using the collected metrics.

This approach ensures that differences in the results are attributable to the cache replacement strategies rather than differences in input workloads.

## Algorithm Selection, Complexity and Trade-offs

FIFO is the naive baseline: it evicts the oldest inserted key even if it was recently reused. LRU uses a hashmap and doubly linked list to move accessed keys to the most-recent end. LFU uses a key hashmap, frequency buckets implemented as doubly linked lists, and a minimum-frequency tracker; ties are resolved by least recent use within the bucket.

| Policy | Time per access | Space | Strength | Limitation |
|---|---|---|---|---|
| FIFO | O(1) | O(n) | Simple baseline, low overhead | Ignores recency and frequency |
| LRU | O(1) | O(n) | Adapts to shifting news interests | Can evict historically popular articles |
| LFU | O(1) amortized | O(n) | Retains consistently popular articles | Stale high-frequency entries can persist |

Here n is cache capacity; hashmap operations are assumed constant time on average. These bounds exclude workload generation and visualization. Recording snapshots costs O(n) per access for FIFO/LRU; LFU also sorts active frequency buckets (O(n + f log f), where f is the number of active frequencies). Recording all snapshots can require O(Rn) space for R requests.

## Required Benchmarks

The included `algorithms/benchmark.js` uses the existing recency-biased and Zipfian generators and simulator, without changing any cache implementation. Each policy starts with an empty cache and receives the identical generated sequence. FIFO is the baseline. Configuration: 10,000 requests per workload, 500 possible keys, capacity 50, seed 42, recency window 30, reuse probability 0.8, Zipf exponent 1. Visualization is disabled. One warm-up and five measured runs per workload; timings are medians in milliseconds, measured with Node.js v22.16.0 in a hosted Linux environment. Timings vary with hardware and runtime; hit counts are deterministic for this configuration.

### Recency-biased workload

| Policy | Hits | Misses | Hit rate | Miss rate | Evictions | Median time (ms) |
|---|---:|---:|---:|---:|---:|---:|
| FIFO | 7933 | 2067 | 79.33% | 20.67% | 2017 | 0.822 |
| LRU | 8186 | 1814 | **81.86%** | 18.14% | 1764 | 1.120 |
| LFU | 1713 | 8287 | 17.13% | 82.87% | 8237 | 5.618 |

LRU improves hit rate over FIFO by 2.53 percentage points (3.19% relative). LFU struggles as the recent working set changes.

### Zipfian workload

| Policy | Hits | Misses | Hit rate | Miss rate | Evictions | Median time (ms) |
|---|---:|---:|---:|---:|---:|---:|
| FIFO | 4772 | 5228 | 47.72% | 52.28% | 5178 | 0.948 |
| LRU | 5369 | 4631 | 53.69% | 46.31% | 4581 | 1.636 |
| LFU | 6127 | 3873 | **61.27%** | 38.73% | 3823 | 3.332 |

LFU improves hit rate over FIFO by 13.55 percentage points (28.39% relative). Stable popularity rewards frequency tracking. Neither policy wins universally. FIFO is faster in these measured runs, illustrating that hit rate and computation cost are different metrics.

Hit rate = hits / requests × 100; miss rate = misses / requests × 100. Relative improvement = (new hit rate − baseline hit rate) / baseline hit rate × 100.

### Reproduce

From the repository root (no additional dependencies required):

```bash
node algorithms/benchmark.js
```

## Application Screenshots

The following screenshots show a separate trending-news simulation with 1,000 requests, capacity 10, 100 distinct articles, seed 42, 10 trending articles and trending probability 0.8, captured from the current interface running against the real backend. Step recording is enabled, so its timing is not directly comparable to the mandatory benchmarks above.

| Policy | Hits | Misses | Hit rate | Evictions | Time (ms) |
|---|---:|---:|---:|---:|---:|
| FIFO | 497 | 503 | 49.70% | 493 | 0.762 |
| LRU | 561 | 439 | 56.10% | 429 | 1.037 |
| LFU | 729 | 271 | **72.90%** | 261 | 4.452 |

LFU improves hit rate by 23.20 percentage points over FIFO in this example. This concentrated-demand scenario is not a substitute for the exact Zipfian benchmark.

### Traffic Simulator

![Traffic Simulator](screenshots/traffic-simulator.png)

### Cache Comparison

![Cache Comparison](screenshots/cache-comparison.png)

### Analytics Dashboard

![Analytics Dashboard](screenshots/analytics-dashboard.png)

### Cache Visualizer (replay, shown partway through the run)

![Cache Visualizer](screenshots/cache-visualizer.png)

### Recommendation

![Recommendation](screenshots/recommendation.png)

## Deployment and Verification

The screenshots demonstrate a connected backend and working simulation UI. A public deployment URL has not been supplied. For deployment, host the Node backend with the repository algorithm modules available, set the frontend `VITE_API_BASE_URL` to the deployed backend URL, build the frontend with `npm run build` and publish `frontend/dist` with SPA routing support. Verify `/api/health` and run a simulation after deployment. The repository includes automated tests; the full dependency-based test suites and production build have not been independently verified in this benchmark run. Incremental Git history must be checked on GitHub; a source ZIP does not establish it.

## Expected Outcomes

The project demonstrates that no single cache replacement algorithm necessarily performs best under every traffic condition.

Different request patterns influence cache efficiency differently. By comparing the algorithms across multiple scenarios, CachePolicyAnalyzer helps illustrate the strengths and limitations of each replacement strategy.

## Project Scope and Limitations

- The project uses sample news articles rather than a live news aggregation service.
- Traffic patterns are simulated rather than collected from real-world news platforms.
- The analysis focuses on cache replacement behavior and performance metrics.
- Results represent controlled simulations and should not be interpreted as predictions of actual production news platform performance.

## Future Enhancements

- Integration with live news data sources.
- Direct UI selection of the mandatory benchmark patterns (Zipfian and recency-biased).
- Durable storage of runs (they are currently kept in memory and lost on a server restart).
- More advanced traffic models with time-dependent trends.
- Support for additional cache replacement algorithms.
- Side-by-side comparison of two saved runs.

## Conclusion

CachePolicyAnalyzer provides an experimental environment for understanding how cache replacement algorithms behave under changing news traffic conditions.

By simulating normal traffic, trending topics, and sudden breaking-news spikes, the project demonstrates how different caching strategies respond to unpredictable request patterns.

It provides a practical way to study cache efficiency, compare algorithmic behavior, and understand the importance of choosing an appropriate cache replacement strategy for different workloads.

---

**Project:** CachePolicyAnalyzer  
**Category:** Data Structures and Algorithms / Systems Simulation  
**Focus:** Cache Replacement Algorithm Performance Analysis
