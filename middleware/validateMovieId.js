export default function validateMovieId(req, res, next) {
  const idParam = req.params.id;

  if (!/^\d+$/.test(idParam)) {
    return res.status(400).json({
      error: {
        code: "INVALID_ID",
        message: "Movie id must be a positive whole number",
      },
    });
  }

  const id = Number(idParam);

  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({
      error: {
        code: "INVALID_ID",
        message: "Movie id must be a positive whole number",
      },
    });
  }

  res.locals.movieId = id;
  next();
}