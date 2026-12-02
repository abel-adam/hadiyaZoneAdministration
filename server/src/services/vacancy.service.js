const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { makeSlug } = require("../utils/slugify");
const { AppError } = require("../middleware/error.middleware");
const { normalizeFaydaFin } = require("../middleware/validate.middleware");
const { formatDualCalendar } = require("../utils/ethiopianCalendar");
const { resolvePrivateVacancyFileSafe } = require("../middleware/upload.middleware");
const {
  VACANCY_APP_TRANSITIONS,
  assertValidTransition,
} = require("../utils/stateMachines");
const {
  ALLOWED_EMPLOYMENT_TYPES,
  ALLOWED_VACANCY_STATUSES,
  ALLOWED_VACANCY_APP_STATUSES,
  escapeSqlLike,
  isValidEmail,
  normalizePhoneDigits,
  normalizePhoneLast9,
  parsePagination,
  parsePositiveInt,
  resolveLang,
} = require("../utils/validators");
const { queueStatusNotification } = require("./notification.service");
const {
  generateVerificationHash,
  registerVerificationRecord,
} = require("./verification.service");

const ALLOWED_GENDERS = new Set(["FEMALE", "MALE"]);

function cleanupUploadedGroup(filesObj) {
  if (!filesObj || typeof filesObj !== "object") return;
  for (const group of Object.values(filesObj)) {
    if (!Array.isArray(group)) continue;
    for (const file of group) {
      try {
        if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
}

function localizedVacancySql(lang) {
  if (lang === "am") {
    return `COALESCE(NULLIF(v.title_am, ''), v.title) AS title,
            COALESCE(NULLIF(v.summary_am, ''), v.summary) AS summary`;
  }
  if (lang === "hdy") {
    return `COALESCE(NULLIF(v.title_hdy, ''), v.title) AS title,
            COALESCE(NULLIF(v.summary_hdy, ''), v.summary) AS summary`;
  }
  return `v.title AS title, v.summary AS summary`;
}

async function getPublicVacancies(query) {
  const lang = resolveLang(query.lang);
  const { departmentId, woredaId, employmentType, includeClosed, q } = query;
  const { limit, offset } = parsePagination(query, 50, 100);

  const params = [];
  let whereSql = ` WHERE v.status IN ('OPEN'${includeClosed === "true" ? ", 'CLOSED'" : ""})`;
  if (includeClosed !== "true") {
    whereSql += ` AND v.deadline_at >= NOW()`;
  }

  const parsedDept = parsePositiveInt(departmentId);
  if (parsedDept) {
    whereSql += ` AND v.department_id = ?`;
    params.push(parsedDept);
  }
  const parsedWoreda = parsePositiveInt(woredaId);
  if (parsedWoreda) {
    whereSql += ` AND v.woreda_id = ?`;
    params.push(parsedWoreda);
  }
  if (employmentType && employmentType !== "ALL") {
    if (!ALLOWED_EMPLOYMENT_TYPES.has(employmentType)) {
      throw new AppError("Invalid employment type filter.", 400);
    }
    whereSql += ` AND v.employment_type = ?`;
    params.push(employmentType);
  }
  if (typeof q === "string" && q.trim()) {
    const pattern = `%${escapeSqlLike(q.trim())}%`;
    whereSql += ` AND (v.title LIKE ? ESCAPE '\\\\' OR v.vacancy_code LIKE ? ESCAPE '\\\\' OR v.summary LIKE ? ESCAPE '\\\\' OR COALESCE(v.required_skills, '') LIKE ? ESCAPE '\\\\' OR d.office_name LIKE ? ESCAPE '\\\\')`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const [rows] = await pool.execute(
    `SELECT v.id, v.vacancy_code, ${localizedVacancySql(lang)},
            v.title AS title_en, v.title_am, v.title_hdy,
            v.slug, v.department_id, v.woreda_id, v.employment_type,
            v.workplace_location, v.job_grade, v.salary_scale, v.openings_count,
            v.min_education, v.min_experience, v.required_skills,
            v.responsibilities, v.qualifications, v.benefits,
            v.deadline_at, v.status, v.is_featured, v.created_at,
            d.office_name AS department_name, d.slug AS department_slug,
            w.name AS woreda_name,
            (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id) AS applicants_count
     FROM vacancies v
     INNER JOIN departments d ON v.department_id = d.id
     LEFT JOIN woredas w ON v.woreda_id = w.id
     ${whereSql}
     ORDER BY v.is_featured DESC, v.deadline_at ASC, v.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  return rows.map((row) => ({
    ...row,
    is_expired: row.deadline_at ? new Date(row.deadline_at).getTime() < Date.now() : false,
    dual_deadline: row.deadline_at ? formatDualCalendar(row.deadline_at) : null,
  }));
}

async function getPublicVacancyBySlug(rawKeyInput, query = {}) {
  const rawKey = String(rawKeyInput || "").trim();
  const lang = resolveLang(query.lang);
  const parsedId = parsePositiveInt(rawKey);

  const [rows] = await pool.execute(
    `SELECT v.*, ${localizedVacancySql(lang)},
            d.office_name AS department_name, d.head_name AS department_head,
            d.address AS department_address, d.phone AS department_phone,
            d.email AS department_email, w.name AS woreda_name,
            (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id) AS applicants_count
     FROM vacancies v
     INNER JOIN departments d ON v.department_id = d.id
     LEFT JOIN woredas w ON v.woreda_id = w.id
     WHERE ${parsedId ? "v.id = ?" : "v.slug = ? OR v.vacancy_code = ?"}
       AND v.status IN ('OPEN', 'CLOSED')
     LIMIT 1`,
    parsedId ? [parsedId] : [rawKey, rawKey],
  );
  if (rows.length === 0) throw new AppError("Vacancy posting not found.", 404);

  const vacancy = rows[0];
  return {
    ...vacancy,
    is_expired: vacancy.deadline_at ? new Date(vacancy.deadline_at).getTime() < Date.now() : false,
    dual_deadline: vacancy.deadline_at ? formatDualCalendar(vacancy.deadline_at) : null,
  };
}

async function submitVacancyApplication(body, filesObj = {}) {
  const cvFile = Array.isArray(filesObj.cv) ? filesObj.cv[0] : null;
  const credentialsFile = Array.isArray(filesObj.credentials) ? filesObj.credentials[0] : null;

  try {
    const {
      vacancyId,
      applicantName,
      applicantEmail,
      applicantPhone,
      gender,
      woredaId,
      nationalOrKebeleId,
      faydaFin,
      educationLevel,
      fieldOfStudy,
      institutionName,
      graduationYear,
      gpa,
      yearsExperience,
      currentEmployer,
      currentRole,
      coverLetter,
    } = body || {};

    const parsedVacancyId = parsePositiveInt(vacancyId);
    const cleanName = typeof applicantName === "string" ? applicantName.trim() : "";
    const cleanEmail = typeof applicantEmail === "string" ? applicantEmail.trim().toLowerCase() : "";
    const cleanPhone = typeof applicantPhone === "string" ? applicantPhone.trim() : "";
    const cleanEdu = typeof educationLevel === "string" ? educationLevel.trim() : "";
    const cleanField = typeof fieldOfStudy === "string" ? fieldOfStudy.trim() : "";
    const cleanCover = typeof coverLetter === "string" ? coverLetter.trim() : "";
    const cleanNationalId = nationalOrKebeleId ? String(nationalOrKebeleId).trim().slice(0, 80) : null;
    const rawGender = String(gender || "").trim().toUpperCase();
    const resolvedGender = ALLOWED_GENDERS.has(rawGender) ? rawGender : null;

    if (!parsedVacancyId || !cleanName || !cleanPhone || !resolvedGender || !cleanEdu || !cleanField || cleanCover.length < 20) {
      throw new AppError(
        "Vacancy selection, full name, phone, gender (Female/Male), education, field of study, and cover statement (20+ chars) are required.",
        400,
      );
    }
    if (!isValidEmail(cleanEmail)) {
      throw new AppError("Please provide a valid applicant email address.", 400);
    }
    if (!cvFile) {
      throw new AppError("Please attach your CV / Resume (PDF or DOCX).", 400);
    }

    const { fin: cleanFaydaFin, status: faydaStatus } = normalizeFaydaFin(faydaFin);
    const phoneDigits = normalizePhoneDigits(cleanPhone);

    const [vacRows] = await pool.execute(
      `SELECT v.id, v.vacancy_code, v.title, v.department_id, v.deadline_at, v.status, d.office_name
       FROM vacancies v
       INNER JOIN departments d ON v.department_id = d.id
       WHERE v.id = ? LIMIT 1`,
      [parsedVacancyId],
    );
    if (vacRows.length === 0) throw new AppError("Selected job vacancy was not found.", 404);
    const vacancy = vacRows[0];

    if (vacancy.status !== "OPEN" || new Date(vacancy.deadline_at).getTime() < Date.now()) {
      throw new AppError("Applications for this vacancy are closed or the deadline has passed.", 409);
    }

    // Anti-duplicate guard across email, normalized phone digits, Fayda FIN, and National/Kebele ID
    const [existingApps] = await pool.execute(
      `SELECT reference_code, applicant_email, applicant_phone, national_or_kebele_id, fayda_fin
       FROM vacancy_applications WHERE vacancy_id = ?`,
      [parsedVacancyId],
    );
    const duplicate = existingApps.find((row) => {
      if (row.applicant_email && row.applicant_email.toLowerCase() === cleanEmail) return true;
      if (phoneDigits.length >= 7 && normalizePhoneDigits(row.applicant_phone) === phoneDigits) return true;
      if (cleanFaydaFin && row.fayda_fin && row.fayda_fin === cleanFaydaFin) return true;
      if (cleanNationalId && row.national_or_kebele_id && row.national_or_kebele_id.toLowerCase() === cleanNationalId.toLowerCase()) return true;
      return false;
    });
    if (duplicate) {
      throw new AppError(
        `Duplicate submission blocked: an application matching your email, phone, or ID already exists for this vacancy (Tracking Code: ${duplicate.reference_code}).`,
        409,
        { existingReferenceCode: duplicate.reference_code },
      );
    }

    let resolvedWoredaId = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (parsedW) {
        const [wRows] = await pool.execute(`SELECT id FROM woredas WHERE id = ? LIMIT 1`, [parsedW]);
        if (wRows.length > 0) resolvedWoredaId = parsedW;
      }
    }

    const expNum = Number(yearsExperience);
    const safeExp = Number.isFinite(expNum) && expNum >= 0 && expNum <= 60 ? Number(expNum.toFixed(1)) : 0;
    const parsedGradYear = Number(graduationYear);
    const safeGradYear =
      Number.isInteger(parsedGradYear) && parsedGradYear >= 1970 && parsedGradYear <= 2035
        ? parsedGradYear
        : null;

    const referenceCode = `HZ-JOB-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const qrHash = generateVerificationHash(referenceCode, cleanEmail, cleanFaydaFin || "", Date.now());
    const phoneLast9 = normalizePhoneLast9(cleanPhone);

    await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO vacancy_applications
          (reference_code, vacancy_id, applicant_name, applicant_email, applicant_phone, phone_last9,
           gender, woreda_id, national_or_kebele_id, fayda_fin, fayda_verification_status,
           education_level, field_of_study, institution_name, graduation_year, gpa, years_experience,
           current_employer, current_role, cover_letter, portfolio_or_linkedin,
           cv_original_name, cv_stored_name, cv_mime_type, cv_size,
           credentials_original_name, credentials_stored_name, credentials_mime_type, credentials_size,
           qr_verification_hash, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')`,
        [
          referenceCode,
          parsedVacancyId,
          cleanName.slice(0, 150),
          cleanEmail.slice(0, 150),
          cleanPhone.slice(0, 40),
          phoneLast9,
          resolvedGender,
          resolvedWoredaId,
          cleanNationalId,
          cleanFaydaFin,
          faydaStatus,
          cleanEdu.slice(0, 120),
          cleanField.slice(0, 150),
          institutionName ? String(institutionName).trim().slice(0, 180) : null,
          safeGradYear,
          gpa ? String(gpa).trim().slice(0, 20) : null,
          safeExp,
          currentEmployer ? String(currentEmployer).trim().slice(0, 180) : null,
          currentRole ? String(currentRole).trim().slice(0, 180) : null,
          cleanCover.slice(0, 5000),
          null,
          String(cvFile.originalname).slice(0, 255),
          cvFile.filename,
          cvFile.mimetype,
          cvFile.size,
          credentialsFile ? String(credentialsFile.originalname).slice(0, 255) : null,
          credentialsFile ? credentialsFile.filename : null,
          credentialsFile ? credentialsFile.mimetype : null,
          credentialsFile ? credentialsFile.size : null,
          qrHash,
        ],
      );

      await registerVerificationRecord(conn, {
        verificationCode: referenceCode,
        entityType: "VACANCY_RECEIPT",
        entityId: ins.insertId,
        referenceCode,
        title: `${vacancy.title} (${vacancy.vacancy_code})`,
        departmentId: vacancy.department_id,
        documentHash: qrHash,
        status: "VALID",
        metadata: { vacancyCode: vacancy.vacancy_code },
      });

      await queueStatusNotification(conn, {
        referenceCode,
        entityType: "VACANCY_APPLICATION",
        status: "SUBMITTED",
        phone: cleanPhone,
        email: cleanEmail,
        preferEmailFallback: true,
      });
    });

    return {
      referenceCode,
      qrVerificationHash: qrHash,
      vacancyCode: vacancy.vacancy_code,
      vacancyTitle: vacancy.title,
      departmentName: vacancy.office_name,
      applicantName: cleanName,
      status: "SUBMITTED",
      submittedAt: new Date().toISOString(),
      dualSubmittedAt: formatDualCalendar(new Date()),
    };
  } catch (error) {
    cleanupUploadedGroup(filesObj);
    if (error?.code === "ER_DUP_ENTRY") {
      throw new AppError("Duplicate application blocked: email, phone, or Fayda ID already registered on this vacancy.", 409);
    }
    throw error;
  }
}

async function getAdminVacancies(user) {
  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  if (isOfficer && !user.departmentId) return [];

  const params = [];
  let whereSql = ` WHERE 1 = 1`;
  if (isOfficer) {
    whereSql += ` AND v.department_id = ?`;
    params.push(user.departmentId);
  }

  const [rows] = await pool.execute(
    `SELECT v.*, d.office_name AS department_name, w.name AS woreda_name,
            (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id) AS applicants_count,
            (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id AND va.status IN ('SHORTLISTED','EXAM','INTERVIEW_SCHEDULED','OFFER_EXTENDED','SELECTED','HIRED')) AS shortlisted_count
     FROM vacancies v
     INNER JOIN departments d ON v.department_id = d.id
     LEFT JOIN woredas w ON v.woreda_id = w.id
     ${whereSql}
     ORDER BY v.created_at DESC`,
    params,
  );
  return rows.map((r) => ({
    ...r,
    dual_deadline: r.deadline_at ? formatDualCalendar(r.deadline_at) : null,
  }));
}

async function createOrUpdateVacancy(idInput, body, user, req) {
  const id = idInput ? parsePositiveInt(idInput) : null;
  if (idInput && !id) throw new AppError("Invalid vacancy ID.", 400);

  const {
    title,
    titleAm,
    titleHdy,
    departmentId,
    woredaId,
    employmentType,
    workplaceLocation,
    jobGrade,
    salaryScale,
    openingsCount,
    minEducation,
    minExperience,
    requiredSkills,
    summary,
    summaryAm,
    summaryHdy,
    responsibilities,
    qualifications,
    benefits,
    deadlineAt,
    status,
    isFeatured,
  } = body || {};

  const cleanTitle = typeof title === "string" ? title.trim() : "";
  const cleanSummary = typeof summary === "string" ? summary.trim() : "";
  const cleanResp = typeof responsibilities === "string" ? responsibilities.trim() : "";
  const cleanQual = typeof qualifications === "string" ? qualifications.trim() : "";
  const cleanMinEdu = typeof minEducation === "string" ? minEducation.trim() : "";
  const cleanMinExp = typeof minExperience === "string" ? minExperience.trim() : "";
  const cleanWorkplace = typeof workplaceLocation === "string" ? workplaceLocation.trim() : "";

  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  const resolvedDeptId = isOfficer ? user.departmentId : parsePositiveInt(departmentId);

  if (!cleanTitle || !cleanSummary || !cleanResp || !cleanQual || !cleanMinEdu || !cleanMinExp || !cleanWorkplace || !resolvedDeptId || !deadlineAt) {
    throw new AppError(
      "Title, department, workplace, education/experience requirements, responsibilities, qualifications, summary, and deadline are required.",
      400,
    );
  }

  const empType = employmentType && ALLOWED_EMPLOYMENT_TYPES.has(employmentType) ? employmentType : "FULL_TIME";
  const vacStatus = status && ALLOWED_VACANCY_STATUSES.has(status) ? status : "OPEN";
  const safeOpenings = parsePositiveInt(openingsCount) || 1;
  const parsedWoreda = woredaId ? parsePositiveInt(woredaId) : null;
  const parsedDeadline = new Date(deadlineAt);
  if (Number.isNaN(parsedDeadline.getTime())) throw new AppError("Invalid application deadline date.", 400);

  if (!id && vacStatus === "OPEN" && parsedDeadline.getTime() < Date.now() - 60 * 1000) {
    throw new AppError("Application deadline for a new OPEN vacancy cannot be in the past.", 400);
  }
  const deadlineSql = parsedDeadline.toISOString().slice(0, 19).replace("T", " ");

  if (id) {
    const [existing] = await pool.execute(`SELECT id, department_id FROM vacancies WHERE id = ? LIMIT 1`, [id]);
    if (existing.length === 0) throw new AppError("Vacancy not found.", 404);
    if (isOfficer && Number(existing[0].department_id) !== Number(user.departmentId)) {
      throw new AppError("Access denied: vacancy belongs to another department.", 403);
    }

    await pool.execute(
      `UPDATE vacancies
       SET title = ?, title_am = ?, title_hdy = ?, department_id = ?, woreda_id = ?,
           employment_type = ?, workplace_location = ?, job_grade = ?, salary_scale = ?,
           openings_count = ?, min_education = ?, min_experience = ?, required_skills = ?,
           summary = ?, summary_am = ?, summary_hdy = ?, responsibilities = ?,
           qualifications = ?, benefits = ?, deadline_at = ?, status = ?, is_featured = ?
       WHERE id = ?`,
      [
        cleanTitle,
        titleAm?.trim() || null,
        titleHdy?.trim() || null,
        resolvedDeptId,
        parsedWoreda,
        empType,
        cleanWorkplace,
        jobGrade?.trim() || null,
        salaryScale?.trim() || null,
        safeOpenings,
        cleanMinEdu,
        cleanMinExp,
        requiredSkills?.trim() || null,
        cleanSummary,
        summaryAm?.trim() || null,
        summaryHdy?.trim() || null,
        cleanResp,
        cleanQual,
        benefits?.trim() || null,
        deadlineSql,
        vacStatus,
        isFeatured ? 1 : 0,
        id,
      ],
    );

    await logAudit({
      userId: user.id,
      action: "Updated Job Vacancy",
      targetType: "VACANCY",
      targetId: id,
      targetTitle: cleanTitle,
      req,
    });
    return { message: "Vacancy updated successfully." };
  }

  const vacancyCode = `HZ-VAC-${new Date().getFullYear()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const slug = makeSlug(cleanTitle, true);

  const [ins] = await pool.execute(
    `INSERT INTO vacancies
      (vacancy_code, title, title_am, title_hdy, slug, department_id, woreda_id,
       employment_type, workplace_location, job_grade, salary_scale, openings_count,
       min_education, min_experience, required_skills, summary, summary_am, summary_hdy,
       responsibilities, qualifications, benefits, deadline_at, status, is_featured, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      vacancyCode,
      cleanTitle,
      titleAm?.trim() || null,
      titleHdy?.trim() || null,
      slug,
      resolvedDeptId,
      parsedWoreda,
      empType,
      cleanWorkplace,
      jobGrade?.trim() || null,
      salaryScale?.trim() || null,
      safeOpenings,
      cleanMinEdu,
      cleanMinExp,
      requiredSkills?.trim() || null,
      cleanSummary,
      summaryAm?.trim() || null,
      summaryHdy?.trim() || null,
      cleanResp,
      cleanQual,
      benefits?.trim() || null,
      deadlineSql,
      vacStatus,
      isFeatured ? 1 : 0,
      user.id,
    ],
  );

  await logAudit({
    userId: user.id,
    action: "Published Job Vacancy",
    targetType: "VACANCY",
    targetId: ins.insertId,
    targetTitle: `${vacancyCode} - ${cleanTitle}`,
    req,
  });

  return {
    message: "Vacancy published cleanly.",
    data: { id: ins.insertId, vacancyCode, slug },
  };
}

async function deleteVacancy(idInput, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid vacancy ID.", 400);

  const [rows] = await pool.execute(
    `SELECT id, title, vacancy_code, department_id FROM vacancies WHERE id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Vacancy not found.", 404);
  if (user.role === "DEPARTMENT_OFFICER" && Number(rows[0].department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: vacancy belongs to another department.", 403);
  }

  const [[{ appCount }]] = await pool.execute(
    `SELECT COUNT(*) AS appCount FROM vacancy_applications WHERE vacancy_id = ?`,
    [id],
  );
  if (Number(appCount) > 0) {
    throw new AppError(
      "Cannot hard-delete a vacancy that has registered candidate applications. Change its status to ARCHIVED instead to preserve audit compliance.",
      409,
    );
  }

  await pool.execute(`DELETE FROM vacancies WHERE id = ?`, [id]);

  await logAudit({
    userId: user.id,
    action: "Deleted Job Vacancy",
    targetType: "VACANCY",
    targetId: id,
    targetTitle: `${rows[0].vacancy_code} - ${rows[0].title}`,
    req,
  });

  return { message: "Empty vacancy draft/posting deleted." };
}

async function getAdminVacancyApplications(query, user) {
  const { vacancyId, status, q } = query;
  const { page, limit, offset } = parsePagination(query, 100, 200);
  const isOfficer = user.role === "DEPARTMENT_OFFICER";

  if (isOfficer && !user.departmentId) {
    return { data: [], meta: { total: 0, page, limit, totalPages: 1 } };
  }

  let whereSql = ` WHERE 1 = 1`;
  const params = [];
  if (isOfficer) {
    whereSql += ` AND v.department_id = ?`;
    params.push(user.departmentId);
  }
  const parsedVac = parsePositiveInt(vacancyId);
  if (parsedVac) {
    whereSql += ` AND va.vacancy_id = ?`;
    params.push(parsedVac);
  }
  if (status && status !== "ALL") {
    if (!ALLOWED_VACANCY_APP_STATUSES.has(status)) {
      throw new AppError("Invalid application status filter.", 400);
    }
    whereSql += ` AND va.status = ?`;
    params.push(status);
  }
  if (typeof q === "string" && q.trim()) {
    const pattern = `%${escapeSqlLike(q.trim())}%`;
    whereSql += ` AND (va.reference_code LIKE ? ESCAPE '\\\\' OR va.applicant_name LIKE ? ESCAPE '\\\\' OR va.applicant_email LIKE ? ESCAPE '\\\\' OR va.field_of_study LIKE ? ESCAPE '\\\\' OR COALESCE(va.fayda_fin, '') LIKE ? ESCAPE '\\\\' OR v.title LIKE ? ESCAPE '\\\\')`;
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }

  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM vacancy_applications va INNER JOIN vacancies v ON va.vacancy_id = v.id ${whereSql}`,
    params,
  );

  const [rows] = await pool.execute(
    `SELECT va.*, v.title AS vacancy_title, v.vacancy_code, v.department_id,
            d.office_name AS department_name, w.name AS woreda_name,
            u.full_name AS reviewed_by_name
     FROM vacancy_applications va
     INNER JOIN vacancies v ON va.vacancy_id = v.id
     INNER JOIN departments d ON v.department_id = d.id
     LEFT JOIN woredas w ON va.woreda_id = w.id
     LEFT JOIN users u ON va.reviewed_by = u.id
     ${whereSql}
     ORDER BY va.submitted_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  return {
    data: rows.map((r) => ({
      ...r,
      dual_submitted_at: formatDualCalendar(r.submitted_at),
      dual_interview_date: r.interview_date ? formatDualCalendar(r.interview_date) : null,
    })),
    meta: {
      total: Number(total),
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
    },
  };
}

async function updateVacancyApplicationStatus(idInput, body, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid application ID.", 400);

  const { status, interviewDate, interviewLocation, reviewerRemarks } = body || {};
  if (!ALLOWED_VACANCY_APP_STATUSES.has(status)) {
    throw new AppError("Invalid recruitment stage status.", 400);
  }

  const cleanRemarks = reviewerRemarks !== undefined ? String(reviewerRemarks || "").trim() || null : null;
  if (["DISQUALIFIED", "NOT_SELECTED"].includes(status) && !cleanRemarks) {
    throw new AppError(`Reviewer justification notes are mandatory when setting candidate to ${status}.`, 400);
  }

  const [rows] = await pool.execute(
    `SELECT va.id, va.reference_code, va.applicant_name, va.applicant_phone, va.applicant_email, va.status, v.department_id
     FROM vacancy_applications va
     INNER JOIN vacancies v ON va.vacancy_id = v.id
     WHERE va.id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Candidate application not found.", 404);
  const current = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(current.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: candidate belongs to another department's vacancy.", 403);
  }

  assertValidTransition(VACANCY_APP_TRANSITIONS, current.status, status, "vacancy application");

  let interviewSql = null;
  if (interviewDate) {
    const parsedDt = new Date(interviewDate);
    if (Number.isNaN(parsedDt.getTime())) throw new AppError("Invalid interview date/time.", 400);
    if (status === "INTERVIEW_SCHEDULED" && parsedDt.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new AppError("Interview schedule date and time cannot be in the past.", 400);
    }
    interviewSql = parsedDt.toISOString().slice(0, 19).replace("T", " ");
  }

  await pool.execute(
    `UPDATE vacancy_applications
     SET status = ?,
         interview_date = COALESCE(?, interview_date),
         interview_location = COALESCE(?, interview_location),
         reviewer_remarks = COALESCE(?, reviewer_remarks),
         reviewed_by = ?
     WHERE id = ?`,
    [
      status,
      interviewSql,
      interviewLocation !== undefined ? String(interviewLocation || "").trim() || null : null,
      cleanRemarks,
      user.id,
      id,
    ],
  );

  await queueStatusNotification(pool, {
    referenceCode: current.reference_code,
    entityType: "VACANCY_APPLICATION",
    status,
    phone: current.applicant_phone,
    email: current.applicant_email,
    preferEmailFallback: true,
  });

  await logAudit({
    userId: user.id,
    action: `Updated Candidate ${current.reference_code} to ${status}`,
    targetType: "VACANCY_APPLICATION",
    targetId: id,
    targetTitle: current.applicant_name,
    req,
  });

  return { message: `Candidate updated to ${status.replace(/_/g, " ")}.` };
}

async function getDownloadableVacancyAttachment(idInput, kindInput, user) {
  const id = parsePositiveInt(idInput);
  const kind = kindInput === "credentials" ? "credentials" : kindInput === "cv" ? "cv" : null;
  if (!id || !kind) throw new AppError("Invalid file request.", 400);

  const [rows] = await pool.execute(
    `SELECT va.*, v.department_id
     FROM vacancy_applications va
     INNER JOIN vacancies v ON va.vacancy_id = v.id
     WHERE va.id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Application not found.", 404);
  const app = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(app.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: document belongs to another department.", 403);
  }

  const storedName = kind === "cv" ? app.cv_stored_name : app.credentials_stored_name;
  const origName = kind === "cv" ? app.cv_original_name : app.credentials_original_name;
  if (!storedName) throw new AppError("Requested attachment was not provided.", 404);

  const resolvedPath = resolvePrivateVacancyFileSafe(storedName);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new AppError("Stored candidate file is missing on server.", 404);
  }

  return {
    resolvedPath,
    downloadName: path.basename(origName || storedName),
  };
}

module.exports = {
  getPublicVacancies,
  getPublicVacancyBySlug,
  submitVacancyApplication,
  getAdminVacancies,
  createOrUpdateVacancy,
  deleteVacancy,
  getAdminVacancyApplications,
  updateVacancyApplicationStatus,
  getDownloadableVacancyAttachment,
};
