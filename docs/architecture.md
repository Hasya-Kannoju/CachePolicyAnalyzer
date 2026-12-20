# Architecture

```
frontend (React, Vite)  ──HTTP/JSON──▶  backend (Express)  ──require──▶  algorithms (CommonJS)
 pages, charts, replay                  routes, limits, news cache         LRU, LFU, FIFO, simulator,
                                        run store                          workload generators, statistics
```

## Layers

**Algorithms** (`algorithms/`) has no dependencies and knows nothing about HTTP.
- `src/policies/` holds `LRUCache`, `LFUCache` and `FIFOCache`, which share one contract (`algorithms/CONTRACT.md`).
- `src/structures/` holds the doubly linked list and queue the policies are built on.
- `simulator/cacheSimulator.js` feeds one request sequence to each policy and returns metrics and optional steps.
- `workloads/` generates seeded request sequences.
- `src/metrics/statistics.js` compares policies with a baseline and ranks them.

**Backend** (`backend/`) is a thin Express layer.
- `routes/` and `controllers/` handle HTTP and map errors to status codes.
- `services/simulationService.js` enforces the size limits, builds the workload and runs the simulator.
- `services/cacheService.js` is a real LRU cache (from the algorithms layer) in front of the news data, so news responses report genuine hits and misses. A second, smaller instance serves searches.
- `services/runStore.js` keeps the ten most recent runs that recorded steps.

**Frontend** (`frontend/`) draws what the backend returns. It does not reimplement any cache policy; the replay's running hit rates are counted from the HIT/MISS steps the backend sends.
- `pages/` has one file per screen (Lab, Simulator, Replay, Results, News desk).
- `lib/workloads.js` validates settings with the same limits as the backend and builds request payloads.
- `context/SimulationContext.jsx` keeps the latest run in memory and saves summaries (never step data) to `localStorage`.

## Simulation flow

1. The user picks a workload and settings; the frontend validates them.
2. `POST /api/simulations` builds one request sequence.
3. The simulator runs each policy on that same sequence with an empty cache.
4. The backend adds the comparison with FIFO and, if steps were recorded, a `runId`.
5. The frontend shows results and replays the steps. After a reload it fetches the steps again by `runId`.

## Design decisions

- **One sequence, empty start, identical settings** for every policy, so differences come from the policy alone.
- **Seeded generators** make results repeatable. Scenario runs report the seed they used.
- **Limits are enforced before generating anything**, so an oversized request is rejected quickly rather than tying up the server.
- **Stored runs are in memory on purpose.** The project needs no database; the trade-off is that runs disappear on restart, and the UI says so.
