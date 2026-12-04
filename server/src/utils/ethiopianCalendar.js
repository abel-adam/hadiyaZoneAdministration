/**
 * Exact Gregorian <-> Ethiopian Calendar (Ge'ez / EC) Conversion Utilities
 * Uses the standard Ethiopic Epoch (JDN 1723856 = Meskerem 1, 0/1 cycle).
 */

const ETHIOPIC_EPOCH_JDN = 1723856;

const EC_MONTHS_EN = [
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

const EC_MONTHS_AM = [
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

const EC_MONTHS_HD = [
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

function gregorianToJdn(year, month, day) {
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

function jdnToGregorian(jdn) {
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

function jdnToEthiopian(jdn) {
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

function isEthiopianLeapYear(ecYear) {
  const y = Number(ecYear);
  if (!Number.isFinite(y)) return false;
  return ((y % 4) + 4) % 4 === 3;
}

function getEthiopianDaysInMonth(ecYear, ecMonth) {
  const m = Number(ecMonth);
  if (m >= 1 && m <= 12) return 30;
  if (m === 13) return isEthiopianLeapYear(ecYear) ? 6 : 5;
  return 30;
}

function ethiopianToGregorian(ecYear, ecMonth, ecDay) {
  const y = Number(ecYear);
  const m = Number(ecMonth);
  const d = Number(ecDay);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (m < 1 || m > 13) return null;
  if (d < 1 || d > getEthiopianDaysInMonth(y, m)) return null;

  const jdn =
    ETHIOPIC_EPOCH_JDN +
    365 * y +
    Math.floor(y / 4) +
    30 * (m - 1) +
    (d - 1);
  return jdnToGregorian(jdn);
}

function toEthiopianDate(dateInput) {
  if (!dateInput) return null;
  let d;
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    d = new Date(`${dateInput.trim()}T12:00:00Z`);
  } else {
    d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  }
  if (Number.isNaN(d.getTime())) return null;

  // Ethiopia operates at UTC+3 (EAT)
  const eatMs = d.getTime() + 3 * 60 * 60 * 1000;
  const eat = new Date(eatMs);
  const gy = eat.getUTCFullYear();
  const gm = eat.getUTCMonth() + 1;
  const gd = eat.getUTCDate();

  const jdn = gregorianToJdn(gy, gm, gd);
  const ec = jdnToEthiopian(jdn);
  const monthName = EC_MONTHS_EN[ec.month - 1] || `M${ec.month}`;
  const monthNameAm = EC_MONTHS_AM[ec.month - 1] || monthName;
  const monthNameHd = EC_MONTHS_HD[ec.month - 1] || monthName;
  const isoEc = `${ec.year}-${String(ec.month).padStart(2, "0")}-${String(ec.day).padStart(2, "0")}`;
  const isoGc = `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;

  return {
    ecYear: ec.year,
    ecMonth: ec.month,
    ecDay: ec.day,
    ecMonthName: monthName,
    ecMonthNameAm: monthNameAm,
    ecMonthNameHd: monthNameHd,
    ecIso: isoEc,
    ecFormatted: `${monthName} ${ec.day}, ${ec.year} E.C.`,
    ecFormattedAm: `${monthNameAm} ${ec.day}፣ ${ec.year} ዓ.ም`,
    ecFormattedHd: `${monthNameHd} ${ec.day}, ${ec.year} E.C.`,
    gcIso: isoGc,
    gcFormatted: d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      timeZone: "Africa/Addis_Ababa",
    }),
  };
}

function formatDualCalendar(dateInput) {
  const info = toEthiopianDate(dateInput);
  if (!info) return null;
  return {
    ...info,
    combined: `${info.gcFormatted} (${info.ecFormatted})`,
  };
}

module.exports = {
  EC_MONTHS_EN,
  EC_MONTHS_AM,
  EC_MONTHS_HD,
  isEthiopianLeapYear,
  getEthiopianDaysInMonth,
  ethiopianToGregorian,
  toEthiopianDate,
  formatDualCalendar,
};
