const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { AppError } = require("../middleware/error.middleware");
const { normalizeFaydaFin } = require("../middleware/validate.middleware");
const { formatDualCalendar } = require("../utils/ethiopianCalendar");
const { resolvePrivateServiceFileSafe } = require("../middleware/upload.middleware");
const {
  SERVICE_REQUEST_TRANSITIONS,
  assertValidTransition,
} = require("../utils/stateMachines");
const {
  ALLOWED_APPOINTMENT_SLOTS,
  ALLOWED_SERVICE_REQUEST_STATUSES,
  escapeSqlLike,
  isValidEmail,
  normalizePhoneDigits,
  normalizePhoneLast9,
  parsePagination,
  parsePositiveInt,
} = require("../utils/validators");
const { queueStatusNotification } = require("./notification.service");
const {
  validateOfficeScheduleDate,
  bookAppointmentInsideTx,
  matchesStrictVerification,
} = require("./appointment.service");
const {
  generateVerificationHash,
  registerVerificationRecord,
} = require("./verification.service");

function cleanupUploadedFiles(files) {
  for (const f of Array.isArray(files) ? files : []) {
    try {
      if (f?.path && fs.existsSync(f.path)) fs.unlinkSync(f.path);
    } catch {
      // Ignore cleanup failure
    }
  }
}

async function submitServiceRequest(body, uploadedFiles = []) {
  try {
    const {
      serviceContentId,
      woredaId,
      applicantName,
      applicantPhone,
      applicantEmail,
      nationalOrKebeleId,
      faydaFin,
      applicantNotes,
      bookAppointment,
      appointmentDate,
      timeSlot,
    } = body || {};

    const srvId = parsePositiveInt(serviceContentId);
    const cleanName = typeof applicantName === "string" ? applicantName.trim() : "";
    const cleanPhone = typeof applicantPhone === "string" ? applicantPhone.trim() : "";
    const cleanEmail =
      typeof applicantEmail === "string" && applicantEmail.trim()
        ? applicantEmail.trim()
        : null;

    if (!srvId || !cleanName || !cleanPhone) {
      throw new AppError("Service selection, full name, and phone number are required.", 400);
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      throw new AppError("Please provide a valid email address.", 400);
    }

    const { fin: cleanFaydaFin, status: faydaStatus } = normalizeFaydaFin(faydaFin);

    const [srvRows] = await pool.execute(
      `SELECT c.id, c.title, COALESCE(sd.responsible_department_id, c.department_id) AS dept_id,
              COALESCE(sd.sla_hours, 48) AS sla_hours
       FROM contents c
       LEFT JOIN service_details sd ON c.id = sd.content_id
       WHERE c.id = ? AND c.content_type = 'SERVICE' AND c.status = 'PUBLISHED'
       LIMIT 1`,
      [srvId],
    );
    if (srvRows.length === 0 || !srvRows[0].dept_id) {
      throw new AppError("Selected public service was not found or is not active.", 404);
    }
    const serviceRow = srvRows[0];
    const slaHoursTarget = Math.min(Math.max(24, Number(serviceRow.sla_hours || 48)), 720);

    let resolvedWoredaId = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (!parsedW) throw new AppError("Invalid woreda selection.", 400);
      const [wRows] = await pool.execute(
        `SELECT id FROM woredas WHERE id = ? AND is_active = 1 LIMIT 1`,
        [parsedW],
      );
      if (wRows.length === 0) throw new AppError("Selected woreda not found.", 400);
      resolvedWoredaId = parsedW;
    }

    if (bookAppointment === true || bookAppointment === "true") {
      throw new AppError(
        "Citizen appointment self-scheduling is disabled. Department officers assign visit dates after reviewing your application.",
        403,
      );
    }

    const referenceCode = `HZ-SRV-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const qrHash = generateVerificationHash(referenceCode, cleanPhone, cleanFaydaFin || "", Date.now());
    const phoneLast9 = normalizePhoneLast9(cleanPhone);

    const resultPayload = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO service_requests
          (reference_code, service_content_id, department_id, woreda_id, applicant_name,
           applicant_phone, phone_last9, applicant_email, national_or_kebele_id, fayda_fin, fayda_verification_status,
           applicant_notes, status, qr_verification_hash, sla_hours_target, sla_due_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))`,
        [
          referenceCode,
          serviceRow.id,
          serviceRow.dept_id,
          resolvedWoredaId,
          cleanName.slice(0, 150),
          cleanPhone.slice(0, 40),
          phoneLast9,
          cleanEmail,
          nationalOrKebeleId ? String(nationalOrKebeleId).trim().slice(0, 80) : null,
          cleanFaydaFin,
          faydaStatus,
          applicantNotes ? String(applicantNotes).trim().slice(0, 3000) : null,
          qrHash,
          slaHoursTarget,
          slaHoursTarget,
        ],
      );

      await queueStatusNotification(conn, {
        referenceCode,
        entityType: "SERVICE_REQUEST",
        status: "SUBMITTED",
        phone: cleanPhone,
        email: cleanEmail,
      });

      const requestId = ins.insertId;

      for (const file of uploadedFiles) {
        await conn.execute(
          `INSERT INTO service_request_attachments
            (request_id, original_file_name, stored_file_name, file_path, mime_type, file_size)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            requestId,
            String(file.originalname).slice(0, 255),
            file.filename,
            `/private_uploads/service_requests/${file.filename}`,
            file.mimetype,
            file.size,
          ],
        );
      }

      await registerVerificationRecord(conn, {
        verificationCode: referenceCode,
        entityType: "SERVICE_RECEIPT",
        entityId: requestId,
        referenceCode,
        title: serviceRow.title,
        departmentId: serviceRow.dept_id,
        documentHash: qrHash,
        status: "VALID",
        metadata: { slaHoursTarget, hasFaydaFin: Boolean(cleanFaydaFin) },
      });

      return { requestId, appointmentCode: null };
    });

    return {
      id: resultPayload.requestId,
      referenceCode,
      appointmentCode: resultPayload.appointmentCode,
      qrVerificationHash: qrHash,
      faydaStatus,
      slaHoursTarget,
      serviceTitle: serviceRow.title,
      status: "SUBMITTED",
      dualSubmittedAt: formatDualCalendar(new Date()),
    };
  } catch (err) {
    cleanupUploadedFiles(uploadedFiles);
    throw err;
  }
}

/**
 * Unified Public Tracker (`GET /api/public/track/:code?verify=...` or `POST /api/public/track/lookup`)
 * Enforces PII protection: without a verified 2nd factor (phone/email/Fayda FIN/Kebele ID/TIN),
 * sensitive names, company info, interview locations, and internal notes are redacted.
 */
async function trackPublicTicket(rawCodeInput, verifyFactor = "") {
  const rawCode = String(rawCodeInput || "").trim().toUpperCase();
  if (!/^HZ-(FDB|SRV|APT|JOB|BID)-[A-Z0-9]{4,12}$/.test(rawCode)) {
    throw new AppError(
      "Please enter a valid tracking code (e.g., HZ-FDB-..., HZ-SRV-..., HZ-JOB-..., HZ-BID-..., or HZ-APT-...).",
      400,
    );
  }
  const cleanVerify = String(verifyFactor || "").trim();

  if (rawCode.startsWith("HZ-BID-")) {
    const [bidRows] = await pool.execute(
      `SELECT bs.*, c.title AS tender_title, ad.bid_reference, ad.bid_closing_at,
              ad.bid_opening_at, ad.award_status,
              d.office_name, d.address AS office_address, d.phone AS office_phone,
              w.name AS woreda_name
       FROM bid_submissions bs
       INNER JOIN contents c ON bs.announcement_content_id = c.id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN woredas w ON bs.woreda_id = w.id
       WHERE bs.reference_code = ?
       LIMIT 1`,
      [rawCode],
    );
    if (bidRows.length === 0) throw new AppError("No procurement bid found with that reference code.", 404);
    const bid = bidRows[0];
    const verified = cleanVerify
      ? matchesStrictVerification(
          [bid.contact_phone, bid.contact_email, bid.tin_number, bid.fayda_fin],
          cleanVerify,
        )
      : false;
    if (cleanVerify && !verified) {
      throw new AppError("Second-factor verification did not match our bid registration records.", 403);
    }

    const isBidSealed = !bid.opened_at || ["SUBMITTED", "UNDER_EVALUATION"].includes(bid.status);
    return {
      recordType: "BID_SUBMISSION",
      referenceCode: bid.reference_code,
      requiresVerification: !verified,
      verified,
      title: bid.bid_reference ? `${bid.tender_title} (${bid.bid_reference})` : bid.tender_title,
      companyName: verified ? bid.company_name : undefined,
      vendorCategory: bid.vendor_category,
      proposedAmount: !verified
        ? "Protected (Verify Identity to View)"
        : isBidSealed
          ? "Sealed Offer (Confidential Until Formal Opening)"
          : bid.proposed_amount,
      tenderAwardStatus: bid.award_status,
      department: bid.office_name || "Hadiya Zone Procurement Committee",
      officeAddress: bid.office_address || null,
      officePhone: bid.office_phone || null,
      woreda: bid.woreda_name,
      status: bid.status,
      officerRemarks: verified ? bid.evaluator_remarks : undefined,
      qrVerificationHash: verified ? bid.qr_verification_hash : undefined,
      submittedAt: bid.submitted_at,
      dualSubmittedAt: formatDualCalendar(bid.submitted_at),
      updatedAt: bid.updated_at,
    };
  }

  if (rawCode.startsWith("HZ-JOB-")) {
    const [jobRows] = await pool.execute(
      `SELECT va.*, v.vacancy_code, v.title AS vacancy_title,
              d.office_name, d.address AS office_address, d.phone AS office_phone,
              w.name AS woreda_name
       FROM vacancy_applications va
       INNER JOIN vacancies v ON va.vacancy_id = v.id
       INNER JOIN departments d ON v.department_id = d.id
       LEFT JOIN woredas w ON va.woreda_id = w.id
       WHERE va.reference_code = ?
       LIMIT 1`,
      [rawCode],
    );
    if (jobRows.length === 0) throw new AppError("No job application found with that reference code.", 404);
    const job = jobRows[0];
    const verified = cleanVerify
      ? matchesStrictVerification(
          [job.applicant_phone, job.applicant_email, job.national_or_kebele_id, job.fayda_fin],
          cleanVerify,
        )
      : false;
    if (cleanVerify && !verified) {
      throw new AppError("Second-factor verification did not match applicant records.", 403);
    }

    return {
      recordType: "VACANCY_APPLICATION",
      referenceCode: job.reference_code,
      requiresVerification: !verified,
      verified,
      title: `${job.vacancy_title} (${job.vacancy_code})`,
      applicantName: verified ? job.applicant_name : undefined,
      faydaVerificationStatus: verified ? job.fayda_verification_status : undefined,
      department: job.office_name,
      officeAddress: job.office_address || null,
      officePhone: job.office_phone || null,
      woreda: job.woreda_name,
      status: job.status,
      officerRemarks: verified ? job.reviewer_remarks : undefined,
      interview:
        verified && job.interview_date
          ? {
              date: job.interview_date,
              dualDate: formatDualCalendar(job.interview_date),
              location: job.interview_location,
            }
          : null,
      qrVerificationHash: verified ? job.qr_verification_hash : undefined,
      submittedAt: job.submitted_at,
      dualSubmittedAt: formatDualCalendar(job.submitted_at),
      updatedAt: job.updated_at,
    };
  }

  if (rawCode.startsWith("HZ-FDB-")) {
    const [rows] = await pool.execute(
      `SELECT f.*, d.office_name, d.address AS office_address, d.phone AS office_phone
       FROM feedback f
       LEFT JOIN departments d ON f.target_department_id = d.id
       WHERE f.reference_code = ? LIMIT 1`,
      [rawCode],
    );
    if (rows.length === 0) throw new AppError("No feedback ticket found with that reference code.", 404);
    const ticket = rows[0];

    // Treat anonymous feedback as unauthenticated: require matching submission contact
    // before unlocking subject or public replies, and omit staff names completely.
    const capturedContacts = [
      ticket.citizen_phone,
      ticket.citizen_email,
      ticket.fayda_fin,
      ticket.citizen_contact && ticket.citizen_contact !== "Anonymous Citizen"
        ? ticket.citizen_contact
        : null,
    ].filter(Boolean);

    const hasVerificationContact = capturedContacts.length > 0;
    const verified =
      cleanVerify && hasVerificationContact
        ? matchesStrictVerification(capturedContacts, cleanVerify)
        : false;

    if (cleanVerify && !verified) {
      throw new AppError(
        hasVerificationContact
          ? "Second-factor verification did not match feedback submission contact."
          : "This anonymous feedback has no stored contact factor; only status and responsible office are public.",
        403,
      );
    }

    const [responses] = verified
      ? await pool.execute(
          `SELECT fr.id, fr.response_text, fr.created_at,
                  'Department Case Officer' AS responder_role
           FROM feedback_responses fr
           WHERE fr.feedback_id = ? AND fr.is_public = 1
           ORDER BY fr.created_at ASC`,
          [ticket.id],
        )
      : [[]];

    return {
      recordType: "FEEDBACK",
      referenceCode: ticket.reference_code,
      requiresVerification: !verified,
      hasVerificationContact,
      verified,
      title: verified ? ticket.subject : `Feedback Ticket (${ticket.category})`,
      category: ticket.category,
      department: ticket.office_name || "General Zone Administration",
      officeAddress: ticket.office_address || null,
      officePhone: ticket.office_phone || null,
      status: ticket.status,
      slaDueAt: ticket.sla_due_at,
      dualSlaDueAt: formatDualCalendar(ticket.sla_due_at),
      submittedAt: ticket.created_at,
      dualSubmittedAt: formatDualCalendar(ticket.created_at),
      respondedAt: ticket.responded_at,
      responses,
    };
  }

  if (rawCode.startsWith("HZ-SRV-")) {
    const [rows] = await pool.execute(
      `SELECT sr.*, c.title AS service_title,
              d.office_name, d.address AS office_address, d.phone AS office_phone,
              w.name AS woreda_name,
              a.confirmation_code AS appointment_code, a.appointment_date, a.time_slot, a.status AS appointment_status
       FROM service_requests sr
       INNER JOIN contents c ON sr.service_content_id = c.id
       INNER JOIN departments d ON sr.department_id = d.id
       LEFT JOIN woredas w ON sr.woreda_id = w.id
       LEFT JOIN appointments a ON a.service_request_id = sr.id AND a.status <> 'RESCHEDULED'
       WHERE sr.reference_code = ?
       LIMIT 1`,
      [rawCode],
    );
    if (rows.length === 0) throw new AppError("No service request found with that tracking ID.", 404);
    const sr = rows[0];
    const verified = cleanVerify
      ? matchesStrictVerification(
          [sr.applicant_phone, sr.applicant_email, sr.national_or_kebele_id, sr.fayda_fin],
          cleanVerify,
        )
      : false;
    if (cleanVerify && !verified) {
      throw new AppError("Second-factor verification did not match applicant records.", 403);
    }

    return {
      recordType: "SERVICE_REQUEST",
      referenceCode: sr.reference_code,
      requiresVerification: !verified,
      verified,
      title: sr.service_title,
      applicantName: verified ? sr.applicant_name : undefined,
      faydaVerificationStatus: verified ? sr.fayda_verification_status : undefined,
      department: sr.office_name,
      officeAddress: sr.office_address || null,
      officePhone: sr.office_phone || null,
      woreda: sr.woreda_name,
      status: sr.status,
      slaHoursTarget: sr.sla_hours_target,
      slaDueAt: sr.sla_due_at,
      dualSlaDueAt: formatDualCalendar(sr.sla_due_at),
      officerRemarks: verified ? sr.officer_remarks : undefined,
      qrVerificationHash: verified ? sr.qr_verification_hash : undefined,
      submittedAt: sr.submitted_at,
      dualSubmittedAt: formatDualCalendar(sr.submitted_at),
      updatedAt: sr.updated_at,
      appointment: sr.appointment_code
        ? verified
          ? {
              linked: true,
              confirmationCode: sr.appointment_code,
              date: sr.appointment_date,
              dualDate: sr.appointment_date
                ? formatDualCalendar(`${String(sr.appointment_date).slice(0, 10)}T12:00:00Z`)
                : null,
              timeSlot: sr.time_slot,
              status: sr.appointment_status,
            }
          : {
              linked: true,
              status: sr.appointment_status,
            }
        : null,
    };
  }

  const [aptRows] = await pool.execute(
    `SELECT a.*, d.office_name, d.address AS office_address, d.phone AS office_phone,
            c.title AS service_title, w.name AS woreda_name
     FROM appointments a
     INNER JOIN departments d ON a.department_id = d.id
     LEFT JOIN contents c ON a.service_content_id = c.id
     LEFT JOIN woredas w ON a.woreda_id = w.id
     WHERE a.confirmation_code = ?
     LIMIT 1`,
    [rawCode],
  );
  if (aptRows.length === 0) throw new AppError("No office appointment found with that confirmation code.", 404);
  const apt = aptRows[0];
  const verified = cleanVerify
    ? matchesStrictVerification(
        [apt.citizen_phone, apt.citizen_email, apt.national_or_kebele_id, apt.fayda_fin],
        cleanVerify,
      )
    : false;
  if (cleanVerify && !verified) {
    throw new AppError("Second-factor verification did not match booking records.", 403);
  }

  const [aptResponses] = verified
    ? await pool.execute(
        `SELECT ar.id, ar.response_text, ar.created_at,
                'Department Case Officer' AS responder_role
         FROM appointment_responses ar
         WHERE ar.appointment_id = ? AND ar.is_public = 1
         ORDER BY ar.created_at ASC`,
        [apt.id],
      )
    : [[]];

  return {
    recordType: "APPOINTMENT",
    referenceCode: apt.confirmation_code,
    requiresVerification: !verified,
    verified,
    title: verified ? (apt.purpose || apt.service_title || "Office Visit Appointment") : (apt.service_title || "Office Visit Appointment"),
    citizenName: verified ? apt.citizen_name : undefined,
    faydaVerificationStatus: verified ? apt.fayda_verification_status : undefined,
    purpose: verified ? apt.purpose : undefined,
    citizenNotes: verified ? apt.citizen_notes : undefined,
    departmentId: apt.department_id,
    department: apt.office_name,
    officeAddress: apt.office_address || null,
    officePhone: apt.office_phone || null,
    woreda: apt.woreda_name,
    status: apt.status,
    rescheduleCount: Number(apt.reschedule_count || 0),
    appointment: verified
      ? {
          confirmationCode: apt.confirmation_code,
          departmentId: apt.department_id,
          date: apt.appointment_date,
          dualDate: formatDualCalendar(`${String(apt.appointment_date).slice(0, 10)}T12:00:00Z`),
          timeSlot: apt.time_slot,
          status: apt.status,
          purpose: apt.purpose,
        }
      : {
          departmentId: apt.department_id,
          status: apt.status,
        },
    officerRemarks: verified ? apt.notes : undefined,
    responses: aptResponses,
    respondedAt: apt.responded_at,
    submittedAt: apt.created_at,
    dualSubmittedAt: formatDualCalendar(apt.created_at),
    updatedAt: apt.updated_at,
  };
}

function phoneMatches(storedPhone, targetLast9) {
  if (!storedPhone || !targetLast9 || targetLast9.length < 9) return false;
  return normalizePhoneDigits(storedPhone) === targetLast9;
}

async function recoverPublicTickets(body) {
  const { ticketType = "ALL", phone = "", email = "", verificationValue = "" } = body || {};

  const cleanPhoneDigits = normalizePhoneDigits(phone);
  const hasPhone = cleanPhoneDigits.length >= 9;
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const hasEmail = Boolean(cleanEmail && isValidEmail(cleanEmail));
  const cleanVerify = typeof verificationValue === "string" ? verificationValue.trim() : "";

  if (!hasPhone && !hasEmail) {
    throw new AppError(
      "Please provide your 9-digit Ethiopian mobile number (e.g. 0911223344 or 911223344) or registered email address.",
      400,
    );
  }
  if (!(hasPhone && hasEmail) && cleanVerify.length < 4) {
    throw new AppError(
      "For your privacy, please also enter your Fayda FIN, Kebele ID, TIN, full name, or second contact detail (4+ chars).",
      400,
    );
  }

  const phoneLast9 = hasPhone ? cleanPhoneDigits.slice(-9) : null;
  const scope = String(ticketType || "ALL").toUpperCase();
  const results = [];

  const checkRowMatch = (rowPhone, rowEmail, strictFields = []) => {
    const pMatch = hasPhone && phoneMatches(rowPhone, phoneLast9);
    const eMatch = hasEmail && String(rowEmail || "").trim().toLowerCase() === cleanEmail;
    if (hasPhone && hasEmail) return pMatch && eMatch;
    if (!pMatch && !eMatch) return false;
    return matchesStrictVerification([...strictFields, rowPhone, rowEmail], cleanVerify);
  };

  if (scope === "ALL" || scope === "SERVICE_REQUEST") {
    const conds = [];
    const params = [];
    if (hasEmail) {
      conds.push(`LOWER(COALESCE(sr.applicant_email, '')) = ?`);
      params.push(cleanEmail);
    }
    if (hasPhone) {
      conds.push(`sr.phone_last9 = ?`);
      params.push(phoneLast9);
    }
    const [srRows] = await pool.execute(
      `SELECT sr.reference_code, sr.applicant_name, sr.applicant_phone, sr.applicant_email,
              sr.national_or_kebele_id, sr.fayda_fin, sr.status, sr.submitted_at,
              c.title AS service_title, d.office_name
       FROM service_requests sr
       INNER JOIN contents c ON sr.service_content_id = c.id
       INNER JOIN departments d ON sr.department_id = d.id
       WHERE ${conds.join(" OR ")}
       ORDER BY sr.submitted_at DESC LIMIT 25`,
      params,
    );
    for (const r of srRows) {
      if (checkRowMatch(r.applicant_phone, r.applicant_email, [r.applicant_name, r.national_or_kebele_id, r.fayda_fin])) {
        results.push({
          referenceCode: r.reference_code,
          recordType: "SERVICE_REQUEST",
          title: r.service_title,
          department: r.office_name,
          status: r.status,
          submittedAt: r.submitted_at,
        });
      }
    }
  }

  if (scope === "ALL" || scope === "JOB_APPLICATION") {
    const conds = [];
    const params = [];
    if (hasEmail) {
      conds.push(`LOWER(COALESCE(va.applicant_email, '')) = ?`);
      params.push(cleanEmail);
    }
    if (hasPhone) {
      conds.push(`va.phone_last9 = ?`);
      params.push(phoneLast9);
    }
    const [jobRows] = await pool.execute(
      `SELECT va.reference_code, va.applicant_name, va.applicant_phone, va.applicant_email,
              va.national_or_kebele_id, va.fayda_fin, va.status, va.submitted_at,
              v.title AS vacancy_title, v.vacancy_code, d.office_name
       FROM vacancy_applications va
       INNER JOIN vacancies v ON va.vacancy_id = v.id
       INNER JOIN departments d ON v.department_id = d.id
       WHERE ${conds.join(" OR ")}
       ORDER BY va.submitted_at DESC LIMIT 25`,
      params,
    );
    for (const r of jobRows) {
      if (checkRowMatch(r.applicant_phone, r.applicant_email, [r.applicant_name, r.national_or_kebele_id, r.fayda_fin, r.vacancy_code])) {
        results.push({
          referenceCode: r.reference_code,
          recordType: "VACANCY_APPLICATION",
          title: `${r.vacancy_title} (${r.vacancy_code})`,
          department: r.office_name,
          status: r.status,
          submittedAt: r.submitted_at,
        });
      }
    }
  }

  if (scope === "ALL" || scope === "BID_SUBMISSION") {
    const conds = [];
    const params = [];
    if (hasEmail) {
      conds.push(`LOWER(COALESCE(bs.contact_email, '')) = ?`);
      params.push(cleanEmail);
    }
    if (hasPhone) {
      conds.push(`bs.phone_last9 = ?`);
      params.push(phoneLast9);
    }
    const [bidRows] = await pool.execute(
      `SELECT bs.reference_code, bs.company_name, bs.tin_number, bs.contact_person,
              bs.contact_phone, bs.contact_email, bs.fayda_fin, bs.status, bs.submitted_at,
              c.title AS tender_title, ad.bid_reference, d.office_name
       FROM bid_submissions bs
       INNER JOIN contents c ON bs.announcement_content_id = c.id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN departments d ON c.department_id = d.id
       WHERE ${conds.join(" OR ")}
       ORDER BY bs.submitted_at DESC LIMIT 25`,
      params,
    );
    for (const r of bidRows) {
      if (checkRowMatch(r.contact_phone, r.contact_email, [r.company_name, r.tin_number, r.contact_person, r.fayda_fin])) {
        results.push({
          referenceCode: r.reference_code,
          recordType: "BID_SUBMISSION",
          title: r.bid_reference ? `${r.tender_title} (${r.bid_reference})` : r.tender_title,
          department: r.office_name || "Hadiya Zone Procurement Committee",
          status: r.status,
          submittedAt: r.submitted_at,
        });
      }
    }
  }

  if (scope === "ALL" || scope === "APPOINTMENT") {
    const conds = [];
    const params = [];
    if (hasEmail) {
      conds.push(`LOWER(COALESCE(a.citizen_email, '')) = ?`);
      params.push(cleanEmail);
    }
    if (hasPhone) {
      conds.push(`a.phone_last9 = ?`);
      params.push(phoneLast9);
    }
    const [aptRows] = await pool.execute(
      `SELECT a.confirmation_code, a.citizen_name, a.citizen_phone, a.citizen_email,
              a.national_or_kebele_id, a.fayda_fin, a.purpose, a.status, a.created_at, d.office_name, c.title AS service_title
       FROM appointments a
       INNER JOIN departments d ON a.department_id = d.id
       LEFT JOIN contents c ON a.service_content_id = c.id
       WHERE ${conds.join(" OR ")}
       ORDER BY a.created_at DESC LIMIT 25`,
      params,
    );
    for (const r of aptRows) {
      if (checkRowMatch(r.citizen_phone, r.citizen_email, [r.citizen_name, r.national_or_kebele_id, r.fayda_fin])) {
        results.push({
          referenceCode: r.confirmation_code,
          recordType: "APPOINTMENT",
          title: r.service_title || r.purpose || "Office Visit Appointment",
          department: r.office_name,
          status: r.status,
          submittedAt: r.created_at,
        });
      }
    }
  }

  if (scope === "ALL" || scope === "FEEDBACK") {
    const conds = [];
    const params = [];
    if (hasEmail) {
      conds.push(`LOWER(COALESCE(f.citizen_email, '')) = ?`);
      params.push(cleanEmail);
    }
    if (hasPhone) {
      conds.push(`f.phone_last9 = ?`);
      params.push(phoneLast9);
    }
    const [fbRows] = await pool.execute(
      `SELECT f.reference_code, f.subject, f.status, f.created_at,
              f.citizen_name, f.citizen_phone, f.citizen_email, f.fayda_fin, f.citizen_contact,
              d.office_name
       FROM feedback f
       LEFT JOIN departments d ON f.target_department_id = d.id
       WHERE f.is_anonymous = 0 AND (${conds.join(" OR ")})
       ORDER BY f.created_at DESC LIMIT 25`,
      params,
    );
    for (const r of fbRows) {
      if (checkRowMatch(r.citizen_phone || r.citizen_contact, r.citizen_email, [r.citizen_name, r.fayda_fin])) {
        results.push({
          referenceCode: r.reference_code,
          recordType: "FEEDBACK",
          title: r.subject,
          department: r.office_name || "General Zone Administration",
          status: r.status,
          submittedAt: r.created_at,
        });
      }
    }
  }

  results.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  return results.slice(0, 20);
}

async function getAdminServiceRequests(query, user) {
  const { status, search, departmentId, overdueOnly } = query;
  const { page, limit, offset } = parsePagination(query, 50, 200);
  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  const canProcessRequests = (user.permissions || []).includes("manage_service_requests");

  if (isOfficer && !user.departmentId) {
    return { data: [], meta: { total: 0, page, limit, totalPages: 1, triageOnly: !canProcessRequests } };
  }

  let whereSql = ` WHERE 1 = 1`;
  const params = [];
  if (isOfficer) {
    whereSql += ` AND sr.department_id = ?`;
    params.push(user.departmentId);
  } else if (departmentId && departmentId !== "ALL") {
    const parsedDept = parsePositiveInt(departmentId);
    if (parsedDept) {
      whereSql += ` AND sr.department_id = ?`;
      params.push(parsedDept);
    }
  }

  if (status && status !== "ALL") {
    if (!ALLOWED_SERVICE_REQUEST_STATUSES.has(status)) {
      throw new AppError("Invalid service request status filter.", 400);
    }
    whereSql += ` AND sr.status = ?`;
    params.push(status);
  }

  if (overdueOnly === "true") {
    whereSql += ` AND sr.status IN ('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED') AND sr.sla_due_at IS NOT NULL AND sr.sla_due_at < NOW()`;
  }

  if (typeof search === "string" && search.trim()) {
    const q = `%${escapeSqlLike(search.trim())}%`;
    whereSql += ` AND (sr.reference_code LIKE ? ESCAPE '\\\\' OR sr.applicant_name LIKE ? ESCAPE '\\\\' OR sr.applicant_phone LIKE ? ESCAPE '\\\\' OR COALESCE(sr.fayda_fin, '') LIKE ? ESCAPE '\\\\')`;
    params.push(q, q, q, q);
  }

  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM service_requests sr ${whereSql}`, params);

  const [rows] = await pool.execute(
    `SELECT sr.*, c.title AS service_title, d.office_name AS department_name,
            w.name AS woreda_name, u.full_name AS assigned_officer_name,
            a.confirmation_code AS appointment_code, a.appointment_date, a.time_slot, a.status AS appointment_status,
            CASE
              WHEN sr.status IN ('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED')
                   AND sr.sla_due_at IS NOT NULL AND sr.sla_due_at < NOW()
              THEN 1 ELSE 0
            END AS is_overdue
     FROM service_requests sr
     INNER JOIN contents c ON sr.service_content_id = c.id
     INNER JOIN departments d ON sr.department_id = d.id
     LEFT JOIN woredas w ON sr.woreda_id = w.id
     LEFT JOIN users u ON sr.assigned_officer_id = u.id
     LEFT JOIN appointments a ON a.service_request_id = sr.id AND a.status <> 'RESCHEDULED'
     ${whereSql}
     ORDER BY is_overdue DESC, sr.submitted_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  let enriched = rows;
  if (rows.length > 0) {
    const ids = rows.map((r) => r.id);
    const placeholders = ids.map(() => "?").join(",");
    const [attRows] = await pool.execute(
      `SELECT id, request_id, original_file_name, mime_type, file_size, uploaded_at
       FROM service_request_attachments WHERE request_id IN (${placeholders})`,
      ids,
    );
    enriched = rows.map((row) => ({
      ...row,
      is_overdue: Boolean(row.is_overdue),
      dualSubmittedAt: formatDualCalendar(row.submitted_at),
      dualSlaDueAt: row.sla_due_at ? formatDualCalendar(row.sla_due_at) : null,
      attachments: canProcessRequests
        ? attRows.filter((a) => Number(a.request_id) === Number(row.id))
        : [],
    }));
  }

  return {
    data: enriched,
    meta: {
      total: Number(total),
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      triageOnly: !canProcessRequests,
    },
  };
}

async function updateServiceRequestStatus(idInput, body, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid service request ID.", 400);

  const { status, officerRemarks } = body || {};
  if (!ALLOWED_SERVICE_REQUEST_STATUSES.has(status)) {
    throw new AppError("Invalid service request status.", 400);
  }

  const [rows] = await pool.execute(
    `SELECT id, department_id, reference_code, status, applicant_phone, applicant_email
     FROM service_requests WHERE id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Service request not found.", 404);
  const current = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(current.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: this service request belongs to another department.", 403);
  }

  assertValidTransition(SERVICE_REQUEST_TRANSITIONS, current.status, status, "service request");
  const isResolved = ["APPROVED", "READY_FOR_PICKUP", "COMPLETED", "REJECTED"].includes(status);

  await pool.execute(
    `UPDATE service_requests
     SET status = ?,
         officer_remarks = COALESCE(?, officer_remarks),
         assigned_officer_id = ?,
         resolved_at = CASE WHEN ? = 1 THEN COALESCE(resolved_at, NOW()) ELSE resolved_at END
     WHERE id = ?`,
    [
      status,
      officerRemarks !== undefined ? String(officerRemarks || "").trim() || null : null,
      user.id,
      isResolved ? 1 : 0,
      id,
    ],
  );

  await queueStatusNotification(pool, {
    referenceCode: current.reference_code,
    entityType: "SERVICE_REQUEST",
    status,
    phone: current.applicant_phone,
    email: current.applicant_email,
  });

  await logAudit({
    userId: user.id,
    action: `Updated E-Service Request to ${status}`,
    targetType: "SERVICE_REQUEST",
    targetId: id,
    targetTitle: current.reference_code,
    req,
  });

  return { message: `Service request marked as ${status}.` };
}

async function reassignServiceRequestDepartment(idInput, departmentIdInput, user, req) {
  const id = parsePositiveInt(idInput);
  const deptId = parsePositiveInt(departmentIdInput);
  if (!id || !deptId) {
    throw new AppError("Valid service request ID and target department ID are required.", 400);
  }

  const [srRows] = await pool.execute(
    `SELECT id, reference_code, department_id FROM service_requests WHERE id = ? LIMIT 1`,
    [id],
  );
  if (srRows.length === 0) throw new AppError("Service request not found.", 404);

  const [deptRows] = await pool.execute(
    `SELECT id, office_name FROM departments WHERE id = ? AND status = 'ACTIVE' LIMIT 1`,
    [deptId],
  );
  if (deptRows.length === 0) throw new AppError("Target department not found or inactive.", 404);

  await pool.execute(
    `UPDATE service_requests SET department_id = ?, assigned_officer_id = NULL WHERE id = ?`,
    [deptId, id],
  );

  await logAudit({
    userId: user.id,
    action: `Reassigned E-Service Request to ${deptRows[0].office_name}`,
    targetType: "SERVICE_REQUEST",
    targetId: id,
    targetTitle: srRows[0].reference_code,
    details: { previousDepartmentId: srRows[0].department_id, newDepartmentId: deptId },
    req,
  });

  return {
    message: `Service request ${srRows[0].reference_code} reassigned to ${deptRows[0].office_name}.`,
    data: { id, departmentId: deptId, departmentName: deptRows[0].office_name },
  };
}

async function getDownloadableServiceAttachment(requestIdInput, attachmentIdInput, user) {
  const requestId = parsePositiveInt(requestIdInput);
  const attachmentId = parsePositiveInt(attachmentIdInput);
  if (!requestId || !attachmentId) throw new AppError("Invalid attachment parameters.", 400);

  const [rows] = await pool.execute(
    `SELECT a.*, sr.department_id
     FROM service_request_attachments a
     INNER JOIN service_requests sr ON a.request_id = sr.id
     WHERE a.id = ? AND a.request_id = ? LIMIT 1`,
    [attachmentId, requestId],
  );
  if (rows.length === 0) throw new AppError("Attachment not found.", 404);

  const att = rows[0];
  if (user.role === "DEPARTMENT_OFFICER" && Number(att.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: attachment belongs to another department.", 403);
  }

  const resolvedPath = resolvePrivateServiceFileSafe(att.stored_file_name);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new AppError("Stored attachment file is missing.", 404);
  }

  return {
    resolvedPath,
    downloadName: path.basename(att.original_file_name || att.stored_file_name),
  };
}

module.exports = {
  submitServiceRequest,
  trackPublicTicket,
  recoverPublicTickets,
  getAdminServiceRequests,
  updateServiceRequestStatus,
  reassignServiceRequestDepartment,
  getDownloadableServiceAttachment,
};
