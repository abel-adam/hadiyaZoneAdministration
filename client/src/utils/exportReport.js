// client/src/utils/exportReport.js
import { toEthiopianDate } from "./ethiopianCalendar";

function sanitizeCsvCell(raw) {
  let str = raw === null || raw === undefined ? "" : String(raw);
  // Prevent CSV spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(raw) {
  return String(raw === null || raw === undefined ? "" : raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Exports tabular data to a UTF-8 BOM CSV file (Excel-compatible for Amharic & Hadiyyisa).
 */
export function exportToCsv(filename, columns, rows) {
  if (!Array.isArray(columns) || columns.length === 0) return;
  const headerLine = columns.map((c) => sanitizeCsvCell(c.label)).join(",");
  const dataLines = (Array.isArray(rows) ? rows : []).map((row) =>
    columns
      .map((col) => {
        const val = typeof col.value === "function" ? col.value(row) : row?.[col.key];
        return sanitizeCsvCell(val);
      })
      .join(","),
  );
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function printExecutiveReport() {
  if (typeof window !== "undefined") {
    window.print();
  }
}

/**
 * Opens an official Hadiya Zone Administration letterhead print view for tabular governance reports.
 */
export function printExecutiveLetterheadSummary({
  title = "Official Administrative Summary Report",
  subtitle = "",
  columns = [],
  rows = [],
}) {
  if (typeof window === "undefined" || !Array.isArray(columns) || columns.length === 0) {
    return;
  }
  const now = new Date();
  const ec = toEthiopianDate(now);
  const issuedDateStr = ec
    ? `${ec.gcFormatted} (${ec.ecFormatted})`
    : now.toLocaleDateString();

  const headersHtml = columns
    .map((c) => `<th>${escapeHtml(c.label)}</th>`)
    .join("");
  const rowsHtml = (Array.isArray(rows) ? rows : [])
    .map((row) => {
      const cells = columns
        .map((col) => {
          const val = typeof col.value === "function" ? col.value(row) : row?.[col.key];
          return `<td>${escapeHtml(val ?? "-")}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — Hadiya Zone Administration</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #18181b; margin: 28px; }
  .letterhead { border-bottom: 3px solid #971A28; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  .org { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #971A28; font-weight: 800; margin: 0 0 4px; }
  h1 { font-size: 20px; margin: 0; font-weight: 800; color: #141517; }
  .sub { font-size: 12px; color: #52525b; margin: 4px 0 0; }
  .meta { text-align: right; font-size: 11px; color: #3f3f46; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 12px; }
  th { background: #181B20; color: #E5A124; text-align: left; padding: 8px 10px; font-weight: 700; text-transform: uppercase; font-size: 10px; letter-spacing: 0.04em; }
  td { border-bottom: 1px solid #e4e4e7; padding: 7px 10px; vertical-align: top; }
  tr:nth-child(even) td { background: #FAF8F5; }
  .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #d4d4d8; font-size: 10px; color: #71717a; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="letterhead">
    <div>
      <p class="org">Central Ethiopia Regional State • Hadiya Zone Administration</p>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ""}
    </div>
    <div class="meta">
      <div><strong>Issued:</strong> ${escapeHtml(issuedDateStr)}</div>
      <div><strong>Total Records:</strong> ${Array.isArray(rows) ? rows.length : 0}</div>
      <div><strong>Location:</strong> Hosaena HQ</div>
    </div>
  </div>
  <table>
    <thead><tr>${headersHtml}</tr></thead>
    <tbody>${rowsHtml || `<tr><td colspan="${columns.length}">No records matched current filters.</td></tr>`}</tbody>
  </table>
  <div class="footer">
    <span>Hadiya Zone Digital Public Services &amp; Governance Platform</span>
    <span>Generated for Official Administrative Review</span>
  </div>
</body>
</html>`;

  const w = window.open("", "_blank", "width=1024,height=760");
  if (!w) {
    window.print();
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}
