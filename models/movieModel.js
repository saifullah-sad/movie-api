import pool from "../config/db.js";

// Allow-list: only these names can become part of the SQL text
const sortColumns = {
  id: "id",
  year: "release_year",
  title: "title",
};

const allowedFields = {
  title: "title",
  director: "director",
  year: "release_year",
};

// filters: { director, year, minYear, sortBy } (already validated)
export async function findAll(filters = {}) {
  const { director, year, minYear, sortBy } = filters;

  const conditions = [];
  const values = [];

  if (director !== undefined) {
    values.push(director);
    conditions.push(`LOWER(director) = LOWER($${values.length})`);
  }

  if (year !== undefined) {
    values.push(year);
    conditions.push(`release_year = $${values.length}`);
  }

  if (minYear !== undefined) {
    values.push(minYear);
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

  return result.rows;
}

export async function findById(id) {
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

  return result.rows[0] || null;
}

export async function create(movie) {
  const result = await pool.query(
    `INSERT INTO movies (title, director, release_year)
     VALUES ($1, $2, $3)
     RETURNING
        id,
        title,
        director,
        release_year AS year`,
    [movie.title, movie.director, movie.year]
  );

  return result.rows[0];
}

export async function replace(id, movie) {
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
    [movie.title, movie.director, movie.year, id]
  );

  return result.rows[0] || null;
}

export async function update(id, updates) {
  const setClauses = [];
  const values = [];

  for (const [bodyField, column] of Object.entries(allowedFields)) {
    if (updates[bodyField] !== undefined) {
      values.push(updates[bodyField]);
      setClauses.push(`${column} = $${values.length}`);
    }
  }

  if (setClauses.length === 0) {
    return findById(id);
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

  return result.rows[0] || null;
}

export async function remove(id) {
  const result = await pool.query(
    `DELETE FROM movies
     WHERE id = $1
     RETURNING id`,
    [id]
  );

  return result.rows.length > 0;
}