
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const healthRoutes = require("./routes/healthRoutes");
const simulationRoutes = require("./routes/simulationRoutes");
const newsRoutes = require("./routes/newsRoutes");
const errorHandler = require("./middleware/errorhandler");

const app = express();


// Set CORS_ORIGIN (comma-separated) to restrict browser access; unset allows any origin.
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
    : null;

app.use(cors(allowedOrigins ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));


app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Breaking News Cache Optimizer Backend is running!"
    });
});


app.use("/api/health", healthRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/simulations", simulationRoutes);
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found"
    });
});


app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
        console.log("Breaking News Cache Optimizer Backend started successfully!");
    });
}

module.exports = app;
