/**
 * Declarative Request Validation Helpers (`validate.middleware.js`)
 * Normalizes Fayda FIN (12-16 digits), TIN, phone numbers, and required fields.
 */

const { AppError } = require("./error.middleware");
const { isValidEmail, parsePositiveInt } = require("../utils/validators");

const FAYDA_FIN_REGEX = /^[0-9]{12,16}$/;
const TIN_REGEX = /^[A-Z0-9-]{8,20}$/;

function normalizeFaydaFin(raw) {
  if (raw === undefined || raw === null) return { fin: null, status: "UNVERIFIED" };
  const cleaned = String(raw).replace(/[\s-]+/g, "").trim();
  if (!cleaned) return { fin: null, status: "UNVERIFIED" };
  if (!FAYDA_FIN_REGEX.test(cleaned)) {
    throw new AppError(
      "Fayda National ID (FIN) must be 12 to 16 numeric digits (e.g., 12 digits on your Fayda card).",
      400,
    );
  }
  return { fin: cleaned, status: "FORMAT_VALIDATED" };
}

function validateRequiredStrings(body, fields) {
  for (const [key, label] of fields) {
    const val = body?.[key];
    if (typeof val !== "string" || !val.trim()) {
      throw new AppError(`${label} is required.`, 400);
    }
  }
}

function validateBody(schemaFn) {
  return (req, _res, next) => {
    try {
      schemaFn(req.body || {}, req);
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function parseIsoFutureDate(rawDate, label = "Date") {
  if (!rawDate) return null;
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(`Invalid ${label} provided.`, 400);
  }
  return d;
}

module.exports = {
  FAYDA_FIN_REGEX,
  TIN_REGEX,
  normalizeFaydaFin,
  validateRequiredStrings,
  validateBody,
  parseIsoFutureDate,
  isValidEmail,
  parsePositiveInt,
};
