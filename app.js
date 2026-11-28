import "dotenv/config";

import express from "express";
import morgan from "morgan";
import pool from "./config/db.js";
import movieRouter from "./routes/movies.js";
import notFoundHandler from "./middleware/notFoundHandler.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());
app.use(morgan("dev"));

// GET /health/database - check the database connection
app.get("/health/database", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT NOW() AS database_time");

    res.json({
      status: "ok",
      databaseTime: result.rows[0].database_time,
    });
  } catch (error) {
    next(error);
  }
});

// Movie routes
app.use("/movies", movieRouter);

// Fallback and error handling (must be after all routes)
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, (error) => {
  if (error) {
    console.error("Server could not start:", error.message);
    process.exit(1);
  }
  console.log(`Server is running on http://localhost:${PORT}`);
});