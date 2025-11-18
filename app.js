import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import githubRoutes from "./routes/githubRoute.js";
import queryRoutes from "./routes/queryRoute.js";

// Load environment variables from .env file
dotenv.config();

// Initialize the Express application
const app = express();

// Middleware
// Enable JSON body parsing 
app.use(express.json());

// Enable Cross-Origin secure communication with the frontend
app.use(cors({
    origin: "http://localhost:4200",
    credentials: true
}));

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.error("Mongo Connection Failed:", err));

// Routes
app.use("/github", githubRoutes);
app.use("/query", queryRoutes);

// root route
app.get("/", (req, res) => {
    res.send("SRED.IO Backend is running!");
});

// Start the server and listen
app.listen(process.env.PORT, () => {
    console.log(`Server running on http://localhost:${process.env.PORT}`);
});
