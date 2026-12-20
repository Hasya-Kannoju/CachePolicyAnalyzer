# Algorithm explanation

All three policies hold at most `capacity` keys. On each request they report a `HIT` (key already cached) or a `MISS`. On a miss with a full cache they evict one key to make room. Every policy gives O(1) work per request.

## FIFO (first in, first out)

Keys leave in the order they arrived, no matter how often they are used. A queue holds the insertion order and a map finds keys quickly.

- Strength: simplest and cheapest.
- Weakness: a popular key is evicted just because it is old.

## LRU (least recently used)

A key's position moves to the "most recent" end each time it is read, so the key at the other end has gone unread the longest and is evicted. A map gives direct access to nodes in a doubly linked list, which lets a node be moved in O(1).

- Strength: adapts quickly when interest shifts, such as a new breaking story.
- Weakness: a burst of one-off reads can push out genuinely popular keys.

## LFU (least frequently used)

Every key has a read count. The key with the lowest count is evicted; ties go to the one used least recently. Keys are grouped into buckets by count, each bucket a linked list, and a tracker remembers the lowest count so eviction is O(1).

- Strength: keeps consistently popular keys when demand is steady.
- Weakness: old keys with high counts can linger, and a brand-new key starts at a count of 1 and can be evicted again quickly.

## Why the same workload can rank them differently

| Traffic | Usually favours | Why |
|---|---|---|
| Stable popularity (a few stories dominate) | LFU | Counts identify the stories worth keeping. |
| Interest that moves quickly | LRU | Recency tracks the moving set. |
| Even traffic with no hot set | none clearly | Every policy misses most of the time. |

This is a tendency, not a rule. Cache size matters too: with a very large cache the policies converge, and with a very small one they all thrash. That is why the app lets you change capacity and re-run.

## Reading the numbers

- **Hit rate** = hits ÷ requests × 100. **Miss rate** is the remainder.
- **Points gained** compares a policy's hit rate with FIFO's, in percentage points.
- **Relative improvement** = (policy − FIFO) ÷ FIFO × 100.
- **Execution time** is how long the simulator spent on the whole stream. With step recording on, it includes building snapshots and is not comparable to runs without it.

## Step data

With `includeSteps`, each request produces `{ key, status, evicted, cacheState }`. `cacheState` lists the cache with the key that would be evicted next first. The replay screen draws exactly this list.
