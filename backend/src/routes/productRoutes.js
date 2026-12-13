
const express = require("express");
const router = express.Router();

const {
    getProducts,
    getProductById,
    searchProducts,
    createProduct,
    getCacheStats,
    clearCache,
    configureCache
} = require("../controllers/productController");

// Cache management routes
router.get("/cache/stats", getCacheStats);
router.post("/cache/configure", configureCache);
router.delete("/cache", clearCache);

// Product routes
router.get("/search", searchProducts);
router.get("/", getProducts);
router.get("/:id", getProductById);
router.post("/", createProduct);

module.exports = router;

