const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { resolvePrivateServiceFileSafe } = require("../middleware/upload.middleware");
const {
  ALLOWED_APPOINTMENT_SLOTS,
  ALLOWED_APPOINTMENT_STATUSES,
  ALLOWED_SERVICE_REQUEST_STATUSES,
  escapeSqlLike,
  isValidEmail,
  normalizePhoneDigits,
  parsePagination,
  parsePositiveInt,
  sendServerError,
} = require("../utils/validators");

const DAILY_SLOT_CAPACITY = 10;

function isValidIsoDate(str) {
  return typeof str === "string" && /^\d{4}-\d{2}-\d{2}$/.test(str.trim());
}

function getTodayEatIsoDate() {
  // Ethiopia Standard Time is UTC+3 year-round (no DST)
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

async function getAppointmentSlots(req, res) {
  try {
    const departmentId = parsePositiveInt(req.query.departmentId);
    const date = isValidIsoDate(req.query.date)
      ? req.query.date.trim()
      : getTodayEatIsoDate();

    if (!departmentId) {
      return res.status(400).json({
        success: false,
        message: "Valid departmentId is required.",
      });
    }

    const scheduleCheck = validateOfficeScheduleDate(date);
    if (!scheduleCheck.ok) {
      return res.json({
        success: true,
        data: {
          departmentId,
          date,
          blockedReason: scheduleCheck.message,
          slots: ALLOWED_APPOINTMENT_SLOTS.map((slot) => ({
            slot,
            capacity: DAILY_SLOT_CAPACITY,
            booked: 0,
            remaining: 0,
            available: false,
          })),
        },
      });
    }

    const [rows] = await pool.execute(
      `SELECT time_slot, COUNT(*) AS booked_count
       FROM appointments
       WHERE department_id = ? AND appointment_date = ? AND status IN ('BOOKED', 'CHECKED_IN')
       GROUP BY time_slot`,
      [departmentId, date],
    );

    const countMap = new Map(rows.map((r) => [r.time_slot, Number(r.booked_count)]));
    const slots = ALLOWED_APPOINTMENT_SLOTS.map((slot) => {
      const booked = countMap.get(slot) || 0;
      const remaining = Math.max(0, DAILY_SLOT_CAPACITY - booked);
      return {
        slot,
        capacity: DAILY_SLOT_CAPACITY,
        booked,
        remaining,
        available: remaining > 0,
      };
    });

    return res.json({ success: true, data: { departmentId, date, slots } });
  } catch (error) {
    return sendServerError(res, "Failed to check appointment slots.", error);
  }
}

async function submitServiceRequest(req, res) {
  const uploadedFiles = Array.isArray(req.files) ? req.files : [];
  const cleanupFiles = () => {
    for (const f of uploadedFiles) {
      try {
        if (f?.path && fs.existsSync(f.path)) fs.unlinkSync(f.path);
      } catch {
        // Ignore cleanup failure
      }
    }
  };

  try {
    const {
      serviceContentId,
      woredaId,
      applicantName,
      applicantPhone,
      applicantEmail,
      nationalOrKebeleId,
      applicantNotes,
      bookAppointment,
      appointmentDate,
      timeSlot,
    } = req.body;

    const srvId = parsePositiveInt(serviceContentId);
    const cleanName = typeof applicantName === "string" ? applicantName.trim() : "";
    const cleanPhone = typeof applicantPhone === "string" ? applicantPhone.trim() : "";
    const cleanEmail =
      typeof applicantEmail === "string" && applicantEmail.trim()
        ? applicantEmail.trim()
        : null;

    if (!srvId || !cleanName || !cleanPhone) {
      cleanupFiles();
      return res.status(400).json({
        success: false,
        message: "Service selection, full name, and phone number are required.",
      });
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      cleanupFiles();
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const [srvRows] = await pool.execute(
      `SELECT c.id, c.title, COALESCE(sd.responsible_department_id, c.department_id) AS dept_id
       FROM contents c
       LEFT JOIN service_details sd ON c.id = sd.content_id
       WHERE c.id = ? AND c.content_type = 'SERVICE' AND c.status = 'PUBLISHED'
       LIMIT 1`,
      [srvId],
    );
    if (srvRows.length === 0 || !srvRows[0].dept_id) {
      cleanupFiles();
      return res.status(404).json({
        success: false,
        message: "Selected public service was not found or is not active.",
      });
    }

    const serviceRow = srvRows[0];
    let resolvedWoredaId = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (!parsedW) {
        cleanupFiles();
        return res.status(400).json({ success: false, message: "Invalid woreda selection." });
      }
      const [wRows] = await pool.execute(
        `SELECT id FROM woredas WHERE id = ? AND is_active = 1 LIMIT 1`,
        [parsedW],
      );
      if (wRows.length === 0) {
        cleanupFiles();
        return res.status(400).json({ success: false, message: "Selected woreda not found." });
      }
      resolvedWoredaId = parsedW;
    }

    const wantsAppointment =
      bookAppointment === true ||
      bookAppointment === "true" ||
      (Boolean(appointmentDate) && Boolean(timeSlot));

    if (wantsAppointment) {
      const schedCheck = validateOfficeScheduleDate(appointmentDate);
      if (!schedCheck.ok) {
        cleanupFiles();
        return res.status(400).json({
          success: false,
          message: schedCheck.message,
        });
      }
      if (!ALLOWED_APPOINTMENT_SLOTS.includes(timeSlot)) {
        cleanupFiles();
        return res.status(400).json({
          success: false,
          message: "Please select a valid office time window.",
        });
      }
    }

    const referenceCode = `HZ-SRV-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const qrHash = crypto.createHash("sha256").update(`${referenceCode}:${cleanPhone}:${Date.now()}`).digest("hex").slice(0, 24).toUpperCase();

    const resultPayload = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO service_requests
          (reference_code, service_content_id, department_id, woreda_id, applicant_name,
           applicant_phone, applicant_email, national_or_kebele_id, applicant_notes, status, qr_verification_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?)`,
        [
          referenceCode,
          serviceRow.id,
          serviceRow.dept_id,
          resolvedWoredaId,
          cleanName.slice(0, 150),
          cleanPhone.slice(0, 40),
          cleanEmail,
          nationalOrKebeleId ? String(nationalOrKebeleId).trim().slice(0, 80) : null,
          applicantNotes ? String(applicantNotes).trim().slice(0, 3000) : null,
          qrHash,
        ],
      );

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

      let appointmentCode = null;
      if (wantsAppointment) {
        const [[{ slotCount }]] = await conn.execute(
          `SELECT COUNT(*) AS slotCount
           FROM appointments
           WHERE department_id = ? AND appointment_date = ? AND time_slot = ? AND status IN ('BOOKED', 'CHECKED_IN')
           FOR UPDATE`,
          [serviceRow.dept_id, appointmentDate.trim(), timeSlot],
        );
        if (Number(slotCount) >= DAILY_SLOT_CAPACITY) {
          const err = new Error("Selected office time slot is full. Please choose another date or slot.");
          err.statusCode = 409;
          throw err;
        }
        appointmentCode = `HZ-APT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        await conn.execute(
          `INSERT INTO appointments
            (confirmation_code, service_request_id, department_id, service_content_id, woreda_id,
             citizen_name, citizen_phone, citizen_email, national_or_kebele_id,
             appointment_date, time_slot, purpose, citizen_notes, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BOOKED')`,
          [
            appointmentCode,
            requestId,
            serviceRow.dept_id,
            serviceRow.id,
            resolvedWoredaId,
            cleanName.slice(0, 150),
            cleanPhone.slice(0, 40),
            cleanEmail,
            nationalOrKebeleId ? String(nationalOrKebeleId).trim().slice(0, 80) : null,
            appointmentDate.trim(),
            timeSlot,
            `E-Service Verification: ${serviceRow.title}`.slice(0, 255),
            applicantNotes ? String(applicantNotes).trim().slice(0, 3000) : null,
          ],
        );
      }

      return { requestId, appointmentCode };
    });

    return res.status(201).json({
      success: true,
      message: "Your e-service application has been registered.",
      data: {
        id: resultPayload.requestId,
        referenceCode,
        appointmentCode: resultPayload.appointmentCode,
        qrVerificationHash: qrHash,
        serviceTitle: serviceRow.title,
        status: "SUBMITTED",
      },
    });
  } catch (error) {
    cleanupFiles();
    if (error?.statusCode === 409) {
      return res.status(409).json({ success: false, message: error.message });
    }
    return sendServerError(res, "Failed to submit e-service application.", error);
  }
}

async function bookStandaloneAppointment(req, res) {
  try {
    const {
      departmentId,
      serviceContentId,
      woredaId,
      citizenName,
      citizenPhone,
      citizenEmail,
      nationalOrKebeleId,
      appointmentDate,
      timeSlot,
      purpose,
      citizenNotes,
    } = req.body;

    const deptId = parsePositiveInt(departmentId);
    const cleanName = typeof citizenName === "string" ? citizenName.trim() : "";
    const cleanPhone = typeof citizenPhone === "string" ? citizenPhone.trim() : "";
    const cleanEmail =
      typeof citizenEmail === "string" && citizenEmail.trim()
        ? citizenEmail.trim()
        : null;

    if (
      !deptId ||
      !cleanName ||
      !cleanPhone ||
      !ALLOWED_APPOINTMENT_SLOTS.includes(timeSlot)
    ) {
      return res.status(400).json({
        success: false,
        message: "Department, name, phone, and valid time slot are required.",
      });
    }

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const schedCheck = validateOfficeScheduleDate(appointmentDate);
    if (!schedCheck.ok) {
      return res.status(400).json({
        success: false,
        message: schedCheck.message,
      });
    }

    const [deptRows] = await pool.execute(
      `SELECT id, office_name FROM departments WHERE id = ? AND status = 'ACTIVE' LIMIT 1`,
      [deptId],
    );
    if (deptRows.length === 0) {
      return res.status(400).json({ success: false, message: "Selected office is not active." });
    }

    let resolvedWoredaId = null;
    let resolvedWoredaName = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (!parsedW) {
        return res.status(400).json({ success: false, message: "Invalid woreda selection." });
      }
      const [wRows] = await pool.execute(
        `SELECT id, name FROM woredas WHERE id = ? AND is_active = 1 LIMIT 1`,
        [parsedW],
      );
      if (wRows.length === 0) {
        return res.status(400).json({ success: false, message: "Selected woreda not found." });
      }
      resolvedWoredaId = parsedW;
      resolvedWoredaName = wRows[0].name;
    }

    const cleanPurpose =
      typeof purpose === "string" && purpose.trim()
        ? purpose.trim().slice(0, 255)
        : "Citizen Office Visit";
    const cleanNotes =
      typeof citizenNotes === "string" && citizenNotes.trim()
        ? citizenNotes.trim().slice(0, 3000)
        : null;
    const cleanId =
      typeof nationalOrKebeleId === "string" && nationalOrKebeleId.trim()
        ? nationalOrKebeleId.trim().slice(0, 80)
        : null;

    const confirmationCode = `HZ-APT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    await withTransaction(async (conn) => {
      const [[{ slotCount }]] = await conn.execute(
        `SELECT COUNT(*) AS slotCount
         FROM appointments
         WHERE department_id = ? AND appointment_date = ? AND time_slot = ? AND status IN ('BOOKED', 'CHECKED_IN')
         FOR UPDATE`,
        [deptId, appointmentDate.trim(), timeSlot],
      );
      if (Number(slotCount) >= DAILY_SLOT_CAPACITY) {
        const err = new Error("Selected appointment slot has reached daily capacity.");
        err.statusCode = 409;
        throw err;
      }

      await conn.execute(
        `INSERT INTO appointments
          (confirmation_code, department_id, service_content_id, woreda_id, citizen_name, citizen_phone,
           citizen_email, national_or_kebele_id, appointment_date, time_slot, purpose, citizen_notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BOOKED')`,
        [
          confirmationCode,
          deptId,
          parsePositiveInt(serviceContentId) || null,
          resolvedWoredaId,
          cleanName.slice(0, 150),
          cleanPhone.slice(0, 40),
          cleanEmail,
          cleanId,
          appointmentDate.trim(),
          timeSlot,
          cleanPurpose,
          cleanNotes,
        ],
      );
    });

    return res.status(201).json({
      success: true,
      message: "Office visit appointment confirmed.",
      data: {
        confirmationCode,
        officeName: deptRows[0].office_name,
        woredaName: resolvedWoredaName,
        purpose: cleanPurpose,
        appointmentDate: appointmentDate.trim(),
        timeSlot,
        status: "BOOKED",
      },
    });
  } catch (error) {
    if (error?.statusCode === 409) {
      return res.status(409).json({ success: false, message: error.message });
    }
    return sendServerError(res, "Failed to book office appointment.", error);
  }
}

async function trackPublicTicket(req, res) {
  try {
    const rawCode = String(req.params.code || "").trim().toUpperCase();
    if (!/^HZ-(FDB|SRV|APT|JOB|BID)-[A-Z0-9]{4,12}$/.test(rawCode)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid tracking code (e.g., HZ-FDB-..., HZ-SRV-..., HZ-JOB-..., HZ-BID-..., or HZ-APT-...).",
      });
    }

    if (rawCode.startsWith("HZ-BID-")) {
      const [bidRows] = await pool.execute(
        `SELECT bs.reference_code, bs.company_name, bs.vendor_category, bs.proposed_amount,
                bs.status, bs.evaluator_remarks, bs.qr_verification_hash,
                bs.submitted_at, bs.updated_at,
                c.title AS tender_title, ad.bid_reference, ad.bid_closing_at, ad.award_status,
                d.office_name, w.name AS woreda_name
         FROM bid_submissions bs
         INNER JOIN contents c ON bs.announcement_content_id = c.id
         LEFT JOIN announcement_details ad ON c.id = ad.content_id
         LEFT JOIN departments d ON c.department_id = d.id
         LEFT JOIN woredas w ON bs.woreda_id = w.id
         WHERE bs.reference_code = ?
         LIMIT 1`,
        [rawCode],
      );
      if (bidRows.length === 0) {
        return res.status(404).json({ success: false, message: "No procurement bid found with that reference code." });
      }
      const bid = bidRows[0];
      return res.json({
        success: true,
        data: {
          recordType: "BID_SUBMISSION",
          referenceCode: bid.reference_code,
          title: bid.bid_reference ? `${bid.tender_title} (${bid.bid_reference})` : bid.tender_title,
          companyName: bid.company_name,
          vendorCategory: bid.vendor_category,
          proposedAmount: bid.proposed_amount,
          tenderAwardStatus: bid.award_status,
          department: bid.office_name || "Hadiya Zone Procurement Committee",
          woreda: bid.woreda_name,
          status: bid.status,
          officerRemarks: bid.evaluator_remarks,
          qrVerificationHash: bid.qr_verification_hash,
          submittedAt: bid.submitted_at,
          updatedAt: bid.updated_at,
        },
      });
    }

    if (rawCode.startsWith("HZ-JOB-")) {
      const [jobRows] = await pool.execute(
        `SELECT va.reference_code, va.applicant_name, va.education_level, va.field_of_study,
                va.status, va.interview_date, va.interview_location, va.reviewer_remarks,
                va.qr_verification_hash, va.submitted_at, va.updated_at,
                v.vacancy_code, v.title AS vacancy_title, d.office_name, w.name AS woreda_name
         FROM vacancy_applications va
         INNER JOIN vacancies v ON va.vacancy_id = v.id
         INNER JOIN departments d ON v.department_id = d.id
         LEFT JOIN woredas w ON va.woreda_id = w.id
         WHERE va.reference_code = ?
         LIMIT 1`,
        [rawCode],
      );
      if (jobRows.length === 0) {
        return res.status(404).json({ success: false, message: "No job application found with that reference code." });
      }
      const job = jobRows[0];
      return res.json({
        success: true,
        data: {
          recordType: "VACANCY_APPLICATION",
          referenceCode: job.reference_code,
          title: `${job.vacancy_title} (${job.vacancy_code})`,
          applicantName: job.applicant_name,
          department: job.office_name,
          woreda: job.woreda_name,
          status: job.status,
          officerRemarks: job.reviewer_remarks,
          interview: job.interview_date
            ? {
                date: job.interview_date,
                location: job.interview_location,
              }
            : null,
          qrVerificationHash: job.qr_verification_hash,
          submittedAt: job.submitted_at,
          updatedAt: job.updated_at,
        },
      });
    }

    if (rawCode.startsWith("HZ-FDB-")) {
      const [rows] = await pool.execute(
        `SELECT f.id, f.reference_code, f.category, f.subject, f.status,
                f.sla_due_at, f.responded_at, f.created_at, d.office_name
         FROM feedback f
         LEFT JOIN departments d ON f.target_department_id = d.id
         WHERE f.reference_code = ?
         LIMIT 1`,
        [rawCode],
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: "No feedback ticket found with that reference code." });
      }
      const ticket = rows[0];
      const [responses] = await pool.execute(
        `SELECT fr.id, fr.response_text, fr.created_at, u.full_name AS responder_name, r.role_name AS responder_role
         FROM feedback_responses fr
         INNER JOIN users u ON fr.responder_id = u.id
         INNER JOIN roles r ON u.role_id = r.id
         WHERE fr.feedback_id = ? AND fr.is_public = 1
         ORDER BY fr.created_at ASC`,
        [ticket.id],
      );
      return res.json({
        success: true,
        data: {
          recordType: "FEEDBACK",
          referenceCode: ticket.reference_code,
          title: ticket.subject,
          category: ticket.category,
          department: ticket.office_name || "General Zone Administration",
          status: ticket.status,
          slaDueAt: ticket.sla_due_at,
          submittedAt: ticket.created_at,
          respondedAt: ticket.responded_at,
          responses,
        },
      });
    }

    if (rawCode.startsWith("HZ-SRV-")) {
      const [rows] = await pool.execute(
        `SELECT sr.id, sr.reference_code, sr.status, sr.officer_remarks, sr.qr_verification_hash,
                sr.submitted_at, sr.updated_at, c.title AS service_title,
                d.office_name, w.name AS woreda_name,
                a.confirmation_code AS appointment_code, a.appointment_date, a.time_slot, a.status AS appointment_status
         FROM service_requests sr
         INNER JOIN contents c ON sr.service_content_id = c.id
         INNER JOIN departments d ON sr.department_id = d.id
         LEFT JOIN woredas w ON sr.woreda_id = w.id
         LEFT JOIN appointments a ON a.service_request_id = sr.id
         WHERE sr.reference_code = ?
         LIMIT 1`,
        [rawCode],
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: "No service request found with that tracking ID." });
      }
      const sr = rows[0];
      return res.json({
        success: true,
        data: {
          recordType: "SERVICE_REQUEST",
          referenceCode: sr.reference_code,
          title: sr.service_title,
          department: sr.office_name,
          woreda: sr.woreda_name,
          status: sr.status,
          officerRemarks: sr.officer_remarks,
          qrVerificationHash: sr.qr_verification_hash,
          submittedAt: sr.submitted_at,
          updatedAt: sr.updated_at,
          appointment: sr.appointment_code
            ? {
                confirmationCode: sr.appointment_code,
                date: sr.appointment_date,
                timeSlot: sr.time_slot,
                status: sr.appointment_status,
              }
            : null,
        },
      });
    }

    const [aptRows] = await pool.execute(
      `SELECT a.id, a.confirmation_code, a.appointment_date, a.time_slot, a.purpose,
              a.citizen_notes, a.status, a.notes, a.responded_at, a.created_at, a.updated_at,
              d.office_name, c.title AS service_title, w.name AS woreda_name,
              hu.full_name AS handled_by_name
       FROM appointments a
       INNER JOIN departments d ON a.department_id = d.id
       LEFT JOIN contents c ON a.service_content_id = c.id
       LEFT JOIN woredas w ON a.woreda_id = w.id
       LEFT JOIN users hu ON a.handled_by = hu.id
       WHERE a.confirmation_code = ?
       LIMIT 1`,
      [rawCode],
    );
    if (aptRows.length === 0) {
      return res.status(404).json({ success: false, message: "No office appointment found with that confirmation code." });
    }
    const apt = aptRows[0];
    const [aptResponses] = await pool.execute(
      `SELECT ar.id, ar.response_text, ar.created_at, u.full_name AS responder_name, r.role_name AS responder_role
       FROM appointment_responses ar
       INNER JOIN users u ON ar.responder_id = u.id
       INNER JOIN roles r ON u.role_id = r.id
       WHERE ar.appointment_id = ? AND ar.is_public = 1
       ORDER BY ar.created_at ASC`,
      [apt.id],
    );
    return res.json({
      success: true,
      data: {
        recordType: "APPOINTMENT",
        referenceCode: apt.confirmation_code,
        title: apt.purpose || apt.service_title || "Office Visit Appointment",
        purpose: apt.purpose,
        citizenNotes: apt.citizen_notes,
        department: apt.office_name,
        woreda: apt.woreda_name,
        status: apt.status,
        appointment: {
          confirmationCode: apt.confirmation_code,
          date: apt.appointment_date,
          timeSlot: apt.time_slot,
          status: apt.status,
          purpose: apt.purpose,
          handledBy: apt.handled_by_name,
        },
        officerRemarks: apt.notes,
        responses: aptResponses,
        respondedAt: apt.responded_at,
        submittedAt: apt.created_at,
        updatedAt: apt.updated_at,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to look up tracking status.", error);
  }
}

function matchesVerificationFactor(candidateFields, verificationLower) {
  if (!verificationLower) return false;
  const cleanDigits = normalizePhoneDigits(verificationLower);
  return candidateFields.some((field) => {
    if (!field) return false;
    const fStr = String(field).trim().toLowerCase();
    if (!fStr) return false;
    if (fStr.includes(verificationLower)) return true;
    if (cleanDigits.length >= 7) {
      const fDigits = normalizePhoneDigits(fStr);
      if (fDigits && fDigits === cleanDigits) return true;
    }
    return false;
  });
}

function phoneMatches(storedPhone, targetLast9) {
  if (!storedPhone || !targetLast9 || targetLast9.length < 7) return false;
  return normalizePhoneDigits(storedPhone) === targetLast9;
}

async function recoverPublicTickets(req, res) {
  try {
    const {
      ticketType = "ALL",
      phone = "",
      email = "",
      verificationValue = "",
    } = req.body || {};

    const cleanPhoneDigits = normalizePhoneDigits(phone);
    const hasPhone = cleanPhoneDigits.length >= 7;
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const hasEmail = Boolean(cleanEmail && isValidEmail(cleanEmail));
    const cleanVerify =
      typeof verificationValue === "string" ? verificationValue.trim().toLowerCase() : "";

    if (!hasPhone && !hasEmail) {
      return res.status(400).json({
        success: false,
        message: "Please provide the phone number (7+ digits) or email address used when submitting your ticket.",
      });
    }

    // Require 2 independent matching factors so no single phone/email lookup leaks private records
    if (!(hasPhone && hasEmail) && cleanVerify.length < 3) {
      return res.status(400).json({
        success: false,
        message:
          "For your privacy, please also enter your full name, company/TIN, Kebele/Fayda ID, or a second contact detail (at least 3 characters).",
      });
    }

    const phoneLike = hasPhone ? `%${cleanPhoneDigits}` : null;
    const scope = String(ticketType || "ALL").toUpperCase();
    const results = [];

    const checkRowMatch = (rowPhone, rowEmail, extraVerifyFields = []) => {
      const pMatch = hasPhone && phoneMatches(rowPhone, cleanPhoneDigits);
      const eMatch = hasEmail && String(rowEmail || "").trim().toLowerCase() === cleanEmail;
      if (hasPhone && hasEmail) {
        return pMatch && eMatch;
      }
      if (!pMatch && !eMatch) return false;
      return matchesVerificationFactor(
        [...extraVerifyFields, rowPhone, rowEmail],
        cleanVerify,
      );
    };

    if (scope === "ALL" || scope === "SERVICE_REQUEST") {
      const conds = [];
      const params = [];
      if (hasEmail) {
        conds.push(`LOWER(COALESCE(sr.applicant_email, '')) = ?`);
        params.push(cleanEmail);
      }
      if (hasPhone) {
        conds.push(`REPLACE(REPLACE(REPLACE(COALESCE(sr.applicant_phone, ''), ' ', ''), '-', ''), '+', '') LIKE ?`);
        params.push(phoneLike);
      }
      const [srRows] = await pool.execute(
        `SELECT sr.reference_code, sr.applicant_name, sr.applicant_phone, sr.applicant_email,
                sr.national_or_kebele_id, sr.status, sr.submitted_at,
                c.title AS service_title, d.office_name
         FROM service_requests sr
         INNER JOIN contents c ON sr.service_content_id = c.id
         INNER JOIN departments d ON sr.department_id = d.id
         WHERE ${conds.join(" OR ")}
         ORDER BY sr.submitted_at DESC
         LIMIT 25`,
        params,
      );
      for (const r of srRows) {
        if (checkRowMatch(r.applicant_phone, r.applicant_email, [r.applicant_name, r.national_or_kebele_id])) {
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
        conds.push(`REPLACE(REPLACE(REPLACE(COALESCE(va.applicant_phone, ''), ' ', ''), '-', ''), '+', '') LIKE ?`);
        params.push(phoneLike);
      }
      const [jobRows] = await pool.execute(
        `SELECT va.reference_code, va.applicant_name, va.applicant_phone, va.applicant_email,
                va.national_or_kebele_id, va.status, va.submitted_at,
                v.title AS vacancy_title, v.vacancy_code, d.office_name
         FROM vacancy_applications va
         INNER JOIN vacancies v ON va.vacancy_id = v.id
         INNER JOIN departments d ON v.department_id = d.id
         WHERE ${conds.join(" OR ")}
         ORDER BY va.submitted_at DESC
         LIMIT 25`,
        params,
      );
      for (const r of jobRows) {
        if (checkRowMatch(r.applicant_phone, r.applicant_email, [r.applicant_name, r.national_or_kebele_id, r.vacancy_code])) {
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
        conds.push(`REPLACE(REPLACE(REPLACE(COALESCE(bs.contact_phone, ''), ' ', ''), '-', ''), '+', '') LIKE ?`);
        params.push(phoneLike);
      }
      const [bidRows] = await pool.execute(
        `SELECT bs.reference_code, bs.company_name, bs.tin_number, bs.contact_person,
                bs.contact_phone, bs.contact_email, bs.status, bs.submitted_at,
                c.title AS tender_title, ad.bid_reference, d.office_name
         FROM bid_submissions bs
         INNER JOIN contents c ON bs.announcement_content_id = c.id
         LEFT JOIN announcement_details ad ON c.id = ad.content_id
         LEFT JOIN departments d ON c.department_id = d.id
         WHERE ${conds.join(" OR ")}
         ORDER BY bs.submitted_at DESC
         LIMIT 25`,
        params,
      );
      for (const r of bidRows) {
        if (checkRowMatch(r.contact_phone, r.contact_email, [r.company_name, r.tin_number, r.contact_person])) {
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
        conds.push(`REPLACE(REPLACE(REPLACE(COALESCE(a.citizen_phone, ''), ' ', ''), '-', ''), '+', '') LIKE ?`);
        params.push(phoneLike);
      }
      const [aptRows] = await pool.execute(
        `SELECT a.confirmation_code, a.citizen_name, a.citizen_phone, a.citizen_email,
                a.purpose, a.status, a.created_at, d.office_name, c.title AS service_title
         FROM appointments a
         INNER JOIN departments d ON a.department_id = d.id
         LEFT JOIN contents c ON a.service_content_id = c.id
         WHERE ${conds.join(" OR ")}
         ORDER BY a.created_at DESC
         LIMIT 25`,
        params,
      );
      for (const r of aptRows) {
        if (checkRowMatch(r.citizen_phone, r.citizen_email, [r.citizen_name])) {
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
        conds.push(`LOWER(COALESCE(f.citizen_email, '')) = ? OR LOWER(COALESCE(f.citizen_contact, '')) LIKE ?`);
        params.push(cleanEmail, `%${escapeSqlLike(cleanEmail)}%`);
      }
      if (hasPhone) {
        conds.push(`REPLACE(REPLACE(REPLACE(COALESCE(f.citizen_phone, f.citizen_contact, ''), ' ', ''), '-', ''), '+', '') LIKE ?`);
        params.push(phoneLike);
      }
      const [fbRows] = await pool.execute(
        `SELECT f.reference_code, f.subject, f.status, f.created_at,
                f.citizen_name, f.citizen_phone, f.citizen_email, f.citizen_contact,
                d.office_name
         FROM feedback f
         LEFT JOIN departments d ON f.target_department_id = d.id
         WHERE f.is_anonymous = 0 AND (${conds.join(" OR ")})
         ORDER BY f.created_at DESC
         LIMIT 25`,
        params,
      );
      for (const r of fbRows) {
        const contactBlob = String(r.citizen_contact || "");
        const rowEmail =
          r.citizen_email ||
          (isValidEmail(contactBlob) ? contactBlob : "");
        const rowPhone = r.citizen_phone || contactBlob;
        if (checkRowMatch(rowPhone, rowEmail, [r.citizen_name, r.subject, r.citizen_contact])) {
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

    return res.json({
      success: true,
      data: results.slice(0, 20),
    });
  } catch (error) {
    return sendServerError(res, "Failed to recover ticket reference codes.", error);
  }
}

async function getAdminServiceRequests(req, res) {
  try {
    const { status, search, departmentId } = req.query;
    const { page, limit, offset } = parsePagination(req.query, 50, 200);
    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";

    if (isOfficer && !req.user.departmentId) {
      return res.json({
        success: true,
        data: [],
        meta: { total: 0, page, limit, totalPages: 1 },
      });
    }

    let whereSql = ` WHERE 1 = 1`;
    const params = [];
    if (isOfficer) {
      whereSql += ` AND sr.department_id = ?`;
      params.push(req.user.departmentId);
    } else if (departmentId) {
      const parsedDept = parsePositiveInt(departmentId);
      if (parsedDept) {
        whereSql += ` AND sr.department_id = ?`;
        params.push(parsedDept);
      }
    }
    if (status && status !== "ALL") {
      if (!ALLOWED_SERVICE_REQUEST_STATUSES.has(status)) {
        return res.status(400).json({ success: false, message: "Invalid status filter." });
      }
      whereSql += ` AND sr.status = ?`;
      params.push(status);
    }
    if (search && String(search).trim()) {
      const q = `%${String(search).trim()}%`;
      whereSql += ` AND (sr.reference_code LIKE ? OR sr.applicant_name LIKE ? OR sr.applicant_phone LIKE ? OR c.title LIKE ?)`;
      params.push(q, q, q, q);
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM service_requests sr
       INNER JOIN contents c ON sr.service_content_id = c.id
       ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT sr.*, c.title AS service_title, d.office_name, w.name AS woreda_name,
              u.full_name AS assigned_officer_name,
              a.confirmation_code AS appointment_code, a.appointment_date, a.time_slot
       FROM service_requests sr
       INNER JOIN contents c ON sr.service_content_id = c.id
       INNER JOIN departments d ON sr.department_id = d.id
       LEFT JOIN woredas w ON sr.woreda_id = w.id
       LEFT JOIN users u ON sr.assigned_officer_id = u.id
       LEFT JOIN appointments a ON a.service_request_id = sr.id
       ${whereSql}
       ORDER BY sr.submitted_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)],
    );

    const canProcessRequests = (req.user.permissions || []).includes(
      "manage_service_requests",
    );

    let enriched = rows;
    if (rows.length > 0) {
      if (!canProcessRequests) {
        enriched = rows.map((r) => ({
          ...r,
          applicant_phone: "Protected (Department Desk Only)",
          applicant_email: null,
          national_or_kebele_id: null,
          applicant_notes: null,
          qr_verification_hash: null,
          triageOnly: true,
          attachments: [],
        }));
      } else {
        const ids = rows.map((r) => r.id);
        const placeholders = ids.map(() => "?").join(",");
        const [attRows] = await pool.execute(
          `SELECT id, request_id, original_file_name, mime_type, file_size, uploaded_at
           FROM service_request_attachments
           WHERE request_id IN (${placeholders})`,
          ids,
        );
        enriched = rows.map((r) => ({
          ...r,
          triageOnly: false,
          attachments: attRows.filter((a) => Number(a.request_id) === Number(r.id)),
        }));
      }
    }

    return res.json({
      success: true,
      data: enriched,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
        triageOnly: !canProcessRequests,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load service requests.", error);
  }
}

async function updateServiceRequestStatus(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid service request ID." });
    }
    const { status, officerRemarks } = req.body;
    if (!ALLOWED_SERVICE_REQUEST_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service request status.",
      });
    }

    const [rows] = await pool.execute(
      `SELECT id, department_id, reference_code, status FROM service_requests WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Service request not found." });
    }

    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(rows[0].department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: this service request belongs to another department.",
      });
    }

    await pool.execute(
      `UPDATE service_requests
       SET status = ?,
           officer_remarks = COALESCE(?, officer_remarks),
           assigned_officer_id = ?
       WHERE id = ?`,
      [
        status,
        officerRemarks !== undefined ? String(officerRemarks || "").trim() || null : null,
        req.user.id,
        id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: `Updated E-Service Request to ${status}`,
      targetType: "SERVICE_REQUEST",
      targetId: id,
      targetTitle: rows[0].reference_code,
      req,
    });

    return res.json({ success: true, message: `Service request marked as ${status}.` });
  } catch (error) {
    return sendServerError(res, "Failed to update service request status.", error);
  }
}

async function downloadServiceAttachment(req, res) {
  try {
    const requestId = parsePositiveInt(req.params.id);
    const attachmentId = parsePositiveInt(req.params.attachmentId);
    if (!requestId || !attachmentId) {
      return res.status(400).json({ success: false, message: "Invalid attachment parameters." });
    }

    const [rows] = await pool.execute(
      `SELECT a.*, sr.department_id
       FROM service_request_attachments a
       INNER JOIN service_requests sr ON a.request_id = sr.id
       WHERE a.id = ? AND a.request_id = ?
       LIMIT 1`,
      [attachmentId, requestId],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Attachment not found." });
    }

    const att = rows[0];
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(att.department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: attachment belongs to another department.",
      });
    }

    const resolvedPath = resolvePrivateServiceFileSafe(att.stored_file_name);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: "Stored attachment file is missing." });
    }

    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.download(resolvedPath, path.basename(att.original_file_name || att.stored_file_name));
  } catch (error) {
    return sendServerError(res, "Failed to download private attachment.", error);
  }
}

async function getAdminAppointments(req, res) {
  try {
    const { status, search, departmentId } = req.query;
    const { page, limit, offset } = parsePagination(req.query, 50, 200);
    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";
    if (isOfficer && !req.user.departmentId) {
      return res.json({ success: true, data: [], meta: { total: 0, page, limit, totalPages: 1 } });
    }

    let whereSql = ` WHERE 1 = 1`;
    const params = [];
    if (isOfficer) {
      whereSql += ` AND a.department_id = ?`;
      params.push(req.user.departmentId);
    } else if (departmentId) {
      const parsedDept = parsePositiveInt(departmentId);
      if (parsedDept) {
        whereSql += ` AND a.department_id = ?`;
        params.push(parsedDept);
      }
    }
    if (status && status !== "ALL") {
      if (!ALLOWED_APPOINTMENT_STATUSES.has(status)) {
        return res.status(400).json({ success: false, message: "Invalid appointment status filter." });
      }
      whereSql += ` AND a.status = ?`;
      params.push(status);
    }
    if (search && String(search).trim()) {
      const q = `%${String(search).trim()}%`;
      whereSql += ` AND (a.confirmation_code LIKE ? OR a.citizen_name LIKE ? OR a.citizen_phone LIKE ? OR COALESCE(a.purpose, '') LIKE ? OR COALESCE(a.citizen_notes, '') LIKE ?)`;
      params.push(q, q, q, q, q);
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM appointments a ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT a.*, d.office_name, c.title AS service_title, sr.reference_code AS service_request_code,
              w.name AS woreda_name, hu.full_name AS handled_by_name
       FROM appointments a
       INNER JOIN departments d ON a.department_id = d.id
       LEFT JOIN contents c ON a.service_content_id = c.id
       LEFT JOIN service_requests sr ON a.service_request_id = sr.id
       LEFT JOIN woredas w ON a.woreda_id = w.id
       LEFT JOIN users hu ON a.handled_by = hu.id
       ${whereSql}
       ORDER BY a.appointment_date DESC, a.time_slot ASC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)],
    );

    let enriched = rows;
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const placeholders = ids.map(() => "?").join(",");
      const [respRows] = await pool.execute(
        `SELECT ar.*, u.full_name AS responder_name, r.role_name AS responder_role
         FROM appointment_responses ar
         INNER JOIN users u ON ar.responder_id = u.id
         INNER JOIN roles r ON u.role_id = r.id
         WHERE ar.appointment_id IN (${placeholders})
         ORDER BY ar.created_at ASC`,
        ids,
      );
      enriched = rows.map((row) => ({
        ...row,
        responses: respRows.filter((r) => Number(r.appointment_id) === Number(row.id)),
      }));
    }

    return res.json({
      success: true,
      data: enriched,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load appointments.", error);
  }
}

async function updateAppointmentStatus(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid appointment ID." });
    }
    const { status, notes } = req.body;
    if (!ALLOWED_APPOINTMENT_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: "Invalid appointment status." });
    }

    const [rows] = await pool.execute(
      `SELECT id, department_id, confirmation_code FROM appointments WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Appointment not found." });
    }
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(rows[0].department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: appointment belongs to another department.",
      });
    }

    const cleanNotes = notes !== undefined ? String(notes || "").trim() || null : null;

    await pool.execute(
      `UPDATE appointments
       SET status = ?,
           notes = COALESCE(?, notes),
           handled_by = ?,
           responded_at = CASE
             WHEN ? IS NOT NULL OR ? <> 'BOOKED' THEN COALESCE(responded_at, NOW())
             ELSE responded_at
           END
       WHERE id = ?`,
      [status, cleanNotes, req.user.id, cleanNotes, status, id],
    );

    await logAudit({
      userId: req.user.id,
      action: `Updated Appointment Status to ${status}`,
      targetType: "APPOINTMENT",
      targetId: id,
      targetTitle: rows[0].confirmation_code,
      req,
    });

    return res.json({ success: true, message: `Appointment updated to ${status}.` });
  } catch (error) {
    return sendServerError(res, "Failed to update appointment.", error);
  }
}

async function postAppointmentResponse(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid appointment ID." });
    }

    const { responseText, isPublic = true, nextStatus } = req.body || {};
    const cleanText =
      typeof responseText === "string" ? responseText.trim() : "";
    if (!cleanText || cleanText.length > 4000) {
      return res.status(400).json({
        success: false,
        message: "Response text is required (max 4000 characters).",
      });
    }

    const [rows] = await pool.execute(
      `SELECT id, department_id, confirmation_code, status FROM appointments WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Appointment not found." });
    }

    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(rows[0].department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: appointment belongs to another department.",
      });
    }

    const resolvedStatus =
      nextStatus && ALLOWED_APPOINTMENT_STATUSES.has(nextStatus)
        ? nextStatus
        : rows[0].status;

    const responseId = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO appointment_responses (appointment_id, responder_id, response_text, is_public)
         VALUES (?, ?, ?, ?)`,
        [id, req.user.id, cleanText, isPublic ? 1 : 0],
      );

      await conn.execute(
        `UPDATE appointments
         SET status = ?,
             notes = CASE WHEN ? = 1 THEN ? ELSE notes END,
             handled_by = ?,
             responded_at = COALESCE(responded_at, NOW())
         WHERE id = ?`,
        [resolvedStatus, isPublic ? 1 : 0, cleanText, req.user.id, id],
      );

      return ins.insertId;
    });

    await logAudit({
      userId: req.user.id,
      action: `Posted Official Appointment Response (${resolvedStatus})`,
      targetType: "APPOINTMENT",
      targetId: id,
      targetTitle: rows[0].confirmation_code,
      details: { responseId, isPublic: Boolean(isPublic) },
      req,
    });

    return res.status(201).json({
      success: true,
      message: isPublic
        ? "Official appointment response posted (visible on /track)."
        : "Internal staff note saved on appointment.",
      data: { id: responseId, status: resolvedStatus },
    });
  } catch (error) {
    return sendServerError(res, "Failed to post appointment response.", error);
  }
}

async function reassignServiceRequestDepartment(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    const deptId = parsePositiveInt(req.body?.departmentId);
    if (!id || !deptId) {
      return res.status(400).json({
        success: false,
        message: "Valid service request ID and target department ID are required.",
      });
    }

    const [srRows] = await pool.execute(
      `SELECT id, reference_code, department_id FROM service_requests WHERE id = ? LIMIT 1`,
      [id],
    );
    if (srRows.length === 0) {
      return res.status(404).json({ success: false, message: "Service request not found." });
    }

    const [deptRows] = await pool.execute(
      `SELECT id, office_name FROM departments WHERE id = ? AND status = 'ACTIVE' LIMIT 1`,
      [deptId],
    );
    if (deptRows.length === 0) {
      return res.status(404).json({ success: false, message: "Target department not found or inactive." });
    }

    await pool.execute(
      `UPDATE service_requests SET department_id = ?, assigned_officer_id = NULL WHERE id = ?`,
      [deptId, id],
    );

    await logAudit({
      userId: req.user.id,
      action: `Reassigned E-Service Request to ${deptRows[0].office_name}`,
      targetType: "SERVICE_REQUEST",
      targetId: id,
      targetTitle: srRows[0].reference_code,
      details: { previousDepartmentId: srRows[0].department_id, newDepartmentId: deptId },
      req,
    });

    return res.json({
      success: true,
      message: `Service request ${srRows[0].reference_code} reassigned to ${deptRows[0].office_name}.`,
      data: { id, departmentId: deptId, departmentName: deptRows[0].office_name },
    });
  } catch (error) {
    return sendServerError(res, "Failed to reassign service request.", error);
  }
}

module.exports = {
  DAILY_SLOT_CAPACITY,
  getAppointmentSlots,
  submitServiceRequest,
  bookStandaloneAppointment,
  trackPublicTicket,
  recoverPublicTickets,
  getAdminServiceRequests,
  updateServiceRequestStatus,
  reassignServiceRequestDepartment,
  downloadServiceAttachment,
  getAdminAppointments,
  updateAppointmentStatus,
  postAppointmentResponse,
};
