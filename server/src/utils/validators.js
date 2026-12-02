/**
 * Centralized input validation, enums, pagination & safe error utilities.
 */

const ALLOWED_CONTENT_TYPES = new Set([
  "NEWS",
  "ANNOUNCEMENT",
  "EVENT",
  "SERVICE",
  "TOURISM",
  "CULTURE",
  "DOCUMENT",
  "INITIATIVE",
]);

const ALLOWED_PRIORITY_LEVELS = new Set(["NORMAL", "HIGH", "URGENT"]);
const ALLOWED_FEEDBACK_STATUSES = new Set([
  "NEW",
  "UNDER_REVIEW",
  "RESPONDED",
  "CLOSED",
]);
const ALLOWED_USER_STATUSES = new Set(["ACTIVE", "INACTIVE", "SUSPENDED"]);
const ALLOWED_OFFICE_STATUSES = new Set(["ACTIVE", "INACTIVE"]);
const ALLOWED_REVIEW_DECISIONS = new Set(["APPROVED", "RETURNED", "REJECTED"]);
const ALLOWED_INITIATIVE_STATUSES = new Set([
  "PLANNING",
  "ONGOING",
  "COMPLETED",
]);
const ALLOWED_ANNOUNCEMENT_KINDS = new Set([
  "GENERAL_NOTICE",
  "PROCUREMENT_BID",
  "JOB_VACANCY",
  "DIRECTIVE",
]);
const ALLOWED_AWARD_STATUSES = new Set([
  "DRAFT",
  "PUBLISHED",
  "OPEN",
  "CLOSED",
  "UNDER_EVALUATION",
  "AWARDED",
  "CANCELLED",
]);
const ALLOWED_SERVICE_REQUEST_STATUSES = new Set([
  "SUBMITTED",
  "UNDER_VERIFICATION",
  "ACTION_REQUIRED",
  "APPROVED",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "REJECTED",
]);
const ALLOWED_APPOINTMENT_STATUSES = new Set([
  "BOOKED",
  "CHECKED_IN",
  "IN_SERVICE",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "RESCHEDULED",
]);
const ALLOWED_APPOINTMENT_SLOTS = [
  "08:30-10:00",
  "10:30-12:00",
  "13:30-15:00",
  "15:30-17:00",
];
const ALLOWED_EMPLOYMENT_TYPES = new Set([
  "FULL_TIME",
  "CONTRACT",
  "TEMPORARY",
  "INTERNSHIP",
]);
const ALLOWED_VACANCY_STATUSES = new Set([
  "DRAFT",
  "OPEN",
  "CLOSED",
  "ARCHIVED",
]);
const ALLOWED_VACANCY_APP_STATUSES = new Set([
  "SUBMITTED",
  "UNDER_SCREENING",
  "ELIGIBLE",
  "DISQUALIFIED",
  "SHORTLISTED",
  "EXAM",
  "INTERVIEW_SCHEDULED",
  "OFFER_EXTENDED",
  "SELECTED",
  "HIRED",
  "NOT_SELECTED",
]);
const ALLOWED_VENDOR_CATEGORIES = new Set([
  "WORKS_CONSTRUCTION",
  "GOODS_SUPPLY",
  "CONSULTANCY",
  "SERVICES",
]);
const ALLOWED_BID_SUBMISSION_STATUSES = new Set([
  "SUBMITTED",
  "UNDER_EVALUATION",
  "TECHNICAL_QUALIFIED",
  "SHORTLISTED",
  "AWARDED",
  "NOT_SELECTED",
  "DISQUALIFIED",
]);

function normalizePhoneDigits(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length >= 9) {
    return digits.slice(-9);
  }
  return digits;
}

function normalizePhoneLast9(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

function isValidEmail(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 150) return false;
  return EMAIL_REGEX.test(trimmed);
}

function isValidOptionalUrl(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return true;
  }
  try {
    const parsed = new URL(String(value).trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parsePositiveInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function parsePagination(query = {}, defaultLimit = 50, maxLimit = 200) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function resolveLang(rawLang) {
  const val = String(rawLang || "").trim().toLowerCase();
  if (val === "am" || val === "አማ") return "am";
  if (val === "hdy" || val === "hd") return "hdy";
  return "en";
}

function escapeSqlLike(value) {
  return String(value || "").replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function sendServerError(res, publicMessage, error, statusCode = 500) {
  if (error) {
    console.error(`[API Error] ${publicMessage}:`, error.message);
  }
  const payload = {
    success: false,
    message: publicMessage,
  };
  if (process.env.NODE_ENV !== "production" && error?.message) {
    payload.error = error.message;
  }
  return res.status(statusCode).json(payload);
}

module.exports = {
  ALLOWED_CONTENT_TYPES,
  ALLOWED_PRIORITY_LEVELS,
  ALLOWED_FEEDBACK_STATUSES,
  ALLOWED_USER_STATUSES,
  ALLOWED_OFFICE_STATUSES,
  ALLOWED_REVIEW_DECISIONS,
  ALLOWED_INITIATIVE_STATUSES,
  ALLOWED_ANNOUNCEMENT_KINDS,
  ALLOWED_AWARD_STATUSES,
  ALLOWED_SERVICE_REQUEST_STATUSES,
  ALLOWED_APPOINTMENT_STATUSES,
  ALLOWED_APPOINTMENT_SLOTS,
  ALLOWED_EMPLOYMENT_TYPES,
  ALLOWED_VACANCY_STATUSES,
  ALLOWED_VACANCY_APP_STATUSES,
  ALLOWED_VENDOR_CATEGORIES,
  ALLOWED_BID_SUBMISSION_STATUSES,
  normalizePhoneDigits,
  normalizePhoneLast9,
  isValidEmail,
  isValidOptionalUrl,
  parsePositiveInt,
  parsePagination,
  resolveLang,
  escapeSqlLike,
  sendServerError,
};
