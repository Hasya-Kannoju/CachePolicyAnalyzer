
const pool = require("../config/db");

async function getAllProducts() {
    const result = await pool.query(
        "SELECT * FROM products ORDER BY id"
    );

    return result.rows;
}


async function getProductById(id) {
    const result = await pool.query(
        "SELECT * FROM products WHERE id = $1",
        [id]
    );

    return result.rows[0];
}


async function searchProducts(search, category) {
    let query = `
        SELECT * FROM products
        WHERE (
            name ILIKE $1
            OR description ILIKE $1
        )
    `;

    const values = [`%${search}%`];

    if (category) {
        query += " AND category ILIKE $2";
        values.push(category);
    }

    query += " ORDER BY id";

    const result = await pool.query(query, values);

    return result.rows;
}


async function createProduct(product) {
    const {
        name,
        description,
        category,
        price,
        stock,
        image_url
    } = product;

    const result = await pool.query(
        `INSERT INTO products
        (name, description, category, price, stock, image_url)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
            name,
            description || null,
            category,
            price,
            stock ?? 0,
            image_url || null
        ]
    );

    return result.rows[0];
}

module.exports = {
    getAllProducts,
    getProductById,
    searchProducts,
    createProduct
};
