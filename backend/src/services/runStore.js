const { randomUUID } = require("crypto");

// Recent runs recorded with steps, kept in memory so a page reload can fetch them again.
const MAX_STORED_RUNS = 10;
const ID_PATTERN = /^[0-9a-f-]{36}$/;
const runs = new Map();

function saveRun(data) {
    const id = randomUUID();
    data.runId = id;
    runs.set(id, data);

    while (runs.size > MAX_STORED_RUNS) {
        runs.delete(runs.keys().next().value);
    }
    return id;
}

function getRun(id) {
    return ID_PATTERN.test(String(id)) ? runs.get(id) : undefined;
}

function clearRuns() {
    runs.clear();
}

module.exports = { saveRun, getRun, clearRuns, MAX_STORED_RUNS };
