# Cache Policy Contract

CommonJS. Import:
```js
const { LRUCache, LFUCache, FIFOCache } = require('<path to algorithms>');
```

## Interface & Behavior

- `new XCache(capacity)`: throws unless `capacity` is a positive integer (`Number.isInteger(capacity) && capacity > 0`).
- `access(key)` -> `{ key, status: "HIT" | "MISS", evicted: key | null, cacheState: [] }` (throws `TypeError` if `key` is `null` or `undefined`, without modifying cache state or statistics).
- `getStats()` -> `{ hits, misses, evictions, totalRequests, hitRate, missRate }`
- `getCacheState()` -> `keys`, next to be evicted first (returns an independent array snapshot).
- `reset()` -> clears cache state and resets statistics while preserving `capacity`.

## Notes

- `evictions` is a count.
- `hitRate` and `missRate` are numbers in `0–100`, rounded to 2 decimal places (`0` if `totalRequests === 0`).
- `cacheState` returned by `access(key)` and `getCacheState()` must be independent array snapshots (mutating the returned array must not affect internal cache state).
- Keys must not be `null` or `undefined` (needed because `evicted: null` represents no eviction). Other falsy values such as `0`, `""` (empty string), and `false` are valid keys.

