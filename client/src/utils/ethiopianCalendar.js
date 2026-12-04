// client/src/utils/ethiopianCalendar.js
// Exact Gregorian <-> Ethiopian Calendar (EC) conversion using JDN 1723856 epoch

export const ETHIOPIC_EPOCH_JDN = 1723856;

export const EC_MONTHS_EN = [
  "Meskerem",
  "Tikimt",
  "Hidar",
  "Tahsas",
  "Tir",
  "Yekatit",
  "Megabit",
  "Miazia",
  "Ginbot",
  "Sene",
  "Hamle",
  "Nehase",
  "Pagume",
];

export const EC_MONTHS_AM = [
  "መስከረም",
  "ጥቅምት",
  "ኅዳር",
  "ታኅሣሥ",
  "ጥር",
  "የካቲት",
  "መጋቢት",
  "ሚያዝያ",
  "ግንቦት",
  "ሰኔ",
  "ሐምሌ",
  "ነሐሴ",
  "ጳጉሜን",
];

export const EC_MONTHS_HD = [
  "Meskerema",
  "Xiqimita",
  "Hidaara",
  "Tahisaasa",
  "Xira",
  "Yekaatita",
  "Magaabita",
  "Miyaaziya",
  "Ginboote",
  "Sene",
  "Hamle",
  "Nahaase",
  "Phaagume",
];

export const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAYS_AM = ["እሑድ", "ሰኞ", "ማክሰ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"];
export const WEEKDAYS_HD = ["Snb", "Wxn", "Mak", "Rob", "Ham", "Arb", "Qid"];

export function gregorianToJdn(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn) {
  const l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  const l1 = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l1 + 1)) / 1461001);
  const l2 = l1 - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l2) / 2447);
  const day = l2 - Math.floor((2447 * j) / 80);
  const l3 = Math.floor(j / 11);
  const month = j + 2 - 12 * l3;
  const year = 100 * (n - 49) + i + l3;
  return {
    year,
    month,
    day,
    iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

export function jdnToEthiopian(jdn) {
  const r = (((jdn - ETHIOPIC_EPOCH_JDN) % 1461) + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIC_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

export function isEthiopianLeapYear(ecYear) {
  const y = Number(ecYear);
  if (!Number.isFinite(y)) return false;
  return ((y % 4) + 4) % 4 === 3;
}

export function getEthiopianDaysInMonth(ecYear, ecMonth) {
  const m = Number(ecMonth);
  if (m >= 1 && m <= 12) return 30;
  if (m === 13) return isEthiopianLeapYear(ecYear) ? 6 : 5;
  return 30;
}

export function ethiopianToGregorian(ecYear, ecMonth, ecDay) {
  const y = Number(ecYear);
  const m = Number(ecMonth);
  const d = Number(ecDay);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (m < 1 || m > 13) return null;
  const maxDays = getEthiopianDaysInMonth(y, m);
  if (d < 1 || d > maxDays) return null;

  const jdn =
    ETHIOPIC_EPOCH_JDN +
    365 * y +
    Math.floor(y / 4) +
    30 * (m - 1) +
    (d - 1);
  return jdnToGregorian(jdn);
}

export function ethiopianToGcIso(ecYear, ecMonth, ecDay) {
  return ethiopianToGregorian(ecYear, ecMonth, ecDay)?.iso || "";
}

export function getEcMonthNames(lang = "en") {
  const normalized = String(lang || "en").toLowerCase();
  if (normalized === "am" || normalized === "አማ") return EC_MONTHS_AM;
  if (normalized === "hdy" || normalized === "hd") return EC_MONTHS_HD;
  return EC_MONTHS_EN;
}

export function getWeekdayNames(lang = "en") {
  const normalized = String(lang || "en").toLowerCase();
  if (normalized === "am" || normalized === "አማ") return WEEKDAYS_AM;
  if (normalized === "hdy" || normalized === "hd") return WEEKDAYS_HD;
  return WEEKDAYS_EN;
}

export function toEthiopianDate(dateInput) {
  if (!dateInput) return null;
  let d;
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    d = new Date(`${dateInput.trim()}T12:00:00Z`);
  } else {
    d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  }
  if (Number.isNaN(d.getTime())) return null;

  const eatMs = d.getTime() + 3 * 60 * 60 * 1000;
  const eat = new Date(eatMs);
  const gy = eat.getUTCFullYear();
  const gm = eat.getUTCMonth() + 1;
  const gd = eat.getUTCDate();

  const ec = jdnToEthiopian(gregorianToJdn(gy, gm, gd));
  const monthName = EC_MONTHS_EN[ec.month - 1] || `M${ec.month}`;
  const monthNameAm = EC_MONTHS_AM[ec.month - 1] || monthName;
  const monthNameHd = EC_MONTHS_HD[ec.month - 1] || monthName;

  return {
    ecYear: ec.year,
    ecMonth: ec.month,
    ecDay: ec.day,
    ecMonthName: monthName,
    ecMonthNameAm: monthNameAm,
    ecMonthNameHd: monthNameHd,
    ecIso: `${ec.year}-${String(ec.month).padStart(2, "0")}-${String(ec.day).padStart(2, "0")}`,
    ecFormatted: `${monthName} ${ec.day}, ${ec.year} E.C.`,
    ecFormattedAm: `${monthNameAm} ${ec.day}፣ ${ec.year} ዓ.ም`,
    ecFormattedHd: `${monthNameHd} ${ec.day}, ${ec.year} E.C.`,
    ecShort: `${monthName} ${ec.day}`,
    ecShortAm: `${monthNameAm} ${ec.day}`,
    ecShortHd: `${monthNameHd} ${ec.day}`,
    gcIso: `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`,
    gcFormatted: d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      timeZone: "Africa/Addis_Ababa",
    }),
    gcShort: d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "Africa/Addis_Ababa",
    }),
  };
}

export function formatTimeEAT(dateInput) {
  if (!dateInput) return "";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Addis_Ababa",
  });
}

export function formatCalendarDate(
  dateInput,
  { mode = "EC", lang = "en", includeTime = false, short = false } = {},
) {
  const ec = toEthiopianDate(dateInput);
  if (!ec) return "";

  const normalizedLang = String(lang || "en").toLowerCase();
  const isAm = normalizedLang === "am" || normalizedLang === "አማ";
  const isHd = normalizedLang === "hdy" || normalizedLang === "hd";

  const ecPart = short
    ? isAm
      ? ec.ecShortAm
      : isHd
        ? ec.ecShortHd
        : ec.ecShort
    : isAm
      ? ec.ecFormattedAm
      : isHd
        ? ec.ecFormattedHd
        : ec.ecFormatted;

  const gcPart = short ? ec.gcShort : ec.gcFormatted;
  const timeSuffix = includeTime ? ` • ${formatTimeEAT(dateInput)}` : "";

  if (mode === "GC") {
    return `${gcPart}${timeSuffix}`;
  }
  if (mode === "DUAL") {
    return `${ecPart}${timeSuffix} (${gcPart})`;
  }
  return `${ecPart}${timeSuffix}`;
}

export function formatEcDate(
  dateInput,
  lang = "en",
  { short = false, includeTime = false } = {},
) {
  return formatCalendarDate(dateInput, {
    mode: "EC",
    lang,
    short,
    includeTime,
  });
}

export function formatEcDateTime(dateInput, lang = "en") {
  return formatCalendarDate(dateInput, {
    mode: "EC",
    lang,
    includeTime: true,
  });
}

export function getCurrentEcYearLabel(lang = "en") {
  const ec = toEthiopianDate(new Date());
  if (!ec) return String(new Date().getFullYear());
  const normalizedLang = String(lang || "en").toLowerCase();
  const suffix = normalizedLang === "am" || normalizedLang === "አማ" ? "ዓ.ም" : "E.C.";
  return `${ec.ecYear} ${suffix}`;
}

export function formatDualDateLabel(dateInput, includeTime = false) {
  const ec = toEthiopianDate(dateInput);
  if (!ec) return "";
  if (!includeTime) {
    return `${ec.gcFormatted} (${ec.ecFormatted})`;
  }
  const timeStr = formatTimeEAT(dateInput);
  return `${ec.gcFormatted} ${timeStr} EAT (${ec.ecFormatted})`;
}
