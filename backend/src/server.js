
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const healthRoutes = require("./routes/healthRoutes");
const simulationRoutes = require("./routes/simulationRoutes");
const productRoutes = require("./routes/productRoutes");
const errorHandler = require("./middleware/errorhandler");

const app = express();


app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Cache Policy Analyzer Backend is running!"
    });
});


app.use("/api/health", healthRoutes);

app.use("/api/simulations", simulationRoutes);
app.use("/api/products", productRoutes);
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found"
    });
});


app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log("Cache Policy Analyzer Backend started successfully!");
});
