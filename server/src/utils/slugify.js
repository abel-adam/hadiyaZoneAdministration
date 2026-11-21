/**
 * Generates a unique, URL-safe slug for `contents` and `departments`.
 */
function makeSlug(text, withSuffix = true) {
  const base = String(text || "record")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  if (!withSuffix) {
    return base || `item-${Date.now()}`;
  }

  const suffix = Date.now().toString().slice(-5);
  return `${base || "item"}-${suffix}`;
}

module.exports = {
  makeSlug,
};
