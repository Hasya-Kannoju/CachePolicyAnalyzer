const algorithms = require('../../algorithms');
const algorithmsIndex = require('../../algorithms/index.js');

const { LRUCache, ListNode, DoublyLinkedList } = algorithms;

describe('algorithms exports', () => {
  test('exports LRUCache, ListNode, and DoublyLinkedList via algorithms and algorithms/index.js', () => {
    expect(typeof LRUCache).toBe('function');
    expect(typeof ListNode).toBe('function');
    expect(typeof DoublyLinkedList).toBe('function');
    expect(algorithmsIndex.LRUCache).toBe(LRUCache);
    expect(algorithmsIndex.ListNode).toBe(ListNode);
    expect(algorithmsIndex.DoublyLinkedList).toBe(DoublyLinkedList);
  });
});

describe('ListNode and DoublyLinkedList', () => {
  test('initializes empty with sentinel head/tail invariant and size 0', () => {
    const list = new DoublyLinkedList();

    expect(list.size).toBe(0);
    expect(list.isEmpty()).toBe(true);
    expect(list.head.next).toBe(list.tail);
    expect(list.tail.prev).toBe(list.head);
    expect(list.toArray()).toEqual([]);
    expect(list.removeHead()).toBeNull();
  });

  test('maintains LRU (head.next) to MRU (tail.prev) order and accurate size', () => {
    const list = new DoublyLinkedList();
    const nodeA = new ListNode('A');
    const nodeB = new ListNode('B');
    const nodeC = new ListNode('C');

    list.addToTail(nodeA);
    list.addToTail(nodeB);
    list.addToTail(nodeC);

    expect(list.size).toBe(3);
    expect(list.head.next).toBe(nodeA);
    expect(list.tail.prev).toBe(nodeC);
    expect(list.toArray()).toEqual(['A', 'B', 'C']);

    // Move head (A) to tail (MRU)
    list.moveToTail(nodeA);
    expect(list.size).toBe(3);
    expect(list.head.next).toBe(nodeB);
    expect(list.tail.prev).toBe(nodeA);
    expect(list.toArray()).toEqual(['B', 'C', 'A']);

    // Move middle (C) to tail (MRU)
    list.moveToTail(nodeC);
    expect(list.size).toBe(3);
    expect(list.head.next).toBe(nodeB);
    expect(list.tail.prev).toBe(nodeC);
    expect(list.toArray()).toEqual(['B', 'A', 'C']);

    // Move tail (C) to tail (no-op)
    list.moveToTail(nodeC);
    expect(list.size).toBe(3);
    expect(list.toArray()).toEqual(['B', 'A', 'C']);
  });

  test('removes nodes safely and never exposes or removes dummy sentinels', () => {
    const list = new DoublyLinkedList();
    const nodeA = new ListNode('A');
    const nodeB = new ListNode('B');

    list.addToTail(nodeA);
    list.addToTail(nodeB);

    expect(list.remove(list.head)).toBeNull();
    expect(list.remove(list.tail)).toBeNull();
    expect(list.remove(null)).toBeNull();
    expect(list.size).toBe(2);

    const removed = list.removeHead();
    expect(removed).toBe(nodeA);
    expect(removed.prev).toBeNull();
    expect(removed.next).toBeNull();
    expect(list.size).toBe(1);
    expect(list.head.next).toBe(nodeB);
    expect(list.tail.prev).toBe(nodeB);
    expect(list.toArray()).toEqual(['B']);

    // Removing an already-detached node is a safe no-op
    expect(list.remove(removed)).toBeNull();
    expect(list.size).toBe(1);
  });

  test('never confuses falsy keys (0, "", false, null) with sentinels', () => {
    const list = new DoublyLinkedList();
    list.addToTail(new ListNode(0));
    list.addToTail(new ListNode(''));
    list.addToTail(new ListNode(false));
    list.addToTail(new ListNode(null));

    expect(list.size).toBe(4);
    expect(list.toArray()).toEqual([0, '', false, null]);
  });

  test('clear() resets links, severs old nodes, resets ownership, and zeroes size', () => {
    const list = new DoublyLinkedList();
    const otherList = new DoublyLinkedList();
    const nodeA = new ListNode('A');
    const nodeB = new ListNode('B');

    list.addToTail(nodeA);
    list.addToTail(nodeB);
    expect(nodeA._list).toBe(list);
    expect(nodeB._list).toBe(list);

    list.clear();

    expect(list.size).toBe(0);
    expect(list.isEmpty()).toBe(true);
    expect(list.head.next).toBe(list.tail);
    expect(list.tail.prev).toBe(list.head);
    expect(list.toArray()).toEqual([]);
    expect(nodeA._list).toBeNull();
    expect(nodeB._list).toBeNull();
    expect(list.remove(nodeA)).toBeNull();
    expect(list.size).toBe(0);

    // Cleared node can be cleanly inserted into another list
    expect(otherList.addToTail(nodeA)).toBe(nodeA);
    expect(nodeA._list).toBe(otherList);
    expect(otherList.size).toBe(1);
    expect(otherList.toArray()).toEqual(['A']);
  });

  test('adding an already-linked node from the same list moves it to tail without corrupting size', () => {
    const list = new DoublyLinkedList();
    const nodeA = new ListNode('A');
    const nodeB = new ListNode('B');
    const nodeC = new ListNode('C');

    list.addToTail(nodeA);
    list.addToTail(nodeB);
    list.addToTail(nodeC);

    expect(list.addToTail(nodeA)).toBe(nodeA);
    expect(list.size).toBe(3);
    expect(list.head.next).toBe(nodeB);
    expect(list.tail.prev).toBe(nodeA);
    expect(list.toArray()).toEqual(['B', 'C', 'A']);

    // Re-adding current tail is a safe no-op
    expect(list.addToTail(nodeA)).toBe(nodeA);
    expect(list.size).toBe(3);
    expect(list.toArray()).toEqual(['B', 'C', 'A']);
  });

  test('rejects cross-list node removal and moveToTail without corrupting either list', () => {
    const listA = new DoublyLinkedList();
    const listB = new DoublyLinkedList();
    const nodeA = new ListNode('A');
    const nodeB = new ListNode('B');
    const nodeX = new ListNode('X');

    listA.addToTail(nodeA);
    listA.addToTail(nodeB);
    listB.addToTail(nodeX);

    expect(listB.remove(nodeA)).toBeNull();
    expect(listB.moveToTail(nodeA)).toBeNull();
    expect(listB.remove(listA.head)).toBeNull();
    expect(listB.remove(listA.tail)).toBeNull();

    expect(listA.size).toBe(2);
    expect(listA.toArray()).toEqual(['A', 'B']);
    expect(listA.head.next).toBe(nodeA);
    expect(listA.tail.prev).toBe(nodeB);
    expect(nodeA._list).toBe(listA);

    expect(listB.size).toBe(1);
    expect(listB.toArray()).toEqual(['X']);
    expect(listB.head.next).toBe(nodeX);
    expect(listB.tail.prev).toBe(nodeX);
  });

  test('rejects cross-list node insertion without corrupting either list, and allows insertion after removal', () => {
    const listA = new DoublyLinkedList();
    const listB = new DoublyLinkedList();
    const nodeA = new ListNode('A');
    const nodeB = new ListNode('B');
    const nodeX = new ListNode('X');

    listA.addToTail(nodeA);
    listA.addToTail(nodeB);
    listB.addToTail(nodeX);

    expect(listB.addToTail(nodeA)).toBeNull();
    expect(listB.addToTail(listA.head)).toBeNull();
    expect(listB.addToTail(listA.tail)).toBeNull();

    expect(listA.size).toBe(2);
    expect(listA.toArray()).toEqual(['A', 'B']);
    expect(nodeA._list).toBe(listA);

    expect(listB.size).toBe(1);
    expect(listB.toArray()).toEqual(['X']);

    // Explicitly removing from listA clears ownership so listB can adopt nodeA
    expect(listA.remove(nodeA)).toBe(nodeA);
    expect(nodeA._list).toBeNull();
    expect(listA.size).toBe(1);
    expect(listA.toArray()).toEqual(['B']);

    expect(listB.addToTail(nodeA)).toBe(nodeA);
    expect(nodeA._list).toBe(listB);
    expect(listB.size).toBe(2);
    expect(listB.toArray()).toEqual(['X', 'A']);
  });
});

describe('LRUCache', () => {
  describe('constructor validation', () => {
    test.each([0, -1, -100, 1.5, 0.1, NaN, Infinity, -Infinity, '3', null, undefined, true, {}])(
      'throws when capacity is %p',
      (invalidCapacity) => {
        expect(() => new LRUCache(invalidCapacity)).toThrow();
      }
    );

    test('accepts positive integer capacities', () => {
      const cache = new LRUCache(3);
      expect(cache.capacity).toBe(3);
      expect(cache.getCacheState()).toEqual([]);
    });
  });

  describe('access(), eviction order, and cache state', () => {
    test('handles misses, hits, recency updates, and evictions per contract', () => {
      const cache = new LRUCache(3);

      expect(cache.access(1)).toEqual({
        key: 1,
        status: 'MISS',
        evicted: null,
        cacheState: [1],
      });
      expect(cache.access(2)).toEqual({
        key: 2,
        status: 'MISS',
        evicted: null,
        cacheState: [1, 2],
      });
      expect(cache.access(3)).toEqual({
        key: 3,
        status: 'MISS',
        evicted: null,
        cacheState: [1, 2, 3],
      });

      // Hit on 2 moves 2 to MRU; next to be evicted remains 1
      expect(cache.access(2)).toEqual({
        key: 2,
        status: 'HIT',
        evicted: null,
        cacheState: [1, 3, 2],
      });

      // Miss on 4 evicts LRU (1)
      expect(cache.access(4)).toEqual({
        key: 4,
        status: 'MISS',
        evicted: 1,
        cacheState: [3, 2, 4],
      });

      // Accessing previously evicted key 1 is a miss and evicts 3
      expect(cache.access(1)).toEqual({
        key: 1,
        status: 'MISS',
        evicted: 3,
        cacheState: [2, 4, 1],
      });

      // Miss on 5 evicts 2
      expect(cache.access(5)).toEqual({
        key: 5,
        status: 'MISS',
        evicted: 2,
        cacheState: [4, 1, 5],
      });

      expect(cache.list.size).toBe(3);
      expect(cache.map.size).toBe(3);
      expect(cache.getCacheState()).toEqual([4, 1, 5]);
    });

    test('handles capacity of 1 correctly', () => {
      const cache = new LRUCache(1);

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B'],
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['A'],
      });
      expect(cache.list.size).toBe(1);
    });

    test('supports falsy keys (0, "", false) distinctly without falsy eviction bugs', () => {
      const cache = new LRUCache(2);

      expect(cache.access(0)).toEqual({
        key: 0,
        status: 'MISS',
        evicted: null,
        cacheState: [0],
      });
      expect(cache.access('')).toEqual({
        key: '',
        status: 'MISS',
        evicted: null,
        cacheState: [0, ''],
      });
      expect(cache.access('0')).toEqual({
        key: '0',
        status: 'MISS',
        evicted: 0,
        cacheState: ['', '0'],
      });
      expect(cache.access(false)).toEqual({
        key: false,
        status: 'MISS',
        evicted: '',
        cacheState: ['0', false],
      });
      expect(cache.access(false)).toEqual({
        key: false,
        status: 'HIT',
        evicted: null,
        cacheState: ['0', false],
      });
    });

    test.each([null, undefined])(
      'rejects %p keys without changing cache state or statistics',
      (invalidKey) => {
        const emptyCache = new LRUCache(2);
        expect(() => emptyCache.access(invalidKey)).toThrow(TypeError);
        expect(emptyCache.getCacheState()).toEqual([]);
        expect(emptyCache.list.size).toBe(0);
        expect(emptyCache.map.size).toBe(0);
        expect(emptyCache.getStats()).toEqual({
          hits: 0,
          misses: 0,
          evictions: 0,
          totalRequests: 0,
          hitRate: 0,
          missRate: 0,
        });

        const fullCache = new LRUCache(2);
        fullCache.access('A');
        fullCache.access('B');
        fullCache.access('A');

        const stateBefore = fullCache.getCacheState();
        const statsBefore = fullCache.getStats();

        expect(() => fullCache.access(invalidKey)).toThrow(TypeError);
        expect(fullCache.getCacheState()).toEqual(stateBefore);
        expect(fullCache.list.size).toBe(2);
        expect(fullCache.map.size).toBe(2);
        expect(fullCache.getStats()).toEqual(statsBefore);

        // Next valid miss still evicts the true LRU key ('B')
        expect(fullCache.access('C')).toEqual({
          key: 'C',
          status: 'MISS',
          evicted: 'B',
          cacheState: ['A', 'C'],
        });
      }
    );

    test('returns independent array snapshots from getCacheState() and access().cacheState', () => {
      const cache = new LRUCache(2);
      const res = cache.access('A');
      res.cacheState.push('TAMPERED');

      expect(cache.getCacheState()).toEqual(['A']);

      const stateSnapshot = cache.getCacheState();
      expect(stateSnapshot).not.toBe(res.cacheState);
      stateSnapshot.pop();
      stateSnapshot.push('MUTATED');

      expect(cache.getCacheState()).toEqual(['A']);
      const secondAccess = cache.access('B');
      expect(secondAccess.cacheState).toEqual(['A', 'B']);
      expect(secondAccess.cacheState).not.toBe(cache.getCacheState());
    });

    test('skips cacheState snapshot in access() when recordState is false while keeping getCacheState() live', () => {
      const cache = new LRUCache(2, { recordState: false });
      expect(cache.recordState).toBe(false);

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: null,
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: null,
        cacheState: null,
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: null,
      });
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'B',
        cacheState: null,
      });

      expect(cache.getCacheState()).toEqual(['A', 'C']);
      expect(cache.getStats()).toEqual({
        hits: 1,
        misses: 3,
        evictions: 1,
        totalRequests: 4,
        hitRate: 25,
        missRate: 75,
      });

      cache.reset();
      expect(cache.recordState).toBe(false);
      expect(cache.access('X')).toEqual({
        key: 'X',
        status: 'MISS',
        evicted: null,
        cacheState: null,
      });
    });
  });

  describe('getStats()', () => {
    test('returns zeroes when no requests have been made', () => {
      const cache = new LRUCache(3);
      expect(cache.getStats()).toEqual({
        hits: 0,
        misses: 0,
        evictions: 0,
        totalRequests: 0,
        hitRate: 0,
        missRate: 0,
      });
    });

    test('calculates counts and numeric percentages rounded to 2 decimal places', () => {
      const cache = new LRUCache(2);

      cache.access('A'); // MISS
      cache.access('B'); // MISS
      cache.access('A'); // HIT

      const statsAfterThree = cache.getStats();
      expect(statsAfterThree).toEqual({
        hits: 1,
        misses: 2,
        evictions: 0,
        totalRequests: 3,
        hitRate: 33.33,
        missRate: 66.67,
      });
      expect(typeof statsAfterThree.hitRate).toBe('number');
      expect(typeof statsAfterThree.missRate).toBe('number');

      cache.access('C'); // MISS, evicts B
      cache.access('A'); // HIT
      cache.access('A'); // HIT
      cache.access('D'); // MISS, evicts C

      expect(cache.getStats()).toEqual({
        hits: 3,
        misses: 4,
        evictions: 2,
        totalRequests: 7,
        hitRate: 42.86,
        missRate: 57.14,
      });
    });
  });

  describe('reset()', () => {
    test('clears map, doubly linked list, and all statistics while preserving capacity', () => {
      const cache = new LRUCache(2);
      cache.access('A');
      cache.access('B');
      cache.access('A');
      cache.access('C');

      cache.reset();

      expect(cache.capacity).toBe(2);
      expect(cache.map.size).toBe(0);
      expect(cache.list.size).toBe(0);
      expect(cache.getCacheState()).toEqual([]);
      expect(cache.getStats()).toEqual({
        hits: 0,
        misses: 0,
        evictions: 0,
        totalRequests: 0,
        hitRate: 0,
        missRate: 0,
      });

      // Preserves capacity of 2 after reset
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: null,
        cacheState: ['A', 'B'],
      });
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B', 'C'],
      });
    });
  });

  describe('O(1) performance sanity', () => {
    test('handles 10,000 accesses efficiently with recordState disabled', () => {
      const cache = new LRUCache(500, { recordState: false });
      const start = performance.now();

      for (let i = 0; i < 10000; i += 1) {
        cache.access(i % 750);
      }

      const elapsedMs = performance.now() - start;
      expect(cache.list.size).toBe(500);
      expect(cache.map.size).toBe(500);
      expect(cache.getStats().totalRequests).toBe(10000);
      expect(elapsedMs).toBeLessThan(1000);
    });
  });
});

