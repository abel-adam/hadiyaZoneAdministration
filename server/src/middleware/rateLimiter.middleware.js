/**
 * ============================================================================
 * RATE LIMITER & BRUTE FORCE PROTECTION MIDDLEWARE (`rateLimiter.middleware.js`)
 * ============================================================================
 * Defends against automated brute force and credential stuffing attacks on
 * authentication endpoints.
 *
 * Professional Architecture:
 * - Tracks failed attempts by account identifier and client IP.
 * - Loopback/local development addresses (127.0.0.1, ::1) rate-limit strictly by
 *   targeted account identifier so that automated test suites or local testing
 *   do not block unrelated administrators on the same machine.
 * - Public/remote IPs are subjected to both IP-level and account-level lockouts.
 */

// Memory store: maps key -> { count: number, firstAttempt: number, lockedUntil: number | null }
const attemptsStore = new Map();

// Configuration
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes window
const MAX_FAILED_ATTEMPTS = 5; // 5 consecutive failed attempts
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes temporary lockout

// Clean up expired records every 10 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of attemptsStore.entries()) {
    if (now - data.firstAttempt > WINDOW_MS && (!data.lockedUntil || now > data.lockedUntil)) {
      attemptsStore.delete(key);
    }
  }
}, 10 * 60 * 1000);

function getClientIp(req) {
  return (
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    "127.0.0.1"
  );
}

function isLoopbackIp(ip) {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "::ffff:127.0.0.1" ||
    ip === "localhost"
  );
}

/**
 * Middleware: Verifies whether the incoming client IP or account identifier is currently rate-limited.
 */
function loginRateLimiter(req, res, next) {
  const ip = getClientIp(req);
  const identifier = (req.body?.email || "").trim().toLowerCase();
  const now = Date.now();

  const isLocal = isLoopbackIp(ip);
  const ipRecord = isLocal ? null : attemptsStore.get(`ip:${ip}`);
  const idRecord = identifier ? attemptsStore.get(`id:${identifier}`) : null;

  for (const record of [ipRecord, idRecord]) {
    if (record && record.lockedUntil && now < record.lockedUntil) {
      const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
      res.setHeader("Retry-After", remainingSeconds);
      return res.status(429).json({
        success: false,
        message: `Too many failed login attempts. Security protection active. Please retry in ${Math.ceil(remainingSeconds / 60)} minute(s).`,
        retryAfter: remainingSeconds,
      });
    }
  }

  return next();
}

/**
 * Records a failed login attempt for both IP and identifier.
 */
function recordFailedAttempt(req, identifier) {
  const ip = getClientIp(req);
  const now = Date.now();
  const normalizedId = (identifier || "").trim().toLowerCase();

  const isLocal = isLoopbackIp(ip);
  const keys = [];

  // Remote/public IPs get tracked at IP level
  if (!isLocal) {
    keys.push(`ip:${ip}`);
  }

  // Account level tracking applies to all
  if (normalizedId) {
    keys.push(`id:${normalizedId}`);
  }

  for (const key of keys) {
    let record = attemptsStore.get(key);
    if (!record || now - record.firstAttempt > WINDOW_MS) {
      record = { count: 1, firstAttempt: now, lockedUntil: null };
    } else {
      record.count += 1;
      if (record.count >= MAX_FAILED_ATTEMPTS) {
        record.lockedUntil = now + LOCKOUT_MS;
      }
    }
    attemptsStore.set(key, record);
  }
}

/**
 * Clears failed attempts upon successful login.
 */
function resetAttempts(req, identifier) {
  const ip = getClientIp(req);
  const normalizedId = (identifier || "").trim().toLowerCase();

  attemptsStore.delete(`ip:${ip}`);
  if (normalizedId) {
    attemptsStore.delete(`id:${normalizedId}`);
  }
}

/**
 * Explicitly clears all rate limiting lockouts (e.g. for development or admin unlock).
 */
function clearAllAttempts() {
  attemptsStore.clear();
}

module.exports = {
  loginRateLimiter,
  recordFailedAttempt,
  resetAttempts,
  clearAllAttempts,
  getClientIp,
};
