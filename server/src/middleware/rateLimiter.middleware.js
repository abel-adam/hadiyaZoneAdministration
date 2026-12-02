const { pool } = require("../config/db");

/**
 * Persistent MySQL-Backed Rate Limiter & Brute Force Protection (`rateLimiter.middleware.js`)
 * Persists attempt counters and account lockouts across process restarts and multiple workers,
 * honors `TRUST_PROXY` on Express (`getClientIp`), and honors explicit loopback bypass in test mode.
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const PUBLIC_SUBMIT_MAX = 20;
const PUBLIC_LOOKUP_MAX = 45;

setInterval(() => {
  const cutoff = Date.now() - WINDOW_MS;
  const now = Date.now();
  pool
    .execute(
      `DELETE FROM rate_limits
       WHERE first_attempt_at < ? AND (locked_until IS NULL OR locked_until < ?)`,
      [cutoff, now],
    )
    .catch(() => {});
}, 10 * 60 * 1000).unref();

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || "127.0.0.1";
}

function isLoopbackIp(ip) {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "::ffff:127.0.0.1" ||
    ip === "localhost"
  );
}

function getNormalizedIdentifier(req) {
  return String(req.body?.email || req.body?.username || "")
    .trim()
    .toLowerCase()
    .slice(0, 150);
}

function shouldSkipIpThrottle(ip) {
  return (
    isLoopbackIp(ip) &&
    (process.env.NODE_ENV === "test" ||
      process.env.SKIP_LOOPBACK_RATE_LIMIT === "true")
  );
}

function isRecordLocked(record, now) {
  return Boolean(record && record.locked_until && now < Number(record.locked_until));
}

async function getRateRecords(keys) {
  if (!keys.length) return [];
  const placeholders = keys.map(() => "?").join(",");
  const [rows] = await pool.execute(
    `SELECT rate_key, attempts, first_attempt_at, locked_until
     FROM rate_limits
     WHERE rate_key IN (${placeholders})`,
    keys,
  );
  return rows;
}

async function loginRateLimiter(req, res, next) {
  try {
    const ip = getClientIp(req);
    const identifier = getNormalizedIdentifier(req);
    const now = Date.now();

    const keys = [];
    if (!shouldSkipIpThrottle(ip)) {
      keys.push(`ip:${ip}`);
    }
    if (identifier) {
      keys.push(`id:${identifier}`);
    }

    const records = await getRateRecords(keys);
    for (const record of records) {
      if (isRecordLocked(record, now)) {
        const remainingSeconds = Math.ceil((Number(record.locked_until) - now) / 1000);
        res.setHeader("Retry-After", remainingSeconds);
        return res.status(429).json({
          success: false,
          message: `Too many failed login attempts. Security protection active. Please retry in ${Math.ceil(remainingSeconds / 60)} minute(s).`,
          retryAfter: remainingSeconds,
        });
      }
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

async function isUserLocked(user) {
  if (!user) return { locked: false, remainingSeconds: 0 };
  const now = Date.now();
  const candidates = [
    user.id ? `uid:${user.id}` : null,
    user.email ? `id:${String(user.email).trim().toLowerCase()}` : null,
    user.username ? `id:${String(user.username).trim().toLowerCase()}` : null,
  ].filter(Boolean);

  const records = await getRateRecords(candidates);
  for (const record of records) {
    if (isRecordLocked(record, now)) {
      return {
        locked: true,
        remainingSeconds: Math.ceil((Number(record.locked_until) - now) / 1000),
      };
    }
  }
  return { locked: false, remainingSeconds: 0 };
}

async function bumpAttemptKey(key, now) {
  const safeKey = String(key).slice(0, 190);
  const windowCutoff = now - WINDOW_MS;
  const newLockUntil = now + LOCKOUT_MS;

  await pool.execute(
    `INSERT INTO rate_limits (rate_key, attempts, first_attempt_at, locked_until)
     VALUES (?, 1, ?, NULL)
     ON DUPLICATE KEY UPDATE
       attempts = IF(first_attempt_at < ?, 1, attempts + 1),
       first_attempt_at = IF(first_attempt_at < ?, ?, first_attempt_at),
       locked_until = CASE
         WHEN first_attempt_at < ? THEN NULL
         WHEN attempts + 1 >= ? THEN ?
         ELSE locked_until
       END`,
    [
      safeKey,
      now,
      windowCutoff,
      windowCutoff,
      now,
      windowCutoff,
      MAX_FAILED_ATTEMPTS,
      newLockUntil,
    ],
  );
}

async function recordFailedAttempt(req, identifier, matchedUser = null) {
  const ip = getClientIp(req);
  const now = Date.now();
  const normalizedId = String(identifier || "").trim().toLowerCase();
  const keys = new Set();

  if (!shouldSkipIpThrottle(ip)) {
    keys.add(`ip:${ip}`);
  }
  if (normalizedId) {
    keys.add(`id:${normalizedId}`);
  }
  if (matchedUser) {
    if (matchedUser.id) keys.add(`uid:${matchedUser.id}`);
    if (matchedUser.email) {
      keys.add(`id:${String(matchedUser.email).trim().toLowerCase()}`);
    }
    if (matchedUser.username) {
      keys.add(`id:${String(matchedUser.username).trim().toLowerCase()}`);
    }
  }

  for (const key of keys) {
    await bumpAttemptKey(key, now);
  }
}

async function resetAttempts(req, identifier, matchedUser = null) {
  const ip = getClientIp(req);
  const normalizedId = String(identifier || "").trim().toLowerCase();
  const keys = [`ip:${ip}`];

  if (normalizedId) keys.push(`id:${normalizedId}`);
  if (matchedUser) {
    if (matchedUser.id) keys.push(`uid:${matchedUser.id}`);
    if (matchedUser.email) {
      keys.push(`id:${String(matchedUser.email).trim().toLowerCase()}`);
    }
    if (matchedUser.username) {
      keys.push(`id:${String(matchedUser.username).trim().toLowerCase()}`);
    }
  }

  const placeholders = keys.map(() => "?").join(",");
  await pool.execute(`DELETE FROM rate_limits WHERE rate_key IN (${placeholders})`, keys);
}

async function checkPublicCounter(key, maxAllowed, errorMsg, res, next) {
  try {
    const now = Date.now();
    const windowCutoff = now - WINDOW_MS;
    const safeKey = String(key).slice(0, 190);

    await pool.execute(
      `INSERT INTO rate_limits (rate_key, attempts, first_attempt_at, locked_until)
       VALUES (?, 1, ?, NULL)
       ON DUPLICATE KEY UPDATE
         attempts = IF(first_attempt_at < ?, 1, attempts + 1),
         first_attempt_at = IF(first_attempt_at < ?, ?, first_attempt_at)`,
      [safeKey, now, windowCutoff, windowCutoff, now],
    );

    const [[row]] = await pool.execute(
      `SELECT attempts FROM rate_limits WHERE rate_key = ? LIMIT 1`,
      [safeKey],
    );

    if (Number(row?.attempts || 0) > maxAllowed) {
      return res.status(429).json({
        success: false,
        message: errorMsg,
      });
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

function publicSubmissionRateLimiter(req, res, next) {
  const ip = getClientIp(req);
  if (shouldSkipIpThrottle(ip)) {
    return next();
  }
  return checkPublicCounter(
    `pub:${ip}:${req.path}`,
    PUBLIC_SUBMIT_MAX,
    "Too many submissions from this network. Please wait a few minutes.",
    res,
    next,
  );
}

function publicLookupRateLimiter(req, res, next) {
  const ip = getClientIp(req);
  if (shouldSkipIpThrottle(ip)) {
    return next();
  }
  return checkPublicCounter(
    `lookup:${ip}`,
    PUBLIC_LOOKUP_MAX,
    "Too many tracking/verification requests from this network. Please retry shortly.",
    res,
    next,
  );
}

async function clearAllAttempts() {
  await pool.execute(`DELETE FROM rate_limits`);
}

module.exports = {
  loginRateLimiter,
  publicSubmissionRateLimiter,
  publicLookupRateLimiter,
  isUserLocked,
  recordFailedAttempt,
  resetAttempts,
  clearAllAttempts,
  getClientIp,
};
