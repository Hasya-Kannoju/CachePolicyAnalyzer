
const { createSimulation } = require("../services/simulationService");
const {
    generateNewsWorkload
} = require("../services/newsWorkloadGenerator");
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

            const newsRequests = generateNewsWorkload({
                scenario,
                requestCount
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
                options: null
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

        res.status(200).json({
            success: true,
            message: "Cache simulation completed successfully!",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

module.exports = { runCacheSimulation };

