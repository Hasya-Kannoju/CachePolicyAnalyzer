
const express = require("express");

const router = express.Router();

router.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        status: "healthy",
        message: "Cache Policy Analyzer API is working!"
    });
});

module.exports = router;
