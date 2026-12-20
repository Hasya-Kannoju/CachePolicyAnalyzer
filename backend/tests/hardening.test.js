"use strict";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

const app = require("../src/server");
const { clearRuns, MAX_STORED_RUNS } = require("../src/services/runStore");

let server;
let baseUrl;

async function post(path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

async function get(path) {
  const response = await fetch(`${baseUrl}${path}`);
  return { status: response.status, body: await response.json() };
}

describe("Backend limits, seeds, stored runs and search cache", () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it("rejects oversized simulations before doing any work", async () => {
    const tooMany = await post("/api/simulations", {
      capacity: 5,
      workloadType: "normalNews",
      workloadOptions: { requests: 5_000_000, articles: 50 },
    });
    assert.equal(tooMany.status, 400);
    assert.match(tooMany.body.message, /at most 20000/);

    const hugeCustom = await post("/api/simulations", {
      capacity: 5,
      requests: Array.from({ length: 20001 }, (_, i) => `article:${i}`),
    });
    assert.equal(hugeCustom.status, 400);

    const hugeCapacity = await post("/api/simulations", {
      capacity: 10_000_000,
      workloadType: "normalNews",
      workloadOptions: { requests: 10, articles: 5 },
    });
    assert.equal(hugeCapacity.status, 400);

    const hugeScenario = await post("/api/simulations", {
      capacity: 5,
      scenario: "normal",
      requestCount: 5_000_000,
    });
    assert.equal(hugeScenario.status, 400);
  });

  it("rejects step recording that would produce an enormous response", async () => {
    const res = await post("/api/simulations", {
      capacity: 2000,
      includeSteps: true,
      workloadType: "normalNews",
      workloadOptions: { requests: 20000, articles: 3000 },
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /too large/);

    const withoutSteps = await post("/api/simulations", {
      capacity: 2000,
      includeSteps: false,
      workloadType: "normalNews",
      workloadOptions: { requests: 20000, articles: 3000 },
    });
    assert.equal(withoutSteps.status, 200);
  });

  it("makes news scenarios repeatable with a seed and reports the seed used", async () => {
    const payload = { capacity: 4, scenario: "trending", requestCount: 200, includeSteps: false, seed: 7 };
    const a = await post("/api/simulations", payload);
    const b = await post("/api/simulations", payload);
    assert.equal(a.status, 200);
    assert.deepEqual(a.body.data.results.LRU.hits, b.body.data.results.LRU.hits);
    assert.deepEqual(a.body.data.results.LFU.hits, b.body.data.results.LFU.hits);
    assert.deepEqual(a.body.data.workload.options, { seed: 7 });

    const unseeded = await post("/api/simulations", { ...payload, seed: undefined });
    assert.equal(unseeded.status, 200);
    assert.ok(Number.isInteger(unseeded.body.data.workload.options.seed));

    const badSeed = await post("/api/simulations", { ...payload, seed: "x" });
    assert.equal(badSeed.status, 400);
  });

  it("adds a comparison against FIFO to every simulation", async () => {
    const res = await post("/api/simulations", {
      capacity: 2,
      requests: ["article:1", "article:1", "article:2", "article:3", "article:1"],
    });
    assert.equal(res.status, 200);
    const { comparison } = res.body.data;
    assert.equal(comparison.baseline, "FIFO");
    assert.equal(comparison.policies.LFU.pointsGained, 20);
    assert.equal(comparison.policies.LFU.relativeImprovement, 100);
    assert.equal(comparison.policies.LRU.pointsGained, 0);

    const noBaseline = await post("/api/simulations", {
      capacity: 2,
      policies: ["LRU", "LFU"],
      requests: ["a", "b", "a"],
    });
    assert.equal(noBaseline.body.data.comparison, undefined);
  });

  it("stores runs recorded with steps and serves them by runId", async () => {
    clearRuns();
    const run = await post("/api/simulations", {
      capacity: 3,
      includeSteps: true,
      requests: ["a", "b", "c", "a"],
    });
    const { runId } = run.body.data;
    assert.match(runId, /^[0-9a-f-]{36}$/);

    const fetched = await get(`/api/simulations/${runId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.results.LRU.steps.length, 4);
    assert.equal(fetched.body.data.runId, runId);

    const noSteps = await post("/api/simulations", { capacity: 3, requests: ["a", "b"] });
    assert.equal(noSteps.body.data.runId, undefined);

    assert.equal((await get("/api/simulations/not-a-real-id")).status, 404);
    assert.equal((await get("/api/simulations/00000000-0000-0000-0000-000000000000")).status, 404);
  });

  it("keeps only the most recent stored runs", async () => {
    clearRuns();
    const first = await post("/api/simulations", { capacity: 2, includeSteps: true, requests: ["a"] });
    for (let i = 0; i < MAX_STORED_RUNS; i += 1) {
      await post("/api/simulations", { capacity: 2, includeSteps: true, requests: ["a"] });
    }
    assert.equal((await get(`/api/simulations/${first.body.data.runId}`)).status, 404);
  });

  it("keeps searches out of the main article cache and bounds keyword length", async () => {
    const cacheService = require("../src/services/cacheService");
    cacheService.configure("LRU", 100);

    for (const word of ["cricket", "policy", "market", "rain"]) {
      const res = await get(`/api/news/search?keyword=${word}`);
      assert.equal(res.status, 200);
    }
    assert.equal(cacheService.getStats().cachedEntries, 0);

    const repeat = await get("/api/news/search?keyword=cricket");
    assert.equal(repeat.body.cacheStatus, "HIT");

    const long = await get(`/api/news/search?keyword=${"x".repeat(101)}`);
    assert.equal(long.status, 400);

    const repeated = await get("/api/news/search?keyword=a&keyword=b");
    assert.equal(repeated.status, 400);
  });

  it("accepts a long custom sequence within the limits", async () => {
    const requests = Array.from({ length: 20000 }, (_, i) => `article:${i % 50}`);
    const res = await post("/api/simulations", { capacity: 10, requests });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.totalRequests, 20000);
  });
});
