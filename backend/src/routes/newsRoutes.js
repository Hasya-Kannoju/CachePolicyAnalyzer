
const express = require("express");

const router = express.Router();

const {
    fetchAllNews,
    searchNewsArticles,
    fetchNewsById
} = require("../controllers/newsController");

// GET all news
router.get("/", fetchAllNews);

// GET news by keyword
router.get("/search", searchNewsArticles);

// GET individual news article
router.get("/:id", fetchNewsById);

module.exports = router;

