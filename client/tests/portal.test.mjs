import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validatePasswordPolicy } from "../src/utils/passwordPolicy.js";
import {
  toEthiopianDate,
  ethiopianToGcIso,
  isEthiopianLeapYear,
  getEthiopianDaysInMonth,
  formatCalendarDate,
  formatEcDate,
  getCurrentEcYearLabel,
} from "../src/utils/ethiopianCalendar.js";
import { isWeekendDateStr, toLocalDateStr } from "../src/utils/dateSchedule.js";
import { getUserPermissions, hasPerm, hasAnyPerm } from "../src/utils/adminPermissions.js";
import { OFFICE_SECTOR_CATEGORIES, PUBLIC_SECTOR_TABS } from "../src/constants/sectors.js";

describe("Client Utility & RBAC Contract Suite", () => {
  it("enforces password complexity matching server policy", () => {
    assert.equal(validatePasswordPolicy("short").isValid, false);
    assert.equal(validatePasswordPolicy("alllowercase1!").isValid, false);
    assert.equal(validatePasswordPolicy("NoDigitsHere!").isValid, false);
    assert.equal(validatePasswordPolicy("NoSymbol123").isValid, false);
    assert.equal(validatePasswordPolicy("Hadiya@2026").isValid, true);
  });

  it("converts Gregorian dates to Ethiopian calendar accurately", () => {
    const ec = toEthiopianDate("2026-09-11");
    assert.equal(ec.ecYear, 2019);
    assert.equal(ec.ecMonth, 1);
    assert.equal(ec.ecDay, 1);
    assert.equal(ec.ecMonthName, "Meskerem");

    // Reverse EC -> GC round-trip across normal and leap Pagume dates
    assert.equal(ethiopianToGcIso(2019, 1, 1), "2026-09-11");
    assert.equal(isEthiopianLeapYear(2019), true);
    assert.equal(getEthiopianDaysInMonth(2019, 13), 6);
    assert.equal(getEthiopianDaysInMonth(2018, 13), 5);
    assert.equal(ethiopianToGcIso(2019, 13, 6), "2027-09-11");
    assert.equal(ethiopianToGcIso(2020, 1, 1), "2027-09-12");

    // Multilingual Ethiopian date formatting
    assert.match(formatEcDate("2026-09-11", "en"), /Meskerem 1, 2019 E\.C\./);
    assert.match(formatEcDate("2026-09-11", "am"), /መስከረም 1፣ 2019 ዓ\.ም/);
    assert.match(formatEcDate("2026-09-11", "hdy"), /Meskerema 1, 2019 E\.C\./);
    assert.match(formatCalendarDate("2026-09-11", { mode: "DUAL", lang: "en" }), /Sep 11, 2026/);
    assert.match(getCurrentEcYearLabel("en"), /E\.C\.$/);
    assert.match(getCurrentEcYearLabel("am"), /ዓ\.ም$/);
  });

  it("identifies weekends and formats local ISO dates cleanly", () => {
    assert.equal(isWeekendDateStr("2026-12-05"), true); // Saturday
    assert.equal(isWeekendDateStr("2026-12-06"), true); // Sunday
    assert.equal(isWeekendDateStr("2026-12-07"), false); // Monday
    assert.match(toLocalDateStr(new Date("2026-12-01T10:00:00Z")), /^\d{4}-\d{2}-\d{2}$/);
  });

  it("resolves 3-role RBAC fallback permissions safely", () => {
    const sa = { role: "SUPER_ADMIN" };
    const comm = { role: "COMMUNICATION_OFFICER" };
    const dept = { role: "DEPARTMENT_OFFICER" };

    assert.equal(hasPerm(sa, "manage_users"), true);
    assert.equal(hasPerm(sa, "manage_service_requests"), false);
    assert.equal(hasPerm(comm, "publish_content"), true);
    assert.equal(hasPerm(dept, "manage_procurement"), true);
    assert.equal(hasAnyPerm(comm, "manage_users", "review_content"), true);
    assert.ok(getUserPermissions(dept).includes("respond_feedback"));
  });

  it("confirms office sector categories have been removed from the system", () => {
    assert.deepEqual(OFFICE_SECTOR_CATEGORIES, []);
    assert.deepEqual(PUBLIC_SECTOR_TABS, []);
  });
});
