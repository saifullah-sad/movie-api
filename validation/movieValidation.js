import Joi from "joi";

const maximumYear = new Date().getFullYear() + 5;

const title = Joi.string().trim().min(1).max(255);
const director = Joi.string().trim().min(1).max(255);

// strict(): the year must really be a number, not a string like "2016"
const year = Joi.number().strict().integer().min(1888).max(maximumYear);

// POST and PUT: all fields are required
export const movieCreateSchema = Joi.object({
  title: title.required(),
  director: director.required(),
  year: year.required(),
}).unknown(false);

// PATCH: all fields are optional, but at least one is required
export const movieUpdateSchema = Joi.object({
  title: title,
  director: director,
  year: year,
})
  .min(1)
  .unknown(false)
  .messages({
    "object.min": "at least one of title, director or year must be provided",
  });