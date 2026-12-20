
const {
    searchNews,
    getAllNews,
    getNewsById
} = require("../services/newsSearchService");

const cacheService = require("../services/cacheService");
const { LIMITS } = require("../utils/limits");

// Searches get their own small cache so arbitrary keywords cannot push articles out of the main one.
const searchCache = new cacheService.CacheService(20, "LRU");

// Get all news articles
const fetchAllNews = async (req, res) => {
    try {
        const result = await cacheService.getOrLoad(
            "news:all",
            async () => getAllNews()
        );

        res.status(200).json({
            success: true,
            message: "News articles fetched successfully",
            totalArticles: result.data.length,
            cacheStatus: result.cacheStatus,
            cacheStats: cacheService.getStats(),
            data: result.data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to fetch news articles"
        });
    }
};

// Search news using keywords
const searchNewsArticles = async (req, res) => {
    try {
        const { keyword } = req.query;

        if (typeof keyword !== "string" || !keyword.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please provide a search keyword"
            });
        }

        const searchTerm = keyword.trim().toLowerCase();

        if (searchTerm.length > LIMITS.MAX_SEARCH_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Search keyword must be at most ${LIMITS.MAX_SEARCH_LENGTH} characters`
            });
        }

        const result = await searchCache.getOrLoad(
            `news:search:${searchTerm}`,
            async () => searchNews(searchTerm)
        );

        res.status(200).json({
            success: true,
            searchTerm: searchTerm,
            totalResults: result.data.length,
            cacheStatus: result.cacheStatus,
            cacheStats: searchCache.getStats(),
            data: result.data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "News search failed"
        });
    }
};

// Get individual article
const fetchNewsById = async (req, res) => {
    try {
        const id = req.params.id;

        const result = await cacheService.getOrLoad(
            `news:${id}`,
            async () => getNewsById(id)
        );

        if (!result.data) {
            return res.status(404).json({
                success: false,
                message: "News article not found",
                cacheStatus: result.cacheStatus
            });
        }

        res.status(200).json({
            success: true,
            message: "News article fetched successfully",
            cacheStatus: result.cacheStatus,
            cacheStats: cacheService.getStats(),
            data: result.data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to fetch article"
        });
    }
};

module.exports = {
    fetchAllNews,
    searchNewsArticles,
    fetchNewsById
};

