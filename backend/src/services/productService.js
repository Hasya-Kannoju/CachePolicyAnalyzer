

const productModel = require("../models/productModel");
const cacheService = require("./cacheService");

// Get all products through the cache.
async function getProducts() {
    return await cacheService.getOrLoad(
        "products:all",
        () => productModel.getAllProducts()
    );
}

// Get one product by ID through the cache.
async function getProductById(id) {
    const productId = Number(id);

    if (!Number.isInteger(productId) || productId <= 0) {
        const error = new Error("Invalid product ID.");
        error.statusCode = 400;
        throw error;
    }

    return await cacheService.getOrLoad(
        `product:${productId}`,
        async () => {
            const product = await productModel.getProductById(productId);

            if (!product) {
                const error = new Error("Product not found.");
                error.statusCode = 404;
                throw error;
            }

            return product;
        }
    );
}

// Search products through the cache.
async function searchProducts(search, category) {
    if (typeof search !== "string" || !search.trim()) {
        const error = new Error("Search term is required.");
        error.statusCode = 400;
        throw error;
    }

    if (
        category !== undefined &&
        category !== null &&
        typeof category !== "string"
    ) {
        const error = new Error("Invalid category.");
        error.statusCode = 400;
        throw error;
    }

    const normalizedSearch = search.trim().toLowerCase();
    const normalizedCategory = category?.trim().toLowerCase() || "";

    const cacheKey = `search:${normalizedSearch}:category:${normalizedCategory}`;

    return await cacheService.getOrLoad(
        cacheKey,
        () => productModel.searchProducts(
            normalizedSearch,
            normalizedCategory || null
        )
    );
}

// Create product and invalidate old cached data.
async function createProduct(product) {
    if (!product || typeof product !== "object" || Array.isArray(product)) {
        const error = new Error("Invalid product data.");
        error.statusCode = 400;
        throw error;
    }

    const { name, category, price, stock } = product;

    if (
        typeof name !== "string" ||
        !name.trim() ||
        typeof category !== "string" ||
        !category.trim()
    ) {
        const error = new Error(
            "Product name and category are required."
        );
        error.statusCode = 400;
        throw error;
    }

    if (
        price === undefined ||
        price === null ||
        price === "" ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0
    ) {
        const error = new Error("Valid product price is required.");
        error.statusCode = 400;
        throw error;
    }

    if (
        stock !== undefined &&
        (!Number.isInteger(Number(stock)) || Number(stock) < 0)
    ) {
        const error = new Error(
            "Stock must be a non-negative integer."
        );
        error.statusCode = 400;
        throw error;
    }

    const createdProduct = await productModel.createProduct({
        ...product,
        name: name.trim(),
        category: category.trim()
    });

    // Remove stale product and search results.
    cacheService.clear();

    return createdProduct;
}

module.exports = {
    getProducts,
    getProductById,
    searchProducts,
    createProduct
};
