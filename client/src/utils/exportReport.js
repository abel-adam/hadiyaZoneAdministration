// client/src/utils/exportReport.js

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
