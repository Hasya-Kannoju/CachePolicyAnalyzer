# API documentation

Base URL: `http://localhost:5000` (set `PORT` to change it). All responses are JSON with a `success` boolean. Errors return `{ "success": false, "message": "..." }` with a 4xx or 5xx status.

Set `CORS_ORIGIN` (comma-separated) to limit which sites may call the API. When it is unset, any origin is allowed.

## Limits

| Limit | Value | Applies to |
|---|---|---|
| Requests in one simulation | 20,000 | custom `requests`, `workloadOptions.requests`, `requestCount` |
| Cache capacity | 100,000 | `capacity` |
| Step recording size | requests × min(capacity, requests) ≤ 1,000,000 | `includeSteps: true` |
| Search keyword length | 100 characters | `GET /api/news/search` |
| Request body | 1 MB | all `POST` requests |

Requests over a limit get HTTP 400 before any work is done.

## Health

`GET /api/health` returns `{ "success": true, "status": "healthy", "message": "..." }`.

## News

The news endpoints are served through an in-memory cache (LRU, capacity 100) so you can watch real hits and misses.

| Endpoint | Description |
|---|---|
| `GET /api/news` | All articles. |
| `GET /api/news/:id` | One article. Unknown IDs return 404 and are never cached. |
| `GET /api/news/search?keyword=...` | Keyword search over title, description, category and source. |

Every news response includes `cacheStatus` (`HIT` or `MISS`) and `cacheStats` (`policy`, `capacity`, `cachedEntries`, `hits`, `misses`, `evictions`, `totalRequests`, `hitRate`, `missRate`).

Searches use their own small LRU cache (capacity 20), so unusual keywords cannot push articles out of the main cache. For search responses, `cacheStats` describes that search cache.

## Simulations

### `POST /api/simulations`

Runs the same request sequence through each policy and returns the metrics. Provide **one** of:

1. `workloadType` with optional `workloadOptions`
2. `requests`, an array of keys (strings, numbers; never `null`)
3. `scenario` (`normal`, `trending`, `breakingNews`) with optional `requestCount` (default 1000) and `seed`

| Field | Type | Notes |
|---|---|---|
| `capacity` | integer | Required, 1 to 100,000. |
| `policies` | string[] | Any of `LRU`, `LFU`, `FIFO`. Default: all three. |
| `includeSteps` | boolean | Record every request's result and cache contents. Default `false`. |
| `workloadType` | string | `normalNews`, `trendingNews`, `breakingNewsExplosion`, `multipleBreakingStories`, `uniform`, `zipfian`, `recencyBiased`. |
| `workloadOptions` | object | Generator options such as `requests`, `articles`, `seed`, `burstStart`, `burstLength`. See `algorithms/workloads`. |
| `seed` | integer | `scenario` only. Omit for a random seed. |

Example:

```json
{
  "capacity": 10,
  "includeSteps": true,
  "workloadType": "trendingNews",
  "workloadOptions": { "requests": 1000, "articles": 100, "seed": 42, "trendingArticles": 10, "trendingProbability": 0.8 }
}
```

Response (`data`):

| Field | Description |
|---|---|
| `capacity`, `totalRequests` | Echo of the run. |
| `results.<POLICY>` | `hits`, `misses`, `evictions`, `totalRequests`, `hitRate`, `missRate` (percent, 2 decimals), `executionTimeMs`, and `steps` when requested. |
| `bestByHitRate` | Every policy tied for the highest hit rate (empty when there were no requests). |
| `comparison` | Present when FIFO was simulated. `policies.<POLICY>.pointsGained` is the hit-rate difference from FIFO in percentage points. `relativeImprovement` is that gain as a percent of FIFO's hit rate, or `null` if FIFO never hit. |
| `workload` | `type`, `requestCount`, `options`. For `scenario` runs, `options.seed` is the seed used, so the run can be repeated exactly. |
| `runId` | Present when `includeSteps` was true. Use it with the endpoint below. |

Each entry in `steps`: `{ key, status: "HIT" | "MISS", evicted, cacheState }`. `cacheState` lists the cache contents with the next key to be evicted first.

### `GET /api/simulations/:id`

Returns a recent run recorded with steps, in the same shape as the `POST` response. The server keeps the 10 most recent in memory, so a run is lost when the server restarts or after ten newer runs. Unknown IDs return 404.
