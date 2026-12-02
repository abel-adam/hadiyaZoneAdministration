const { pool } = require("../config/db");
const { normalizePhoneDigits } = require("../utils/validators");

/**
 * Citizen & Vendor Notification Outbox Service (`notification.service.js`)
 * Queues concise Amharic SMS messages (Ethio Telecom channel) and Email fallback
 * for Tenders & Vacancies on receipt, action-required requests, and resolutions.
 * Never embeds raw citizen complaint or private inquiry text into SMS/email bodies.
 */

function buildAmharicStatusMessage({ referenceCode, entityType, status }) {
  const ref = String(referenceCode || "").trim();
  const s = String(status || "").toUpperCase();

  if (["SUBMITTED", "BOOKED", "NEW"].includes(s)) {
    return `የሃዲያ ዞን አስተዳደር፡ ማመልከቻዎ (${ref}) ተመዝግቧል። ሁኔታውን በ /track/${ref} ይከታተሉ።`;
  }
  if (s === "ACTION_REQUIRED") {
    return `የሃዲያ ዞን አስተዳደር፡ ለማመልከቻዎ (${ref}) ተጨማሪ ማስረጃ ወይም ማስተካከያ ያስፈልጋል። እባክዎ /track/${ref} ይመልከቱ።`;
  }
  if (s === "INTERVIEW_SCHEDULED") {
    return `የሃዲያ ዞን አስተዳደር፡ ለስራ ማመልከቻዎ (${ref}) የቃለ-መጠይቅ ቀጠሮ ተይዟል። ዝርዝሩን በ /track/${ref} ይመልከቱ።`;
  }
  if (s === "AWARDED") {
    return `የሃዲያ ዞን አስተዳደር፡ የጨረታ ውጤት (${ref}) ታትሟል። ዝርዝሩን በ /track/${ref} ይመልከቱ።`;
  }
  if (s === "RESCHEDULED") {
    return `የሃዲያ ዞን አስተዳደር፡ የቢሮ ቀጠሮዎ ተቀይሯል (${ref})። አዲሱን ቀን በ /track/${ref} ይመልከቱ።`;
  }
  if (s === "CANCELLED") {
    return `የሃዲያ ዞን አስተዳደር፡ ቀጠሮዎ (${ref}) ተሰርዟል።`;
  }
  if (["RESPONDED", "CLOSED"].includes(s) && entityType === "FEEDBACK") {
    return `የሃዲያ ዞን አስተዳደር፡ ላቀረቡት ጉዳይ (${ref}) ይፋዊ ምላሽ ተሰጥቷል። በ /track/${ref} ይመልከቱ።`;
  }
  if (["APPROVED", "READY_FOR_PICKUP", "COMPLETED", "HIRED", "SELECTED", "OFFER_EXTENDED"].includes(s)) {
    return `የሃዲያ ዞን አስተዳደር፡ ጉዳይዎ (${ref}) ተጠናቋል / ለመውሰድ ዝግጁ ነው። ዝርዝሩን በ /track/${ref} ይመልከቱ።`;
  }
  if (["REJECTED", "DISQUALIFIED", "NOT_SELECTED"].includes(s)) {
    return `የሃዲያ ዞን አስተዳደር፡ በማመልከቻዎ (${ref}) ላይ ውሳኔ ተሰጥቷል። ዝርዝሩን በ /track/${ref} ይመልከቱ።`;
  }
  return `የሃዲያ ዞን አስተዳደር፡ የማመልከቻዎ (${ref}) ሁኔታ ወደ ${s} ተዘምኗል። በ /track/${ref} ይመልከቱ።`;
}

function normalizeEthioSmsRecipient(rawPhone) {
  const last9 = normalizePhoneDigits(rawPhone);
  if (!last9 || last9.length < 9) return null;
  return `+251${last9}`;
}

/**
 * Enqueues transactional SMS (Ethio Telecom practical channel) and/or Email fallback.
 * Errors never block the caller's citizen/officer DB operation if outbox table is absent in legacy tests.
 */
async function queueStatusNotification(
  connOrPool,
  {
    referenceCode,
    entityType,
    status,
    phone = null,
    email = null,
    preferEmailFallback = false,
  },
) {
  try {
    const exec = connOrPool || pool;
    const smsBody = buildAmharicStatusMessage({ referenceCode, entityType, status });
    const smsRecipient = normalizeEthioSmsRecipient(phone);
    const cleanEmail = typeof email === "string" && email.includes("@") ? email.trim() : null;

    if (smsRecipient) {
      await exec.execute(
        `INSERT INTO notification_outbox
           (channel, recipient, reference_code, entity_type, event_status, subject, message_body, status)
         VALUES ('SMS', ?, ?, ?, ?, NULL, ?, 'PENDING')`,
        [smsRecipient, referenceCode, entityType, status, smsBody],
      );
    }

    // Queue Email fallback for tenders & vacancies (or whenever no valid mobile number is available)
    if (cleanEmail && (preferEmailFallback || !smsRecipient)) {
      const subject = `Hadiya Zone Portal Update — ${referenceCode} (${status})`;
      await exec.execute(
        `INSERT INTO notification_outbox
           (channel, recipient, reference_code, entity_type, event_status, subject, message_body, status)
         VALUES ('EMAIL', ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [cleanEmail.slice(0, 160), referenceCode, entityType, status, subject.slice(0, 200), smsBody],
      );
    }
  } catch (err) {
    console.warn("[Notification Outbox] Failed to enqueue message:", err.message);
  }
}

async function dispatchSingleMessage(item) {
  if (item.channel === "SMS") {
    const smsUrl = process.env.ETHIO_TELECOM_SMS_URL ? process.env.ETHIO_TELECOM_SMS_URL.trim() : "";
    if (!smsUrl) {
      return { status: "SKIPPED_UNCONFIGURED", errorMessage: "ETHIO_TELECOM_SMS_URL not configured" };
    }
    const headers = { "Content-Type": "application/json" };
    if (process.env.ETHIO_TELECOM_SMS_TOKEN) {
      headers.Authorization = `Bearer ${process.env.ETHIO_TELECOM_SMS_TOKEN.trim()}`;
    }
    const res = await fetch(smsUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        senderId: process.env.ETHIO_TELECOM_SENDER_ID || "HADIYA_ZONE",
        to: item.recipient,
        message: item.message_body,
        referenceCode: item.reference_code,
      }),
    });
    if (!res.ok) {
      return { status: "FAILED", errorMessage: `HTTP ${res.status} from Ethio Telecom SMS gateway` };
    }
    const data = await res.json().catch(() => ({}));
    return { status: "SENT", providerMessageId: data?.messageId || null };
  }

  const emailUrl = process.env.EMAIL_GATEWAY_URL ? process.env.EMAIL_GATEWAY_URL.trim() : "";
  if (!emailUrl) {
    return { status: "SKIPPED_UNCONFIGURED", errorMessage: "EMAIL_GATEWAY_URL not configured" };
  }
  const headers = { "Content-Type": "application/json" };
  if (process.env.EMAIL_GATEWAY_TOKEN) {
    headers.Authorization = `Bearer ${process.env.EMAIL_GATEWAY_TOKEN.trim()}`;
  }
  const res = await fetch(emailUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      to: item.recipient,
      subject: item.subject || `Hadiya Zone Update (${item.reference_code})`,
      text: item.message_body,
    }),
  });
  if (!res.ok) {
    return { status: "FAILED", errorMessage: `HTTP ${res.status} from Email gateway` };
  }
  const data = await res.json().catch(() => ({}));
  return { status: "SENT", providerMessageId: data?.messageId || null };
}

async function processNotificationOutbox(limit = 25) {
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25));
  const [pending] = await pool.execute(
    `SELECT * FROM notification_outbox
     WHERE status = 'PENDING' AND attempts < 3
     ORDER BY created_at ASC
     LIMIT ?`,
    [String(safeLimit)],
  );

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of pending) {
    try {
      const outcome = await dispatchSingleMessage(row);
      await pool.execute(
        `UPDATE notification_outbox
         SET status = ?,
             attempts = attempts + 1,
             provider_message_id = ?,
             error_message = ?,
             sent_at = CASE WHEN ? = 'SENT' THEN NOW() ELSE sent_at END
         WHERE id = ?`,
        [
          outcome.status,
          outcome.providerMessageId || null,
          outcome.errorMessage ? String(outcome.errorMessage).slice(0, 500) : null,
          outcome.status,
          row.id,
        ],
      );
      if (outcome.status === "SENT") sent += 1;
      else if (outcome.status === "SKIPPED_UNCONFIGURED") skipped += 1;
      else failed += 1;
    } catch (err) {
      failed += 1;
      await pool.execute(
        `UPDATE notification_outbox
         SET status = 'FAILED',
             attempts = attempts + 1,
             error_message = ?
         WHERE id = ?`,
        [String(err.message || "Gateway error").slice(0, 500), row.id],
      );
    }
  }

  return { scanned: pending.length, sent, skipped, failed };
}

module.exports = {
  buildAmharicStatusMessage,
  queueStatusNotification,
  processNotificationOutbox,
};
