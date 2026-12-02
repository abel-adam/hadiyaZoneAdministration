const crypto = require("crypto");

/**
 * Generates a unique, URL-safe slug for `contents`, `departments`, and `woredas`.
 */
function makeSlug(text, withSuffix = true) {
  const base = String(text || "record")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 180);

  if (!withSuffix) {
    return base || `item-${crypto.randomBytes(3).toString("hex")}`;
  }

  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "item"}-${suffix}`;
}

module.exports = {
  makeSlug,
};
