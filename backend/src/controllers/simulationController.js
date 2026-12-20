
const { randomInt } = require("crypto");
const { createSimulation } = require("../services/simulationService");
const {
    generateNewsWorkload
} = require("../services/newsWorkloadGenerator");
const { saveRun, getRun } = require("../services/runStore");
const { createHttpError } = require("../utils/httpError");

/**
 * Handle cache simulation requests.
 */
const runCacheSimulation = (req, res, next) => {
    try {
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            throw createHttpError(400, "Request body must be a JSON object.");
        }

        const {
            capacity,
            policies,
            includeSteps,
            requests,
            workloadType,
            workloadOptions,
            scenario,
            seed,
            requestCount = 1000
        } = req.body;

        let result;

        // News traffic simulation
        if (scenario !== undefined) {
            if (requests !== undefined || workloadType !== undefined) {
                throw createHttpError(
                    400,
                    "Provide either a news scenario, custom requests, or an existing workloadType."
                );
            }

            // Pick a seed when none is given and report it, so any run can be repeated exactly.
            const usedSeed = seed === undefined ? randomInt(0, 2 ** 31) : seed;

            const newsRequests = generateNewsWorkload({
                scenario,
                requestCount,
                seed: usedSeed
            });

            result = createSimulation({
                capacity,
                policies,
                includeSteps,
                requests: newsRequests
            });

            result.workload = {
                type: scenario,
                requestCount: newsRequests.length,
                options: { seed: usedSeed }
            };
        }

        // Existing simulation functionality
        else {
            result = createSimulation({
                capacity,
                policies,
                includeSteps,
                requests,
                workloadType,
                workloadOptions
            });
        }

        // Runs with step data can be fetched again later using their runId.
        if (includeSteps === true) {
            saveRun(result);
        }

        res.status(200).json({
            success: true,
            message: "Cache simulation completed successfully!",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

/**
 * Return a recent run recorded with steps.
 */
const fetchSimulationRun = (req, res) => {
    const run = getRun(req.params.id);

    if (!run) {
        return res.status(404).json({
            success: false,
            message: "Simulation run not found. Recent runs are kept in memory and are lost when the server restarts."
        });
    }

    res.status(200).json({
        success: true,
        message: "Simulation run fetched successfully",
        data: run
    });
};

module.exports = { runCacheSimulation, fetchSimulationRun };
