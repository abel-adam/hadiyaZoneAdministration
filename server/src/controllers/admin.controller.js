/**
 * Barrel export for modularized admin domain controllers.
 */
module.exports = {
  ...require("./admin/media.controller"),
  ...require("./admin/content.controller"),
  ...require("./admin/review.controller"),
  ...require("./admin/office.controller"),
  ...require("./admin/user.controller"),
  ...require("./admin/feedback.controller"),
  ...require("./admin/audit.controller"),
  ...require("./admin/settings.controller"),
  ...require("./admin/overview.controller"),
};
