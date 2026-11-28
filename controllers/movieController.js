import * as movieModel from "../models/movieModel.js";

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

// GET /movies
export async function getMovies(req, res, next) {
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

    if (
      sortBy !== undefined &&
      sortBy !== "id" &&
      sortBy !== "year" &&
      sortBy !== "title"
    ) {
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

    const movies = await movieModel.findAll({
      director: director !== undefined ? director.trim() : undefined,
      year: yearNumber,
      minYear: minYearNumber,
      sortBy: sortBy,
    });

    res.status(200).json(movies);
  } catch (error) {
    next(error);
  }
}

// GET /movies/:id
export async function getMovieById(req, res, next) {
  try {
    const movie = await movieModel.findById(res.locals.movieId);

    if (movie === null) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(movie);
  } catch (error) {
    next(error);
  }
}

// POST /movies
export async function addMovie(req, res, next) {
  try {
    const body = req.body || {};
    const errors = validateMovie(body, false);

    if (errors.length > 0) {
      return sendValidationError(res, errors);
    }

    const movie = await movieModel.create({
      title: body.title.trim(),
      director: body.director.trim(),
      year: body.year,
    });

    res.status(201).location(`/movies/${movie.id}`).json(movie);
  } catch (error) {
    next(error);
  }
}

// PUT /movies/:id
export async function replaceMovie(req, res, next) {
  try {
    const body = req.body || {};
    const errors = validateMovie(body, false);

    if (errors.length > 0) {
      return sendValidationError(res, errors);
    }

    const movie = await movieModel.replace(res.locals.movieId, {
      title: body.title.trim(),
      director: body.director.trim(),
      year: body.year,
    });

    if (movie === null) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(movie);
  } catch (error) {
    next(error);
  }
}

// PATCH /movies/:id
export async function updateMovie(req, res, next) {
  try {
    const body = req.body || {};
    const errors = validateMovie(body, true);

    if (errors.length > 0) {
      return sendValidationError(res, errors);
    }

    const updates = {};

    for (const field of ["title", "director", "year"]) {
      if (body[field] !== undefined) {
        updates[field] =
          typeof body[field] === "string" ? body[field].trim() : body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return sendValidationError(res, [
        "at least one of title, director or year must be provided",
      ]);
    }

    const movie = await movieModel.update(res.locals.movieId, updates);

    if (movie === null) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(movie);
  } catch (error) {
    next(error);
  }
}

// DELETE /movies/:id
export async function deleteMovie(req, res, next) {
  try {
    const deleted = await movieModel.remove(res.locals.movieId);

    if (!deleted) {
      return sendMovieNotFound(res);
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}