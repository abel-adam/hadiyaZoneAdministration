/**
 * Exact Gregorian <-> Ethiopian Calendar (Ge'ez / EC) Conversion Utilities
 * Uses the standard Ethiopic Epoch (JDN 1723856 = Meskerem 1, 1 EC in 4-year cycle).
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

function toEthiopianDate(dateInput) {
  if (!dateInput) return null;
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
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
  const isoEc = `${ec.year}-${String(ec.month).padStart(2, "0")}-${String(ec.day).padStart(2, "0")}`;
  const isoGc = `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;

  return {
    ecYear: ec.year,
    ecMonth: ec.month,
    ecDay: ec.day,
    ecMonthName: monthName,
    ecMonthNameAm: monthNameAm,
    ecIso: isoEc,
    ecFormatted: `${monthName} ${ec.day}, ${ec.year} E.C.`,
    ecFormattedAm: `${monthNameAm} ${ec.day}፣ ${ec.year} ዓ.ም`,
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
  toEthiopianDate,
  formatDualCalendar,
};
