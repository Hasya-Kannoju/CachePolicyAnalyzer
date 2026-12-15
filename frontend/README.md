# NEWSWIRE — Cache Policy Analyzer Frontend

A responsive editorial-style breaking news frontend and cache policy simulation laboratory built with React and Vite.

- **Overview (`/`)**: Displays sample demonstration news cards (`src/data/demoNews.js`) and a snapshot of locally saved simulations (`localStorage`).
- **News Desk (`/articles`, `/article/:id`)**: Fetches live news articles, keyword search results, and article details from the backend `/api/news` endpoints.
- **Traffic Simulator & Lab (`/simulator`, `/comparison`, `/analytics`, `/visualizer`, `/recommendation`)**: Submits workloads to the backend simulation engine and visualizes `FIFO`, `LRU`, and `LFU` performance side by side.

## Requirements
- Node.js 18+ (Node 20+ LTS recommended)
- CachePolicyAnalyzer backend running on port `5000` (no external database required)

## Setup
```bash
npm install
copy .env.example .env
npm run dev
```
Open `http://localhost:5173`.

## Backend Endpoints Used
- `GET /api/health`
- `GET /api/news`
- `GET /api/news/search?keyword=...`
- `GET /api/news/:id`
- `POST /api/simulations`

Set `VITE_API_BASE_URL` in `.env` if your backend runs on another URL.

## Workloads
The backend simulation service imports workload generators from `algorithms/workloads`: `normalNews`, `trendingNews`, `breakingNewsExplosion`, `multipleBreakingStories`, plus `uniform`, `zipfian`, and `recencyBiased`. NEWSWIRE exposes the four news-specific workload types and custom request sequences. Burst validation is enforced in the UI and validated by the backend (returning HTTP `400` for invalid inputs).

## Scripts
```bash
npm run dev
npm run build
npm run test
npm run test:coverage
```
