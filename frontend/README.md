# Newswire cache lab (frontend)

A React + Vite interface for the Cache Policy Analyzer. It sends one stream of article requests through LRU, LFU and FIFO (via the backend) and lets you replay, compare and explain the results.

## Pages

| Route | What it does |
|---|---|
| `/` Lab | Start a race in two clicks: pick a traffic pattern, set the cache size, go. Explains each policy. |
| `/simulator` | Full control: pattern, capacity, requests, seed, surge window. A schematic previews the traffic shape as you change settings. Custom sequences can be filled from the news desk's own article keys. Limits match the backend's. |
| `/visualizer` Replay | The three caches side by side, driven by the backend's recorded steps. Play, pause, scrub, change speed, hover an article to follow it across caches. Space plays or pauses, arrow keys step. |
| `/comparison`, `/analytics`, `/recommendation` Results | Policy cards, sortable table with CSV export, hit rate over the whole run, saved runs with "reuse settings", and a verdict. |
| `/articles`, `/article/:id` News desk | Live stories from the backend. "Request again" shows the server cache turning a miss into a hit. |

No cache policy is reimplemented in the browser. Running totals in the replay are derived from the HIT/MISS steps the backend returns.

## Setup

```bash
npm install
cp .env.example .env     # set VITE_API_BASE_URL if the backend is not on :5000
npm run dev              # http://localhost:5173
```

The backend must be running (`cd ../backend && npm run dev`). The header shows API status and a banner appears if it can't be reached.

## Scripts

```bash
npm run dev
npm run build
npm test
npm run test:coverage
```

## Structure

```
src/
  App.jsx               routes (results views load on demand)
  components/           Shell (nav, theme, API status), WorkloadPreview, shared UI
  pages/                Lab, Simulator, Replay, Results, Articles
  lib/                  policies (names, colours, copy), workloads (validation, payloads), series (replay maths)
  context/              latest run in memory, summaries saved to localStorage
  services/             axios client, news endpoints
  styles/global.css     design tokens and all styles
```

## Design notes

- Each policy keeps one colour everywhere (LRU blue, LFU amber, FIFO violet). Green and red are reserved for hit and miss.
- Light and dark themes follow the system setting and can be toggled in the header.
- Saved runs keep summary numbers only, so browser storage never fills up. After a reload the replay is fetched again from the backend by its run ID (the backend keeps the last ten in memory).
- Animations respect `prefers-reduced-motion`.
