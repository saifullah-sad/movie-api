require("dotenv").config();

const express = require("express");
const morgan = require("morgan");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

function simpleLogger(req, res, next) {
  console.log(req.method, req.originalUrl);
  next();
}

app.use(morgan("dev"));

function validateMovie(body, partial = false) {
  const errors = [];
  const maximumYear = new Date().getFullYear() + 5;

  if (!partial && body.title === undefined) {
    errors.push("title is required");
  }

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length === 0) {
      errors.push("title must be a non-empty string");
    } else if (body.title.trim().length > 200) {
      errors.push("title must be at most 200 characters");
    }
  }

  if (!partial && body.director === undefined) {
    errors.push("director is required");
  }

  if (body.director !== undefined) {
    if (
      typeof body.director !== "string" ||
      body.director.trim().length === 0
    ) {
      errors.push("director must be a non-empty string");
    } else if (body.director.trim().length > 200) {
      errors.push("director must be at most 200 characters");
    }
  }

  if (!partial && body.year === undefined) {
    errors.push("year is required");
  }

  if (
    body.year !== undefined &&
    (!Number.isInteger(body.year) ||
      body.year < 1888 ||
      body.year > maximumYear)
  ) {
    errors.push("year must be a valid integer");
  }

  return errors;
}

function sendValidationError(res, details) {
  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Movie data is invalid",
      details: details,
    },
  });
}

function sendMovieNotFound(res) {
  return res.status(404).json({
    error: {
      code: "MOVIE_NOT_FOUND",
      message: "Movie not found",
    },
  });
}

function parseId(idParam) {
  if (!/^\d+$/.test(idParam)) {
    return null;
  }

  const id = Number(idParam);

  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    return null;
  }

  return id;
}

function sendInvalidId(res) {
  return res.status(400).json({
    error: {
      code: "INVALID_ID",
      message: "Movie id must be a positive whole number",
    },
  });
}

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

// GET /movies - return movies from PostgreSQL
app.get("/movies", async (req, res, next) => {
  try {
    const { director, year, minYear, sortBy } = req.query;
    const details = [];

    if (
      director !== undefined &&
      (typeof director !== "string" || director.trim().length === 0)
    ) {
      details.push("director must be a non-empty string");
    }

    let yearNumber;
    if (year !== undefined) {
      if (typeof year !== "string" || !/^\d{1,4}$/.test(year.trim())) {
        details.push("year must be a whole number");
      } else {
        yearNumber = Number(year.trim());
      }
    }

    let minYearNumber;
    if (minYear !== undefined) {
      if (typeof minYear !== "string" || !/^\d{1,4}$/.test(minYear.trim())) {
        details.push("minYear must be a whole number");
      } else {
        minYearNumber = Number(minYear.trim());
      }
    }

    // Allow-list: only these names can become part of the SQL text
    const sortColumns = {
      id: "id",
      year: "release_year",
      title: "title",
    };

    if (sortBy !== undefined && !Object.hasOwn(sortColumns, sortBy)) {
      details.push("sortBy must be id, year or title");
    }

    if (details.length > 0) {
      return res.status(400).json({
        error: {
          code: "INVALID_QUERY_PARAMETER",
          message: "Query parameters are invalid",
          details: details,
        },
      });
    }

    const conditions = [];
    const values = [];

    if (director !== undefined) {
      values.push(director.trim());
      conditions.push(`LOWER(director) = LOWER($${values.length})`);
    }

    if (yearNumber !== undefined) {
      values.push(yearNumber);
      conditions.push(`release_year = $${values.length}`);
    }

    if (minYearNumber !== undefined) {
      values.push(minYearNumber);
      conditions.push(`release_year >= $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const orderColumn = sortColumns[sortBy || "id"];

    const result = await pool.query(
      `SELECT
          id,
          title,
          director,
          release_year AS year
       FROM movies
       ${whereClause}
       ORDER BY ${orderColumn}, id`,
      values
    );

    res.status(200).json(result.rows);
  } catch (error) {
    next(error);
  }
});

// GET /movies/:id - return one movie from PostgreSQL
app.get("/movies/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);

    if (id === null) {
      return sendInvalidId(res);
    }

    const result = await pool.query(
      `SELECT
          id,
          title,
          director,
          release_year AS year
       FROM movies
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /movies - create a movie in PostgreSQL
app.post("/movies", async (req, res, next) => {
  try {
    const body = req.body || {};
    const errors = validateMovie(body, false);

    if (errors.length > 0) {
      return sendValidationError(res, errors);
    }

    const result = await pool.query(
      `INSERT INTO movies (title, director, release_year)
       VALUES ($1, $2, $3)
       RETURNING
          id,
          title,
          director,
          release_year AS year`,
      [body.title.trim(), body.director.trim(), body.year]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// PUT /movies/:id - full replacement
app.put("/movies/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);

    if (id === null) {
      return sendInvalidId(res);
    }

    const body = req.body || {};
    const errors = validateMovie(body, false);

    if (errors.length > 0) {
      return sendValidationError(res, errors);
    }

    const result = await pool.query(
      `UPDATE movies
       SET
          title = $1,
          director = $2,
          release_year = $3
       WHERE id = $4
       RETURNING
          id,
          title,
          director,
          release_year AS year`,
      [body.title.trim(), body.director.trim(), body.year, id]
    );

    if (result.rows.length === 0) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// PATCH /movies/:id - partial update with controlled dynamic SQL
app.patch("/movies/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);

    if (id === null) {
      return sendInvalidId(res);
    }

    const body = req.body || {};
    const errors = validateMovie(body, true);

    if (errors.length > 0) {
      return sendValidationError(res, errors);
    }

    // Allow-list: only these column names can become part of the SQL text
    const allowedFields = {
      title: "title",
      director: "director",
      year: "release_year",
    };

    const setClauses = [];
    const values = [];

    for (const [bodyField, column] of Object.entries(allowedFields)) {
      if (body[bodyField] !== undefined) {
        const value =
          typeof body[bodyField] === "string"
            ? body[bodyField].trim()
            : body[bodyField];

        values.push(value);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    if (setClauses.length === 0) {
      return sendValidationError(res, [
        "at least one of title, director or year must be provided",
      ]);
    }

    values.push(id);

    const result = await pool.query(
      `UPDATE movies
       SET ${setClauses.join(", ")}
       WHERE id = $${values.length}
       RETURNING
          id,
          title,
          director,
          release_year AS year`,
      values
    );

    if (result.rows.length === 0) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// DELETE /movies/:id
app.delete("/movies/:id", async (req, res, next) => {
  try {
    const id = parseId(req.params.id);

    if (id === null) {
      return sendInvalidId(res);
    }

    const result = await pool.query(
      `DELETE FROM movies
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return sendMovieNotFound(res);
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Unknown route middleware
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "The requested route does not exist",
    },
  });
});

// Error-handling middleware
app.use((err, req, res, next) => {

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "The request body is not valid JSON",
      },
    });
  }

  console.error(err);

  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected server error occurred",
    },
  });
});

app.listen(PORT, (error) => {
  if (error) {
    console.error("Server could not start:", error.message);
    process.exit(1);
  }
  console.log(`Server is running on http://localhost:${PORT}`);
});