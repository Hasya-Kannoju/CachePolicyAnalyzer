"use strict";

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const app = require("../src/server");
const cacheService = require("../src/services/cacheService");

let server;
let baseUrl;

async function requestJson(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json();
  return { status: response.status, headers: response.headers, body };
}

describe("Breaking News Cache Policy Analyzer Backend API", () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  beforeEach(() => {
    cacheService.configure("LRU", 100);
  });

  it("serves health check and root endpoints", async () => {
    const root = await requestJson("/");
    assert.equal(root.status, 200);
    assert.equal(root.body.success, true);

    const health = await requestJson("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);
    assert.equal(health.body.status, "healthy");
  });

  it("loads news articles, supports keyword search, and caches valid responses", async () => {
    const firstAll = await requestJson("/api/news");
    assert.equal(firstAll.status, 200);
    assert.equal(firstAll.body.success, true);
    assert.equal(firstAll.body.totalArticles, 10);
    assert.equal(firstAll.body.cacheStatus, "MISS");
    assert.equal(Array.isArray(firstAll.body.data), true);

    const secondAll = await requestJson("/api/news");
    assert.equal(secondAll.status, 200);
    assert.equal(secondAll.body.cacheStatus, "HIT");

    const search = await requestJson("/api/news/search?keyword=cricket");
    assert.equal(search.status, 200);
    assert.equal(search.body.totalResults, 1);
    assert.equal(search.body.data[0].id, "N102");

    const missingKeyword = await requestJson("/api/news/search");
    assert.equal(missingKeyword.status, 400);
    assert.equal(missingKeyword.body.success, false);

    const firstArticle = await requestJson("/api/news/N101");
    assert.equal(firstArticle.status, 200);
    assert.equal(firstArticle.body.cacheStatus, "MISS");
    assert.equal(firstArticle.body.data.id, "N101");

    const secondArticle = await requestJson("/api/news/N101");
    assert.equal(secondArticle.status, 200);
    assert.equal(secondArticle.body.cacheStatus, "HIT");
  });

  it("does not negatively cache nonexistent news article IDs", async () => {
    const initialStats = cacheService.getStats();
    assert.equal(initialStats.cachedEntries, 0);

    const firstMissing = await requestJson("/api/news/NONEXISTENT");
    assert.equal(firstMissing.status, 404);
    assert.equal(firstMissing.body.success, false);
    assert.equal(firstMissing.body.cacheStatus, "MISS");
    assert.equal(cacheService.getStats().cachedEntries, 0);

    const secondMissing = await requestJson("/api/news/NONEXISTENT");
    assert.equal(secondMissing.status, 404);
    assert.equal(secondMissing.body.success, false);
    assert.equal(secondMissing.body.cacheStatus, "MISS");
    assert.equal(cacheService.getStats().cachedEntries, 0);
  });

  it("returns HTTP 400 for invalid simulation inputs", async () => {
    const invalidPayloads = [
      {},
      { capacity: 0, workloadType: "normalNews" },
      { capacity: -3, workloadType: "normalNews" },
      { capacity: 1.5, workloadType: "normalNews" },
      { capacity: "5", workloadType: "normalNews" },
      { capacity: 5, workloadType: "unknownType" },
      { capacity: 5, policies: [], workloadType: "normalNews" },
      { capacity: 5, policies: ["INVALID"], workloadType: "normalNews" },
      { capacity: 5, requests: ["article:1", null] },
      { capacity: 5, requests: "not-an-array" },
      { capacity: 5, requests: ["a"], workloadType: "normalNews" },
      { capacity: 5, scenario: "normal", workloadType: "normalNews" },
      { capacity: 5, scenario: "invalidScenario", requestCount: 10 },
      { capacity: 5, scenario: "normal", requestCount: 0 },
      {
        capacity: 5,
        workloadType: "breakingNewsExplosion",
        workloadOptions: { requests: 100, burstStart: 80, burstLength: 30 },
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await requestJson("/api/simulations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert.equal(
        res.status,
        400,
        `Expected 400 for ${JSON.stringify(payload)}, got ${res.status}: ${res.body.message}`
      );
      assert.equal(res.body.success, false);
    }

    const malformedJson = await requestJson("/api/simulations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(malformedJson.status, 400);
    assert.equal(malformedJson.body.success, false);
  });

  it("executes FIFO, LRU, and LFU over identical request sequences and reports exact metrics", async () => {
    const requests = ["article:1", "article:1", "article:2", "article:3", "article:1"];
    const customSim = await requestJson("/api/simulations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        capacity: 2,
        policies: ["FIFO", "LRU", "LFU"],
        includeSteps: true,
        requests,
      }),
    });

    assert.equal(customSim.status, 200);
    assert.equal(customSim.body.success, true);

    const { data } = customSim.body;
    assert.equal(data.capacity, 2);
    assert.equal(data.totalRequests, 5);
    assert.deepEqual(data.bestByHitRate, ["LFU"]);

    // Verify all three policies processed the identical 5-request sequence with expected differences:
    // FIFO: M, H, M, M(evict 1), M(evict 2) -> 1 hit, 4 misses, 2 evictions, 20%
    // LRU:  M, H, M, M(evict 1), M(evict 2) -> 1 hit, 4 misses, 2 evictions, 20%
    // LFU:  M, H, M, M(evict 2), H          -> 2 hits, 3 misses, 1 eviction, 40%
    assert.equal(data.results.FIFO.hits, 1);
    assert.equal(data.results.FIFO.misses, 4);
    assert.equal(data.results.FIFO.evictions, 2);
    assert.equal(data.results.FIFO.hitRate, 20);
    assert.equal(data.results.FIFO.missRate, 80);
    assert.equal(data.results.FIFO.steps.length, 5);

    assert.equal(data.results.LRU.hits, 1);
    assert.equal(data.results.LRU.misses, 4);
    assert.equal(data.results.LRU.evictions, 2);
    assert.equal(data.results.LRU.hitRate, 20);
    assert.equal(data.results.LRU.missRate, 80);
    assert.equal(data.results.LRU.steps.length, 5);

    assert.equal(data.results.LFU.hits, 2);
    assert.equal(data.results.LFU.misses, 3);
    assert.equal(data.results.LFU.evictions, 1);
    assert.equal(data.results.LFU.hitRate, 40);
    assert.equal(data.results.LFU.missRate, 60);
    assert.equal(data.results.LFU.steps.length, 5);

    const workloadConfigs = [
      {
        workloadType: "normalNews",
        workloadOptions: { requests: 250, articles: 40, seed: 42 },
      },
      {
        workloadType: "trendingNews",
        workloadOptions: {
          requests: 250,
          articles: 40,
          trendingArticles: 5,
          trendingProbability: 0.8,
          seed: 42,
        },
      },
      {
        workloadType: "breakingNewsExplosion",
        workloadOptions: {
          requests: 250,
          articles: 40,
          breakingArticleId: 1,
          burstStart: 80,
          burstLength: 60,
          seed: 42,
        },
      },
      {
        workloadType: "multipleBreakingStories",
        workloadOptions: {
          requests: 250,
          articles: 40,
          breakingArticles: 5,
          burstStart: 80,
          burstLength: 80,
          seed: 42,
        },
      },
    ];

    for (const { workloadType, workloadOptions } of workloadConfigs) {
      const res = await requestJson("/api/simulations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          capacity: 10,
          policies: ["LRU", "LFU", "FIFO"],
          workloadType,
          workloadOptions,
        }),
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.totalRequests, 250);
      assert.deepEqual(Object.keys(res.body.data.results), ["LRU", "LFU", "FIFO"]);
      for (const policy of ["LRU", "LFU", "FIFO"]) {
        const stats = res.body.data.results[policy];
        assert.equal(stats.hits + stats.misses, 250);
        assert.equal(stats.totalRequests, 250);
        assert.ok(stats.hitRate >= 0 && stats.hitRate <= 100);
      }
    }

    for (const scenario of ["normal", "trending", "breakingNews"]) {
      const res = await requestJson("/api/simulations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          capacity: 4,
          policies: ["LRU", "LFU", "FIFO"],
          scenario,
          requestCount: 100,
        }),
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.totalRequests, 100);
      assert.equal(res.body.data.workload.type, scenario);
      assert.deepEqual(Object.keys(res.body.data.results), ["LRU", "LFU", "FIFO"]);
    }
  });
});
