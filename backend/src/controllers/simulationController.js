
const { createSimulation } = require("../services/simulationService");
const {
    generateNewsWorkload
} = require("../services/newsWorkloadGenerator");

/**
 * Handle cache simulation requests.
 */
const runCacheSimulation = (req, res, next) => {
    try {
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
                throw new Error(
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

