// client/src/utils/recentTickets.js
const STORAGE_KEY = "hadiya_recent_tickets_v1";
const MAX_RECENT = 10;

export function getRecentTickets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentTicket({ referenceCode, recordType, title, department }) {
  if (!referenceCode) return;
  try {
    const existing = getRecentTickets().filter(
      (item) => item?.referenceCode !== referenceCode,
    );
    const next = [
      {
        referenceCode: String(referenceCode).toUpperCase(),
        recordType: recordType || "TICKET",
        title: String(title || "Citizen Submission").slice(0, 120),
        department: String(department || "Hadiya Zone Administration").slice(0, 100),
        savedAt: new Date().toISOString(),
      },
      ...existing,
    ].slice(0, MAX_RECENT);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearRecentTickets() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
