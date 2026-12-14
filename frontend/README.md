# NEWSWIRE — Cache Policy Analyzer Frontend

A responsive editorial-style news demo and cache policy simulation frontend. Article cards are local demonstration content, not live news. The inspected backend currently exposes health and simulation endpoints only; it does not expose article listing, article detail or news search APIs.

## Requirements
- Node.js 18+ (Node 20 LTS recommended)
- Existing CachePolicyAnalyzer backend running on port 5000

## Setup
```bash
npm install
copy .env.example .env
npm run dev
```
Open http://localhost:5173.

## Backend
The frontend uses only:
- `GET /api/health`
- `POST /api/simulations`

Set `VITE_API_BASE_URL` in `.env` if your backend uses another URL.

## Workloads
The repository's simulation service imports all workload generators from `algorithms/workloads`: `normalNews`, `trendingNews`, `breakingNewsExplosion`, `multipleBreakingStories`, plus `uniform`, `zipfian`, and `recencyBiased`. NEWSWIRE exposes the four news-specific workload types. Burst validation is enforced in the UI and again by the backend generator.

## Scripts
```bash
npm run dev
npm run build
npm run test
npm run test:coverage
```

## Backend team integration still needed for live news
- `GET /api/news?category=&q=&page=&limit=` returning `{ success, data: { articles, pagination } }`
- `GET /api/news/:id` returning `{ success, data: { article, related } }`
- Optional `POST /api/news/:id/view` or equivalent article request tracking endpoint.

No such routes were present in the inspected repository. The current news adapter uses clearly labelled local demo data and can be replaced when those contracts are implemented.
