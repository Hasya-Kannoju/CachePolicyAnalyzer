
const productService = require("../services/productService");
const cacheService = require("../services/cacheService");

// GET all products
async function getProducts(req, res, next) {
    try {
        const result = await productService.getProducts();

        res.status(200).json({
            success: true,
            count: result.data.length,
            cacheStatus: result.cacheStatus,
            data: result.data
        });
    } catch (error) {
        next(error);
    }
}

// GET product by ID
async function getProductById(req, res, next) {
    try {
        const result = await productService.getProductById(
            req.params.id
        );

        res.status(200).json({
            success: true,
            cacheStatus: result.cacheStatus,
            data: result.data
        });
    } catch (error) {
        next(error);
    }
}

// SEARCH products
async function searchProducts(req, res, next) {
    try {
        const { q, category } = req.query;

        const result = await productService.searchProducts(
            q,
            category
        );

        res.status(200).json({
            success: true,
            count: result.data.length,
            cacheStatus: result.cacheStatus,
            data: result.data
        });
    } catch (error) {
        next(error);
    }
}

// CREATE product
async function createProduct(req, res, next) {
    try {
        const product = await productService.createProduct(req.body);

        res.status(201).json({
            success: true,
            message: "Product created successfully.",
            data: product
        });
    } catch (error) {
        next(error);
    }
}

// GET cache statistics
function getCacheStats(req, res) {
    res.status(200).json({
        success: true,
        data: cacheService.getStats()
    });
}

// CLEAR cache
function clearCache(req, res) {
    res.status(200).json({
        success: true,
        message: "Cache cleared successfully.",
        data: cacheService.clear()
    });
}

// CHANGE cache policy
function configureCache(req, res, next) {
    try {
        const { policy, capacity } = req.body;

        const result = cacheService.configure(policy, capacity);

        res.status(200).json({
            success: true,
            message: "Cache configuration updated.",
            data: result
        });
    } catch (error) {
        error.statusCode = 400;
        next(error);
    }
}

module.exports = {
    getProducts,
    getProductById,
    searchProducts,
    createProduct,
    getCacheStats,
    clearCache,
    configureCache
};

