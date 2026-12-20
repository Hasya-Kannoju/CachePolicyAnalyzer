const newsArticles = require("../data/newsArticles");
const { createHttpError } = require("../utils/httpError");
const { createRng } = require("../../../algorithms/workloads/prng");
const { LIMITS } = require("../utils/limits");

// Generate a random article ID from a list.
const randomArticle = (articles, random) => {
    const index = Math.floor(random() * articles.length);
    return articles[index].id;
};

// Generate a request sequence for news traffic.
const generateNewsWorkload = (options = {}) => {
    if (!options || typeof options !== "object" || Array.isArray(options)) {
        throw createHttpError(400, "Workload options must be a plain object.");
    }

    const {
        scenario = "normal",
        requestCount = 1000,
        seed = 42
    } = options;

    if (!Number.isInteger(seed)) {
        throw createHttpError(400, "seed must be an integer.");
    }

    const random = createRng(seed);

    if (!Number.isInteger(requestCount) || requestCount <= 0) {
        throw createHttpError(400, "requestCount must be a positive integer.");
    }

    if (requestCount > LIMITS.MAX_REQUESTS) {
        throw createHttpError(
            400,
            `requestCount must be at most ${LIMITS.MAX_REQUESTS}.`
        );
    }

    if (!["normal", "trending", "breakingNews"].includes(scenario)) {
        throw createHttpError(
            400,
            "Invalid scenario. Choose normal, trending, or breakingNews."
        );
    }

    const highPriority = newsArticles.filter(
        article => article.priority === "high"
    );

    const mediumPriority = newsArticles.filter(
        article => article.priority === "medium"
    );

    const lowPriority = newsArticles.filter(
        article => article.priority === "low"
    );

    const requests = [];

    for (let i = 0; i < requestCount; i++) {
        let selectedArticle;

        // Scenario 1: Normal traffic
        if (scenario === "normal") {
            selectedArticle = randomArticle(newsArticles, random);
        }

        // Scenario 2: Trending news
        else if (scenario === "trending") {
            // 70% requests target high-priority articles.
            if (random() < 0.7) {
                selectedArticle = randomArticle(highPriority, random);
            } else {
                selectedArticle = randomArticle(newsArticles, random);
            }
        }

        // Scenario 3: Breaking news traffic
        else if (scenario === "breakingNews") {
            // 85% requests target high-priority articles.
            if (random() < 0.85) {
                selectedArticle = randomArticle(highPriority, random);
            } else {
                selectedArticle = randomArticle([
                    ...mediumPriority,
                    ...lowPriority
                ], random);
            }
        }

        requests.push(`news:${selectedArticle}`);
    }

    return requests;
};

module.exports = { generateNewsWorkload };
