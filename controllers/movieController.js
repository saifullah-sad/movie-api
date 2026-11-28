import * as movieModel from "../models/movieModel.js";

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

// POST /movies (req.body was already validated by Joi)
export async function addMovie(req, res, next) {
  try {
    const movie = await movieModel.create(req.body);

    res.status(201).location(`/movies/${movie.id}`).json(movie);
  } catch (error) {
    next(error);
  }
}

// PUT /movies/:id (req.body was already validated by Joi)
export async function replaceMovie(req, res, next) {
  try {
    const movie = await movieModel.replace(res.locals.movieId, req.body);

    if (movie === null) {
      return sendMovieNotFound(res);
    }

    res.status(200).json(movie);
  } catch (error) {
    next(error);
  }
}

// PATCH /movies/:id (req.body was already validated by Joi)
export async function updateMovie(req, res, next) {
  try {
    const movie = await movieModel.update(res.locals.movieId, req.body);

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