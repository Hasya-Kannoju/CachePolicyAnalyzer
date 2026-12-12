# Cache Policy Contract

CommonJS. Import:
```js
const { LRUCache, LFUCache, FIFOCache } = require('<path to algorithms>');
```

## Interface & Behavior

- `new XCache(capacity, options)`: throws unless `capacity` is a positive integer (`Number.isInteger(capacity) && capacity > 0`). Optional `options` accepts `{ recordState = true }`; when `recordState` is `false`, `access(key)` skips building the snapshot and returns `cacheState: null` for `O(1)` benchmarking.
- `access(key)` -> `{ key, status: "HIT" | "MISS", evicted: key | null, cacheState: [] | null }` (throws `TypeError` if `key` is `null` or `undefined`, without modifying cache state or statistics; `cacheState` is `null` when `recordState` is `false`).
- `getStats()` -> `{ hits, misses, evictions, totalRequests, hitRate, missRate }`
- `getCacheState()` -> `keys`, next to be evicted first (returns an independent array snapshot).
- `reset()` -> clears cache state and resets statistics while preserving `capacity`.

## Notes

- `evictions` is a count.
- `hitRate` and `missRate` are numbers in `0–100`, rounded to 2 decimal places (`0` if `totalRequests === 0`).
- `cacheState` returned by `access(key)` (when `recordState` is `true`) and `getCacheState()` must be independent array snapshots (mutating the returned array must not affect internal cache state). Calling `getCacheState()` directly always returns the live snapshot even when `recordState` is `false`.
- Keys must not be `null` or `undefined` (needed because `evicted: null` represents no eviction). Other falsy values such as `0`, `""` (empty string), and `false` are valid keys.

