const crypto = require("crypto");
const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { AppError } = require("../middleware/error.middleware");
const { normalizeFaydaFin } = require("../middleware/validate.middleware");
const { formatDualCalendar } = require("../utils/ethiopianCalendar");
const {
  APPOINTMENT_TRANSITIONS,
  assertValidTransition,
} = require("../utils/stateMachines");
const {
  ALLOWED_APPOINTMENT_SLOTS,
  ALLOWED_APPOINTMENT_STATUSES,
  escapeSqlLike,
  isValidEmail,
  normalizePhoneDigits,
  normalizePhoneLast9,
  parsePagination,
  parsePositiveInt,
} = require("../utils/validators");
const { queueStatusNotification } = require("./notification.service");
const {
  generateVerificationHash,
  registerVerificationRecord,
  setVerificationStatus,
} = require("./verification.service");

const DEFAULT_SLOT_CAPACITY = 4;

function isValidIsoDate(str) {
  return typeof str === "string" && /^\d{4}-\d{2}-\d{2}$/.test(str.trim());
}

function getTodayEatIsoDate() {
  const eatNow = new Date(Date.now() + 3 * 60 * 60 * 1000);
  return eatNow.toISOString().slice(0, 10);
}

function validateOfficeScheduleDate(dateStr) {
  if (!isValidIsoDate(dateStr)) {
    return { ok: false, message: "Please select a valid calendar date (YYYY-MM-DD)." };
  }
  const clean = dateStr.trim();
  const todayEat = getTodayEatIsoDate();
  if (clean < todayEat) {
    return {
      ok: false,
      message: "Past dates cannot be scheduled. Please choose today or an upcoming business day.",
    };
  }
  const [y, m, d] = clean.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dow === 0 || dow === 6) {
    return {
      ok: false,
      message: "Government offices are closed on Saturdays and Sundays. Please choose a Monday–Friday date.",
    };
  }
  return { ok: true, date: clean };
}

async function checkHolidayBlock(departmentId, date) {
  const [blocks] = await pool.execute(
    `SELECT reason FROM office_holiday_blocks
     WHERE holiday_date = ? AND (department_id IS NULL OR department_id = ?)
     ORDER BY department_id DESC
     LIMIT 1`,
    [date, departmentId],
  );
  return blocks[0]?.reason || null;
}

async function getSlotCapacityMap(departmentId, conn = pool) {
  const [cfgRows] = await conn.execute(
    `SELECT time_slot, capacity, is_active
     FROM office_slot_configs
     WHERE department_id = ?`,
    [departmentId],
  );
  const map = new Map();
  for (const r of cfgRows) {
    map.set(r.time_slot, {
      capacity: Number(r.capacity || DEFAULT_SLOT_CAPACITY),
      isActive: Boolean(r.is_active),
    });
  }
  return map;
}

async function getSlotCapacity(conn, departmentId, timeSlot) {
  const [cfgRows] = await conn.execute(
    `SELECT capacity, is_active FROM office_slot_configs
     WHERE department_id = ? AND time_slot = ? LIMIT 1`,
    [departmentId, timeSlot],
  );
  if (cfgRows.length === 0) return { capacity: DEFAULT_SLOT_CAPACITY, isActive: true };
  return {
    capacity: Number(cfgRows[0].capacity || DEFAULT_SLOT_CAPACITY),
    isActive: Boolean(cfgRows[0].is_active),
  };
}

function matchesStrictVerification(candidateFields, verificationInput) {
  const raw = String(verificationInput || "").trim();
  if (raw.length < 4) return false;
  const cleanLower = raw.toLowerCase();
  const cleanDigits = normalizePhoneDigits(raw);

  return candidateFields.some((field) => {
    if (!field) return false;
    const str = String(field).trim();
    if (!str) return false;
    if (str.toLowerCase() === cleanLower) return true;
    const fDigits = normalizePhoneDigits(str);
    if (cleanDigits.length >= 7 && fDigits.length >= 7 && fDigits === cleanDigits) {
      return true;
    }
    return false;
  });
}

async function getAppointmentSlots(departmentId, rawDate) {
  const deptId = parsePositiveInt(departmentId);
  if (!deptId) {
    throw new AppError("Valid departmentId is required.", 400);
  }
  const date = isValidIsoDate(rawDate) ? rawDate.trim() : getTodayEatIsoDate();
  const dualDate = formatDualCalendar(`${date}T12:00:00Z`);

  const scheduleCheck = validateOfficeScheduleDate(date);
  if (!scheduleCheck.ok) {
    return {
      departmentId: deptId,
      date,
      dualDate,
      blockedReason: scheduleCheck.message,
      slots: ALLOWED_APPOINTMENT_SLOTS.map((slot) => ({
        slot,
        capacity: DEFAULT_SLOT_CAPACITY,
        booked: 0,
        remaining: 0,
        available: false,
      })),
    };
  }

  const holidayReason = await checkHolidayBlock(deptId, date);
  if (holidayReason) {
    return {
      departmentId: deptId,
      date,
      dualDate,
      blockedReason: `Office Closed / Public Holiday: ${holidayReason}`,
      slots: ALLOWED_APPOINTMENT_SLOTS.map((slot) => ({
        slot,
        capacity: DEFAULT_SLOT_CAPACITY,
        booked: 0,
        remaining: 0,
        available: false,
      })),
    };
  }

  const [cfgMap, [rows]] = await Promise.all([
    getSlotCapacityMap(deptId),
    pool.execute(
      `SELECT time_slot, COUNT(*) AS booked_count
       FROM appointments
       WHERE department_id = ? AND appointment_date = ? AND status IN ('BOOKED', 'CHECKED_IN', 'IN_SERVICE')
       GROUP BY time_slot`,
      [deptId, date],
    ),
  ]);

  const countMap = new Map(rows.map((r) => [r.time_slot, Number(r.booked_count)]));
  const slots = ALLOWED_APPOINTMENT_SLOTS.map((slot) => {
    const cfg = cfgMap.get(slot) || { capacity: DEFAULT_SLOT_CAPACITY, isActive: true };
    const cap = cfg.isActive ? cfg.capacity : 0;
    const booked = countMap.get(slot) || 0;
    const remaining = Math.max(0, cap - booked);
    return {
      slot,
      capacity: cap,
      booked,
      remaining,
      available: cfg.isActive && remaining > 0,
    };
  });

  return { departmentId: deptId, date, dualDate, slots };
}

async function bookAppointmentInsideTx(
  conn,
  {
    serviceRequestId = null,
    departmentId,
    serviceContentId = null,
    woredaId = null,
    citizenName,
    citizenPhone,
    citizenEmail = null,
    nationalOrKebeleId = null,
    faydaFin = null,
    faydaStatus = "UNVERIFIED",
    appointmentDate,
    timeSlot,
    purpose = "Citizen Office Visit",
    citizenNotes = null,
    rescheduledFromId = null,
    rescheduleCount = 0,
  },
) {
  // Serialize concurrent bookings per department row to eliminate InnoDB gap-lock deadlocks
  await conn.execute(
    `SELECT id FROM departments WHERE id = ? FOR UPDATE`,
    [departmentId],
  );

  const { capacity, isActive } = await getSlotCapacity(conn, departmentId, timeSlot);
  if (!isActive || capacity <= 0) {
    throw new AppError("Selected time window is currently unavailable for this office.", 409);
  }

  const [[{ slotCount }]] = await conn.execute(
    `SELECT COUNT(*) AS slotCount
     FROM appointments
     WHERE department_id = ? AND appointment_date = ? AND time_slot = ?
       AND status IN ('BOOKED', 'CHECKED_IN', 'IN_SERVICE')`,
    [departmentId, appointmentDate, timeSlot],
  );

  if (Number(slotCount) >= capacity) {
    throw new AppError("Selected appointment slot has reached daily capacity.", 409);
  }

  const confirmationCode = `HZ-APT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const qrHash = generateVerificationHash(confirmationCode, citizenPhone, appointmentDate, Date.now());
  const phoneLast9 = normalizePhoneLast9(citizenPhone);

  const [ins] = await conn.execute(
    `INSERT INTO appointments
      (confirmation_code, service_request_id, department_id, service_content_id, woreda_id,
       citizen_name, citizen_phone, phone_last9, citizen_email, national_or_kebele_id,
       fayda_fin, fayda_verification_status,
       appointment_date, time_slot, purpose, citizen_notes, status,
       rescheduled_from_id, reschedule_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BOOKED', ?, ?)`,
    [
      confirmationCode,
      serviceRequestId,
      departmentId,
      serviceContentId,
      woredaId,
      citizenName.slice(0, 150),
      citizenPhone.slice(0, 40),
      phoneLast9,
      citizenEmail,
      nationalOrKebeleId ? String(nationalOrKebeleId).trim().slice(0, 80) : null,
      faydaFin,
      faydaStatus,
      appointmentDate,
      timeSlot,
      purpose.slice(0, 255),
      citizenNotes ? String(citizenNotes).trim().slice(0, 3000) : null,
      rescheduledFromId,
      rescheduleCount,
    ],
  );

  await registerVerificationRecord(conn, {
    verificationCode: confirmationCode,
    entityType: "APPOINTMENT_SLIP",
    entityId: ins.insertId,
    referenceCode: confirmationCode,
    title: purpose.slice(0, 255),
    departmentId,
    documentHash: qrHash,
    status: "VALID",
    metadata: {
      appointmentDate,
      timeSlot,
      dualDate: formatDualCalendar(`${appointmentDate}T12:00:00Z`),
    },
  });

  if (!serviceRequestId) {
    await queueStatusNotification(conn, {
      referenceCode: confirmationCode,
      entityType: "APPOINTMENT",
      status: rescheduledFromId ? "RESCHEDULED" : "BOOKED",
      phone: citizenPhone,
      email: citizenEmail,
    });
  }

  return { id: ins.insertId, confirmationCode, qrVerificationHash: qrHash };
}

async function bookStandaloneAppointment(body) {
  const {
    departmentId,
    serviceContentId,
    woredaId,
    citizenName,
    citizenPhone,
    citizenEmail,
    nationalOrKebeleId,
    faydaFin,
    appointmentDate,
    timeSlot,
    purpose,
    citizenNotes,
  } = body || {};

  const deptId = parsePositiveInt(departmentId);
  const cleanName = typeof citizenName === "string" ? citizenName.trim() : "";
  const cleanPhone = typeof citizenPhone === "string" ? citizenPhone.trim() : "";
  const cleanEmail =
    typeof citizenEmail === "string" && citizenEmail.trim()
      ? citizenEmail.trim()
      : null;

  if (!deptId || !cleanName || !cleanPhone || !ALLOWED_APPOINTMENT_SLOTS.includes(timeSlot)) {
    throw new AppError("Department, name, phone, and valid time slot are required.", 400);
  }
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    throw new AppError("Please provide a valid email address.", 400);
  }

  const schedCheck = validateOfficeScheduleDate(appointmentDate);
  if (!schedCheck.ok) {
    throw new AppError(schedCheck.message, 400);
  }

  const holidayReason = await checkHolidayBlock(deptId, schedCheck.date);
  if (holidayReason) {
    throw new AppError(`Office closed on selected date (${holidayReason}).`, 409);
  }

  const { fin: cleanFaydaFin, status: faydaStatus } = normalizeFaydaFin(faydaFin);

  const [deptRows] = await pool.execute(
    `SELECT id, office_name FROM departments WHERE id = ? AND status = 'ACTIVE' LIMIT 1`,
    [deptId],
  );
  if (deptRows.length === 0) {
    throw new AppError("Selected office is not active.", 400);
  }

  let resolvedWoredaId = null;
  let resolvedWoredaName = null;
  if (woredaId) {
    const parsedW = parsePositiveInt(woredaId);
    if (!parsedW) throw new AppError("Invalid woreda selection.", 400);
    const [wRows] = await pool.execute(
      `SELECT id, name FROM woredas WHERE id = ? AND is_active = 1 LIMIT 1`,
      [parsedW],
    );
    if (wRows.length === 0) throw new AppError("Selected woreda not found.", 400);
    resolvedWoredaId = parsedW;
    resolvedWoredaName = wRows[0].name;
  }

  const cleanPurpose =
    typeof purpose === "string" && purpose.trim()
      ? purpose.trim().slice(0, 255)
      : "Citizen Office Visit";

  const booked = await withTransaction((conn) =>
    bookAppointmentInsideTx(conn, {
      departmentId: deptId,
      serviceContentId: parsePositiveInt(serviceContentId) || null,
      woredaId: resolvedWoredaId,
      citizenName: cleanName,
      citizenPhone: cleanPhone,
      citizenEmail: cleanEmail,
      nationalOrKebeleId,
      faydaFin: cleanFaydaFin,
      faydaStatus,
      appointmentDate: schedCheck.date,
      timeSlot,
      purpose: cleanPurpose,
      citizenNotes,
    }),
  );

  return {
    confirmationCode: booked.confirmationCode,
    qrVerificationHash: booked.qrVerificationHash,
    officeName: deptRows[0].office_name,
    woredaName: resolvedWoredaName,
    purpose: cleanPurpose,
    appointmentDate: schedCheck.date,
    dualAppointmentDate: formatDualCalendar(`${schedCheck.date}T12:00:00Z`),
    timeSlot,
    status: "BOOKED",
  };
}

async function reschedulePublicAppointment(rawCodeInput, body, req) {
  const rawCode = String(rawCodeInput || "").trim().toUpperCase();
  const { verification = "", newDate = "", newTimeSlot = "", reason = "" } = body || {};

  if (!/^HZ-APT-[A-Z0-9]{4,12}$/.test(rawCode)) {
    throw new AppError("Please provide a valid appointment confirmation code.", 400);
  }
  if (!ALLOWED_APPOINTMENT_SLOTS.includes(newTimeSlot)) {
    throw new AppError("Please select a valid office time slot.", 400);
  }
  const schedCheck = validateOfficeScheduleDate(newDate);
  if (!schedCheck.ok) {
    throw new AppError(schedCheck.message, 400);
  }

  const [rows] = await pool.execute(
    `SELECT a.*, d.office_name FROM appointments a
     INNER JOIN departments d ON a.department_id = d.id
     WHERE a.confirmation_code = ? LIMIT 1`,
    [rawCode],
  );
  if (rows.length === 0) throw new AppError("Appointment not found.", 404);
  const apt = rows[0];

  assertValidTransition(APPOINTMENT_TRANSITIONS, apt.status, "RESCHEDULED", "appointment");
  if (Number(apt.reschedule_count || 0) >= 3) {
    throw new AppError("Maximum reschedule limit (3) reached for this appointment.", 409);
  }

  const verified = matchesStrictVerification(
    [apt.citizen_phone, apt.citizen_email, apt.national_or_kebele_id, apt.fayda_fin],
    verification,
  );
  if (!verified) {
    throw new AppError(
      "Verification failed. Enter your registered phone number, email, Fayda FIN, or Kebele ID.",
      403,
    );
  }

  const holidayReason = await checkHolidayBlock(apt.department_id, schedCheck.date);
  if (holidayReason) {
    throw new AppError(`Office closed on selected date (${holidayReason}).`, 409);
  }

  const cleanReason =
    typeof reason === "string" && reason.trim()
      ? reason.trim().slice(0, 240)
      : "Rescheduled online by citizen";

  const nextSlip = await withTransaction(async (conn) => {
    const booked = await bookAppointmentInsideTx(conn, {
      serviceRequestId: apt.service_request_id,
      departmentId: apt.department_id,
      serviceContentId: apt.service_content_id,
      woredaId: apt.woreda_id,
      citizenName: apt.citizen_name,
      citizenPhone: apt.citizen_phone,
      citizenEmail: apt.citizen_email,
      nationalOrKebeleId: apt.national_or_kebele_id,
      faydaFin: apt.fayda_fin,
      faydaStatus: apt.fayda_verification_status,
      appointmentDate: schedCheck.date,
      timeSlot: newTimeSlot,
      purpose: apt.purpose,
      citizenNotes: apt.citizen_notes,
      rescheduledFromId: apt.id,
      rescheduleCount: Number(apt.reschedule_count || 0) + 1,
    });

    await conn.execute(
      `UPDATE appointments
       SET status = 'RESCHEDULED',
           notes = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [`Rescheduled to ${booked.confirmationCode}: ${cleanReason}`, apt.id],
    );

    await setVerificationStatus(conn, "APPOINTMENT_SLIP", apt.id, "SUPERSEDED");
    return booked;
  });

  await logAudit({
    userId: null,
    action: `Citizen Rescheduled Appointment -> ${nextSlip.confirmationCode}`,
    targetType: "APPOINTMENT",
    targetId: apt.id,
    targetTitle: apt.confirmation_code,
    details: { newCode: nextSlip.confirmationCode, newDate: schedCheck.date, newTimeSlot },
    req,
  });

  return {
    previousCode: apt.confirmation_code,
    confirmationCode: nextSlip.confirmationCode,
    qrVerificationHash: nextSlip.qrVerificationHash,
    officeName: apt.office_name,
    appointmentDate: schedCheck.date,
    dualAppointmentDate: formatDualCalendar(`${schedCheck.date}T12:00:00Z`),
    timeSlot: newTimeSlot,
    status: "BOOKED",
  };
}

async function cancelPublicAppointment(rawCodeInput, body, req) {
  const rawCode = String(rawCodeInput || "").trim().toUpperCase();
  const { verification = "", reason = "" } = body || {};

  if (!/^HZ-APT-[A-Z0-9]{4,12}$/.test(rawCode)) {
    throw new AppError("Please provide a valid appointment confirmation code.", 400);
  }
  if (String(verification).trim().length < 4) {
    throw new AppError(
      "Please enter the phone number, email, Fayda FIN, or Kebele ID used during booking to verify cancellation.",
      400,
    );
  }

  const [rows] = await pool.execute(
    `SELECT id, confirmation_code, citizen_phone, citizen_email,
            national_or_kebele_id, fayda_fin, status
     FROM appointments WHERE confirmation_code = ? LIMIT 1`,
    [rawCode],
  );
  if (rows.length === 0) throw new AppError("Appointment not found.", 404);
  const apt = rows[0];

  assertValidTransition(APPOINTMENT_TRANSITIONS, apt.status, "CANCELLED", "appointment");

  const verified = matchesStrictVerification(
    [apt.citizen_phone, apt.citizen_email, apt.national_or_kebele_id, apt.fayda_fin],
    verification,
  );
  if (!verified) {
    throw new AppError(
      "Verification did not match our booking records. Check your registered phone, email, or Fayda/Kebele ID.",
      403,
    );
  }

  const cleanReason =
    typeof reason === "string" && reason.trim()
      ? reason.trim().slice(0, 250)
      : "Cancelled by citizen via online tracker.";

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE appointments SET status = 'CANCELLED', notes = ?, updated_at = NOW() WHERE id = ?`,
      [`Cancelled by citizen online: ${cleanReason}`, apt.id],
    );
    await setVerificationStatus(conn, "APPOINTMENT_SLIP", apt.id, "REVOKED");
  });

  await logAudit({
    userId: null,
    action: "Citizen Cancelled Appointment Online",
    targetType: "APPOINTMENT",
    targetId: apt.id,
    targetTitle: apt.confirmation_code,
    details: { reason: cleanReason },
    req,
  });

  return { confirmationCode: apt.confirmation_code, status: "CANCELLED" };
}

async function getAdminAppointments(query, user) {
  const { status, date, search, departmentId } = query;
  const { page, limit, offset } = parsePagination(query, 50, 200);
  const isOfficer = user.role === "DEPARTMENT_OFFICER";

  if (isOfficer && !user.departmentId) {
    return { data: [], meta: { total: 0, page, limit, totalPages: 1 } };
  }

  let whereSql = ` WHERE 1 = 1`;
  const params = [];

  if (isOfficer) {
    whereSql += ` AND a.department_id = ?`;
    params.push(user.departmentId);
  } else if (departmentId && departmentId !== "ALL") {
    const parsedDept = parsePositiveInt(departmentId);
    if (parsedDept) {
      whereSql += ` AND a.department_id = ?`;
      params.push(parsedDept);
    }
  }

  if (status && status !== "ALL") {
    if (!ALLOWED_APPOINTMENT_STATUSES.has(status)) {
      throw new AppError("Invalid appointment status filter.", 400);
    }
    whereSql += ` AND a.status = ?`;
    params.push(status);
  }

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(String(date).trim())) {
    whereSql += ` AND a.appointment_date = ?`;
    params.push(String(date).trim());
  }

  if (typeof search === "string" && search.trim()) {
    const q = `%${escapeSqlLike(search.trim())}%`;
    whereSql += ` AND (a.confirmation_code LIKE ? ESCAPE '\\\\' OR a.citizen_name LIKE ? ESCAPE '\\\\' OR a.citizen_phone LIKE ? ESCAPE '\\\\' OR COALESCE(a.fayda_fin, '') LIKE ? ESCAPE '\\\\')`;
    params.push(q, q, q, q);
  }

  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM appointments a ${whereSql}`,
    params,
  );

  const [rows] = await pool.execute(
    `SELECT a.*, d.office_name AS department_name, c.title AS service_title,
            w.name AS woreda_name, hu.full_name AS handled_by_name
     FROM appointments a
     INNER JOIN departments d ON a.department_id = d.id
     LEFT JOIN contents c ON a.service_content_id = c.id
     LEFT JOIN woredas w ON a.woreda_id = w.id
     LEFT JOIN users hu ON a.handled_by = hu.id
     ${whereSql}
     ORDER BY a.appointment_date ASC, a.time_slot ASC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  let enriched = rows;
  if (rows.length > 0) {
    const ids = rows.map((r) => r.id);
    const placeholders = ids.map(() => "?").join(",");
    const [respRows] = await pool.execute(
      `SELECT ar.*, COALESCE(u.full_name, 'Former Administrator') AS responder_name,
              COALESCE(r.role_name, 'FORMER_STAFF') AS responder_role
       FROM appointment_responses ar
       LEFT JOIN users u ON ar.responder_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id
       WHERE ar.appointment_id IN (${placeholders})
       ORDER BY ar.created_at ASC`,
      ids,
    );
    enriched = rows.map((r) => ({
      ...r,
      dualAppointmentDate: formatDualCalendar(`${String(r.appointment_date).slice(0, 10)}T12:00:00Z`),
      responses: respRows.filter((x) => Number(x.appointment_id) === Number(r.id)),
    }));
  }

  return {
    data: enriched,
    meta: {
      total: Number(total),
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
    },
  };
}

async function updateAppointmentStatus(idInput, body, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid appointment ID.", 400);

  const { status, notes } = body || {};
  if (!ALLOWED_APPOINTMENT_STATUSES.has(status)) {
    throw new AppError("Invalid appointment status.", 400);
  }

  const [rows] = await pool.execute(
    `SELECT id, department_id, confirmation_code, status, citizen_phone, citizen_email
     FROM appointments WHERE id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Appointment not found.", 404);
  const apt = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(apt.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: appointment belongs to another department.", 403);
  }

  assertValidTransition(APPOINTMENT_TRANSITIONS, apt.status, status, "appointment");
  const cleanNotes = notes !== undefined ? String(notes || "").trim() || null : null;

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE appointments
       SET status = ?,
           notes = COALESCE(?, notes),
           handled_by = ?,
           checked_in_at = CASE WHEN ? = 'CHECKED_IN' AND checked_in_at IS NULL THEN NOW() ELSE checked_in_at END,
           responded_at = CASE WHEN ? IS NOT NULL OR ? <> 'BOOKED' THEN COALESCE(responded_at, NOW()) ELSE responded_at END
       WHERE id = ?`,
      [status, cleanNotes, user.id, status, cleanNotes, status, id],
    );

    if (status === "CANCELLED") {
      await setVerificationStatus(conn, "APPOINTMENT_SLIP", id, "REVOKED");
    }

    await queueStatusNotification(conn, {
      referenceCode: apt.confirmation_code,
      entityType: "APPOINTMENT",
      status,
      phone: apt.citizen_phone,
      email: apt.citizen_email,
    });
  });

  await logAudit({
    userId: user.id,
    action: `Updated Appointment Status to ${status}`,
    targetType: "APPOINTMENT",
    targetId: id,
    targetTitle: apt.confirmation_code,
    req,
  });

  return { message: `Appointment updated to ${status}.` };
}

async function postAppointmentResponse(idInput, body, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid appointment ID.", 400);

  const { responseText, isPublic = true, nextStatus } = body || {};
  const cleanText = typeof responseText === "string" ? responseText.trim() : "";
  if (!cleanText || cleanText.length > 4000) {
    throw new AppError("Official response text is required (max 4000 characters).", 400);
  }

  const [existing] = await pool.execute(
    `SELECT id, department_id, confirmation_code, status FROM appointments WHERE id = ? LIMIT 1`,
    [id],
  );
  if (existing.length === 0) throw new AppError("Appointment not found.", 404);
  const apt = existing[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(apt.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: you may only respond to appointments assigned to your department.", 403);
  }

  let resolvedStatus = apt.status;
  if (nextStatus && ALLOWED_APPOINTMENT_STATUSES.has(nextStatus)) {
    assertValidTransition(APPOINTMENT_TRANSITIONS, apt.status, nextStatus, "appointment");
    resolvedStatus = nextStatus;
  }

  const responseId = await withTransaction(async (conn) => {
    const [ins] = await conn.execute(
      `INSERT INTO appointment_responses (appointment_id, responder_id, response_text, is_public)
       VALUES (?, ?, ?, ?)`,
      [id, user.id, cleanText, isPublic ? 1 : 0],
    );

    await conn.execute(
      `UPDATE appointments
       SET status = ?, handled_by = ?, responded_at = NOW(),
           checked_in_at = CASE WHEN ? = 'CHECKED_IN' AND checked_in_at IS NULL THEN NOW() ELSE checked_in_at END
       WHERE id = ?`,
      [resolvedStatus, user.id, resolvedStatus, id],
    );

    return ins.insertId;
  });

  await logAudit({
    userId: user.id,
    action: `Posted Official Appointment Response (${resolvedStatus})`,
    targetType: "APPOINTMENT",
    targetId: id,
    targetTitle: apt.confirmation_code,
    details: { responseId, isPublic: Boolean(isPublic) },
    req,
  });

  return { id: responseId, status: resolvedStatus };
}

/**
 * Officer-Only Office Visit Assignment (`POST /api/admin/appointments`)
 * Replaces citizen self-booking: Department Officers review a service request (or walk-in dossier)
 * and assign a confirmed Hosaena desk visit date & window with atomic slot locking + SMS/Email alert.
 */
async function assignOfficerAppointment(body, user, req) {
  const {
    serviceRequestId,
    departmentId: bodyDeptId,
    woredaId,
    citizenName,
    citizenPhone,
    citizenEmail,
    nationalOrKebeleId,
    faydaFin,
    appointmentDate,
    timeSlot,
    purpose,
    notes,
  } = body || {};

  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  const deptId = isOfficer ? user.departmentId : parsePositiveInt(bodyDeptId);
  if (!deptId) {
    throw new AppError("A valid target department is required to assign a visit appointment.", 400);
  }

  if (!ALLOWED_APPOINTMENT_SLOTS.includes(timeSlot)) {
    throw new AppError("Please select a valid office time slot.", 400);
  }

  const schedCheck = validateOfficeScheduleDate(appointmentDate);
  if (!schedCheck.ok) {
    throw new AppError(schedCheck.message, 400);
  }

  const holidayReason = await checkHolidayBlock(deptId, schedCheck.date);
  if (holidayReason) {
    throw new AppError(`Cannot schedule on ${schedCheck.date}: ${holidayReason}.`, 409);
  }

  const [deptRows] = await pool.execute(
    `SELECT id, office_name FROM departments WHERE id = ? LIMIT 1`,
    [deptId],
  );
  if (deptRows.length === 0) throw new AppError("Selected office not found.", 404);

  let srRow = null;
  const parsedSrId = serviceRequestId ? parsePositiveInt(serviceRequestId) : null;
  if (serviceRequestId && !parsedSrId) {
    throw new AppError("Invalid service request ID.", 400);
  }
  if (parsedSrId) {
    const [srRows] = await pool.execute(
      `SELECT sr.*, c.title AS service_title
       FROM service_requests sr
       INNER JOIN contents c ON sr.service_content_id = c.id
       WHERE sr.id = ? LIMIT 1`,
      [parsedSrId],
    );
    if (srRows.length === 0) throw new AppError("Linked service request not found.", 404);
    srRow = srRows[0];
    if (isOfficer && Number(srRow.department_id) !== Number(user.departmentId)) {
      throw new AppError("Access denied: service request belongs to another department.", 403);
    }
  }

  const cleanName = srRow
    ? srRow.applicant_name
    : typeof citizenName === "string"
      ? citizenName.trim()
      : "";
  const cleanPhone = srRow
    ? srRow.applicant_phone
    : typeof citizenPhone === "string"
      ? citizenPhone.trim()
      : "";
  const cleanEmail = srRow
    ? srRow.applicant_email
    : typeof citizenEmail === "string" && citizenEmail.trim()
      ? citizenEmail.trim()
      : null;

  if (!cleanName || !cleanPhone) {
    throw new AppError("Applicant full name and active phone number are required.", 400);
  }
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    throw new AppError("Please provide a valid email address or leave blank.", 400);
  }

  const cleanPurpose =
    typeof purpose === "string" && purpose.trim()
      ? purpose.trim().slice(0, 255)
      : srRow
        ? `Office Verification / Pickup: ${srRow.service_title}`.slice(0, 255)
        : "Assigned Office Verification Visit";

  const resolvedWoredaId = srRow
    ? srRow.woreda_id
    : woredaId
      ? parsePositiveInt(woredaId)
      : null;

  const { fin: cleanFaydaFin, status: faydaStatus } = srRow
    ? { fin: srRow.fayda_fin, status: srRow.fayda_verification_status }
    : normalizeFaydaFin(faydaFin);

  const cleanNotes = typeof notes === "string" && notes.trim() ? notes.trim().slice(0, 2000) : null;

  const booked = await withTransaction(async (conn) => {
    const result = await bookAppointmentInsideTx(conn, {
      serviceRequestId: parsedSrId,
      departmentId: deptId,
      serviceContentId: srRow ? srRow.service_content_id : null,
      woredaId: resolvedWoredaId,
      citizenName: cleanName,
      citizenPhone: cleanPhone,
      citizenEmail: cleanEmail,
      nationalOrKebeleId: srRow ? srRow.national_or_kebele_id : nationalOrKebeleId || null,
      faydaFin: cleanFaydaFin,
      faydaStatus,
      appointmentDate: schedCheck.date,
      timeSlot,
      purpose: cleanPurpose,
      citizenNotes: null,
    });

    if (cleanNotes) {
      await conn.execute(
        `UPDATE appointments SET notes = ?, handled_by = ? WHERE id = ?`,
        [cleanNotes, user.id, result.id],
      );
    } else {
      await conn.execute(
        `UPDATE appointments SET handled_by = ? WHERE id = ?`,
        [user.id, result.id],
      );
    }

    if (parsedSrId) {
      await queueStatusNotification(conn, {
        referenceCode: result.confirmationCode,
        entityType: "APPOINTMENT",
        status: "BOOKED",
        phone: cleanPhone,
        email: cleanEmail,
      });
    }

    return result;
  });

  await logAudit({
    userId: user.id,
    action: `Assigned Official Visit Appointment (${booked.confirmationCode})`,
    targetType: "APPOINTMENT",
    targetId: booked.id,
    targetTitle: `${cleanName} — ${schedCheck.date} ${timeSlot}`,
    req,
  });

  return {
    id: booked.id,
    confirmationCode: booked.confirmationCode,
    qrVerificationHash: booked.qrVerificationHash,
    officeName: deptRows[0].office_name,
    purpose: cleanPurpose,
    appointmentDate: schedCheck.date,
    dualAppointmentDate: formatDualCalendar(`${schedCheck.date}T12:00:00Z`),
    timeSlot,
    status: "BOOKED",
  };
}

/**
 * Office Slot Capacities & Holiday Closures (`office_slot_configs`, `office_holiday_blocks`)
 */
async function getOfficeScheduleSettings(departmentIdInput, user) {
  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  const deptId = isOfficer ? user.departmentId : parsePositiveInt(departmentIdInput);
  if (!deptId) {
    throw new AppError("Valid department ID is required to load schedule configuration.", 400);
  }

  const [cfgMap, [holidays]] = await Promise.all([
    getSlotCapacityMap(deptId),
    pool.execute(
      `SELECT id, department_id, DATE_FORMAT(holiday_date, '%Y-%m-%d') AS holiday_date, reason, created_at
       FROM office_holiday_blocks
       WHERE department_id IS NULL OR department_id = ?
       ORDER BY holiday_date ASC`,
      [deptId],
    ),
  ]);

  const slots = ALLOWED_APPOINTMENT_SLOTS.map((timeSlot) => {
    const cfg = cfgMap.get(timeSlot) || { capacity: DEFAULT_SLOT_CAPACITY, isActive: true };
    return {
      timeSlot,
      capacity: cfg.capacity,
      isActive: cfg.isActive,
    };
  });

  return {
    departmentId: deptId,
    slots,
    holidays: holidays.map((h) => ({
      ...h,
      isZoneWide: h.department_id === null,
    })),
  };
}

async function upsertOfficeSlotConfig(body, user, req) {
  const { departmentId: bodyDeptId, timeSlot, capacity, isActive = true } = body || {};
  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  const deptId = isOfficer ? user.departmentId : parsePositiveInt(bodyDeptId);

  if (!deptId) {
    throw new AppError("A valid department ID is required.", 400);
  }
  if (!ALLOWED_APPOINTMENT_SLOTS.includes(timeSlot)) {
    throw new AppError("Invalid office time slot.", 400);
  }
  const capNum = Number(capacity);
  if (!Number.isInteger(capNum) || capNum < 0 || capNum > 50) {
    throw new AppError("Slot capacity must be a whole number between 0 and 50.", 400);
  }

  const activeFlag = isActive ? 1 : 0;
  await pool.execute(
    `INSERT INTO office_slot_configs (department_id, time_slot, capacity, is_active)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       capacity = VALUES(capacity),
       is_active = VALUES(is_active)`,
    [deptId, timeSlot, capNum, activeFlag],
  );

  await logAudit({
    userId: user.id,
    action: `Updated Appointment Slot Config (${timeSlot}: cap ${capNum}, ${activeFlag ? "ACTIVE" : "PAUSED"})`,
    targetType: "APPOINTMENT_CONFIG",
    targetId: deptId,
    targetTitle: `${timeSlot} (Dept #${deptId})`,
    req,
  });

  return getOfficeScheduleSettings(deptId, user);
}

async function createOfficeHolidayBlock(body, user, req) {
  const { departmentId: bodyDeptId, holidayDate, reason, zoneWide = false } = body || {};
  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  const deptId = isOfficer
    ? user.departmentId
    : zoneWide
      ? null
      : parsePositiveInt(bodyDeptId);

  if (isOfficer && !deptId) {
    throw new AppError("Department assignment required to add holiday blocks.", 403);
  }
  if (!isOfficer && !zoneWide && !deptId) {
    throw new AppError("Select a department or mark the closure as Zone-Wide.", 400);
  }
  if (!isValidIsoDate(holidayDate)) {
    throw new AppError("Valid holiday date (YYYY-MM-DD) is required.", 400);
  }
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 200) : "";
  if (!cleanReason) {
    throw new AppError("Closure reason is required.", 400);
  }

  const cleanDate = holidayDate.trim();
  const [dupRows] = await pool.execute(
    `SELECT id FROM office_holiday_blocks
     WHERE holiday_date = ? AND (department_id <=> ?) LIMIT 1`,
    [cleanDate, deptId],
  );
  if (dupRows.length > 0) {
    throw new AppError("A closure already exists for that date and scope.", 409);
  }

  const [ins] = await pool.execute(
    `INSERT INTO office_holiday_blocks (department_id, holiday_date, reason, created_by)
     VALUES (?, ?, ?, ?)`,
    [deptId, cleanDate, cleanReason, user.id],
  );

  await logAudit({
    userId: user.id,
    action: `Added Office Holiday Closure (${cleanDate})`,
    targetType: "APPOINTMENT_HOLIDAY",
    targetId: ins.insertId,
    targetTitle: cleanReason,
    req,
  });

  return { id: ins.insertId, departmentId: deptId, holidayDate: cleanDate, reason: cleanReason };
}

async function deleteOfficeHolidayBlock(idInput, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid holiday block ID.", 400);

  const [rows] = await pool.execute(
    `SELECT id, department_id, DATE_FORMAT(holiday_date, '%Y-%m-%d') AS holiday_date, reason
     FROM office_holiday_blocks WHERE id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Holiday closure not found.", 404);
  const block = rows[0];

  if (
    user.role === "DEPARTMENT_OFFICER" &&
    (block.department_id === null || Number(block.department_id) !== Number(user.departmentId))
  ) {
    throw new AppError("Access denied: you may only delete closures belonging to your department.", 403);
  }

  await pool.execute(`DELETE FROM office_holiday_blocks WHERE id = ?`, [id]);

  await logAudit({
    userId: user.id,
    action: `Removed Office Holiday Closure (${block.holiday_date})`,
    targetType: "APPOINTMENT_HOLIDAY",
    targetId: id,
    targetTitle: block.reason,
    req,
  });

  return { message: "Holiday closure removed." };
}

module.exports = {
  DEFAULT_SLOT_CAPACITY,
  validateOfficeScheduleDate,
  getAppointmentSlots,
  bookAppointmentInsideTx,
  bookStandaloneAppointment,
  assignOfficerAppointment,
  reschedulePublicAppointment,
  cancelPublicAppointment,
  getAdminAppointments,
  updateAppointmentStatus,
  postAppointmentResponse,
  getOfficeScheduleSettings,
  upsertOfficeSlotConfig,
  createOfficeHolidayBlock,
  deleteOfficeHolidayBlock,
  matchesStrictVerification,
};
