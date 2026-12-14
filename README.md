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
   - Provides the user interface.
   - Allows users to select simulation scenarios.
   - Displays cache operations and simulation results.
   - Presents comparative performance visualizations.

2. **Backend Layer**
   - Handles simulation requests.
   - Manages communication between the frontend and algorithm modules.
   - Processes simulation inputs and returns results.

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
| Frontend | React 18, Vite, React Router, Recharts |
| Backend | Express.js 5 (Node.js), in-memory news store and LRU cache service |
| Algorithm Implementation | JavaScript (CommonJS) |
| Testing | Jest (`algorithms`), Node test runner (`backend`), Vitest (`frontend`) |
| Version Control | Git and GitHub |

### Backend API Endpoints

- `GET /api/health` — API health check.
- `GET /api/news` — List sample breaking news articles (cached via `CacheService`).
- `GET /api/news/search?keyword=...` — Keyword search across article title, description, category, and source.
- `GET /api/news/:id` — Fetch an individual news article by ID.
- `POST /api/simulations` — Run `LRU`, `LFU`, and `FIFO` simulations over a news `workloadType` (`normalNews`, `trendingNews`, `breakingNewsExplosion`, `multipleBreakingStories`), `scenario` (`normal`, `trending`, `breakingNews`), legacy workloads (`uniform`, `zipfian`, `recencyBiased`), or custom `requests`.

## Getting Started

### Prerequisites

- Node.js (v18+ recommended; tested on Node 22)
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

Start the backend API server (default `http://localhost:5000`):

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
- Configurable cache capacity and workload parameters.
- More advanced traffic models with time-dependent trends.
- Support for additional cache replacement algorithms.
- Historical simulation storage and comparison.
- Advanced performance analytics and visualization.

## Conclusion

CachePolicyAnalyzer provides an experimental environment for understanding how cache replacement algorithms behave under changing news traffic conditions.

By simulating normal traffic, trending topics, and sudden breaking-news spikes, the project demonstrates how different caching strategies respond to unpredictable request patterns.

It provides a practical way to study cache efficiency, compare algorithmic behavior, and understand the importance of choosing an appropriate cache replacement strategy for different workloads.

---

**Project:** CachePolicyAnalyzer  
**Category:** Data Structures and Algorithms / Systems Simulation  
**Focus:** Cache Replacement Algorithm Performance Analysis
