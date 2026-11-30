const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { pool } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { makeSlug } = require("../utils/slugify");
const { resolvePrivateVacancyFileSafe } = require("../middleware/upload.middleware");
const {
  ALLOWED_EMPLOYMENT_TYPES,
  ALLOWED_VACANCY_STATUSES,
  ALLOWED_VACANCY_APP_STATUSES,
  escapeSqlLike,
  isValidEmail,
  isValidOptionalUrl,
  parsePagination,
  parsePositiveInt,
  resolveLang,
  sendServerError,
} = require("../utils/validators");

const ALLOWED_GENDERS = new Set([
  "MALE",
  "FEMALE",
  "OTHER",
  "PREFER_NOT_TO_SAY",
]);

function cleanupUploadedGroup(filesObj) {
  if (!filesObj || typeof filesObj !== "object") return;
  for (const group of Object.values(filesObj)) {
    if (!Array.isArray(group)) continue;
    for (const file of group) {
      try {
        if (file?.path && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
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

async function getPublicVacancies(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { departmentId, woredaId, employmentType, includeClosed, q } = req.query;
    const { limit, offset } = parsePagination(req.query, 50, 100);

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
        return res.status(400).json({ success: false, message: "Invalid employment type filter." });
      }
      whereSql += ` AND v.employment_type = ?`;
      params.push(employmentType);
    }

    if (typeof q === "string" && q.trim()) {
      const pattern = `%${escapeSqlLike(q.trim())}%`;
      whereSql += ` AND (v.title LIKE ? OR v.vacancy_code LIKE ? OR v.summary LIKE ? OR COALESCE(v.required_skills, '') LIKE ? OR d.office_name LIKE ?)`;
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
              d.sector_category, w.name AS woreda_name,
              (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id) AS applicants_count
       FROM vacancies v
       INNER JOIN departments d ON v.department_id = d.id
       LEFT JOIN woredas w ON v.woreda_id = w.id
       ${whereSql}
       ORDER BY v.is_featured DESC, v.deadline_at ASC, v.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)],
    );

    const enriched = rows.map((row) => ({
      ...row,
      is_expired: row.deadline_at ? new Date(row.deadline_at).getTime() < Date.now() : false,
    }));

    return res.json({ success: true, data: enriched });
  } catch (error) {
    return sendServerError(res, "Failed to load government job vacancies.", error);
  }
}

async function getPublicVacancyBySlug(req, res) {
  try {
    const rawKey = String(req.params.slug || "").trim();
    const lang = resolveLang(req.query.lang);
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

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Vacancy posting not found." });
    }

    const vacancy = rows[0];
    return res.json({
      success: true,
      data: {
        ...vacancy,
        is_expired: vacancy.deadline_at ? new Date(vacancy.deadline_at).getTime() < Date.now() : false,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load vacancy details.", error);
  }
}

async function submitVacancyApplication(req, res) {
  const filesObj = req.files && typeof req.files === "object" ? req.files : {};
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
      educationLevel,
      fieldOfStudy,
      institutionName,
      graduationYear,
      gpa,
      yearsExperience,
      currentEmployer,
      currentRole,
      coverLetter,
      portfolioOrLinkedin,
    } = req.body;

    const parsedVacancyId = parsePositiveInt(vacancyId);
    const cleanName = typeof applicantName === "string" ? applicantName.trim() : "";
    const cleanEmail = typeof applicantEmail === "string" ? applicantEmail.trim().toLowerCase() : "";
    const cleanPhone = typeof applicantPhone === "string" ? applicantPhone.trim() : "";
    const cleanEdu = typeof educationLevel === "string" ? educationLevel.trim() : "";
    const cleanField = typeof fieldOfStudy === "string" ? fieldOfStudy.trim() : "";
    const cleanCover = typeof coverLetter === "string" ? coverLetter.trim() : "";
    const resolvedGender = ALLOWED_GENDERS.has(String(gender || "").toUpperCase())
      ? String(gender).toUpperCase()
      : "PREFER_NOT_TO_SAY";

    if (!parsedVacancyId || !cleanName || !cleanPhone || !cleanEdu || !cleanField || cleanCover.length < 20) {
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message: "Vacancy selection, full name, phone, education, field of study, and cover statement (20+ chars) are required.",
      });
    }
    if (!isValidEmail(cleanEmail)) {
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message: "Please provide a valid applicant email address.",
      });
    }
    if (!isValidOptionalUrl(portfolioOrLinkedin)) {
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message: "Portfolio / LinkedIn link must begin with http:// or https://.",
      });
    }
    if (!cvFile) {
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message: "Please attach your CV / Resume (PDF or DOCX).",
      });
    }

    const [vacRows] = await pool.execute(
      `SELECT v.id, v.vacancy_code, v.title, v.deadline_at, v.status, d.office_name
       FROM vacancies v
       INNER JOIN departments d ON v.department_id = d.id
       WHERE v.id = ? LIMIT 1`,
      [parsedVacancyId],
    );
    if (vacRows.length === 0) {
      cleanupUploadedGroup(filesObj);
      return res.status(404).json({ success: false, message: "Selected job vacancy was not found." });
    }
    const vacancy = vacRows[0];
    if (vacancy.status !== "OPEN" || new Date(vacancy.deadline_at).getTime() < Date.now()) {
      cleanupUploadedGroup(filesObj);
      return res.status(409).json({
        success: false,
        message: "Applications for this vacancy are closed or the deadline has passed.",
      });
    }

    const [dupRows] = await pool.execute(
      `SELECT reference_code FROM vacancy_applications WHERE vacancy_id = ? AND applicant_email = ? LIMIT 1`,
      [parsedVacancyId, cleanEmail],
    );
    if (dupRows.length > 0) {
      cleanupUploadedGroup(filesObj);
      return res.status(409).json({
        success: false,
        message: `An application with this email has already been submitted for this position (Tracking Code: ${dupRows[0].reference_code}).`,
        existingReferenceCode: dupRows[0].reference_code,
      });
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

    const referenceCode = `HZ-JOB-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const qrHash = crypto
      .createHash("sha256")
      .update(`${referenceCode}:${cleanEmail}:${Date.now()}`)
      .digest("hex")
      .slice(0, 24)
      .toUpperCase();

    await pool.execute(
      `INSERT INTO vacancy_applications
        (reference_code, vacancy_id, applicant_name, applicant_email, applicant_phone,
         gender, woreda_id, national_or_kebele_id, education_level, field_of_study,
         institution_name, graduation_year, gpa, years_experience, current_employer,
         current_role, cover_letter, portfolio_or_linkedin,
         cv_original_name, cv_stored_name, cv_mime_type, cv_size,
         credentials_original_name, credentials_stored_name, credentials_mime_type, credentials_size,
         qr_verification_hash, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')`,
      [
        referenceCode,
        parsedVacancyId,
        cleanName.slice(0, 150),
        cleanEmail.slice(0, 150),
        cleanPhone.slice(0, 40),
        resolvedGender,
        resolvedWoredaId,
        nationalOrKebeleId ? String(nationalOrKebeleId).trim().slice(0, 80) : null,
        cleanEdu.slice(0, 120),
        cleanField.slice(0, 150),
        institutionName ? String(institutionName).trim().slice(0, 180) : null,
        safeGradYear,
        gpa ? String(gpa).trim().slice(0, 20) : null,
        safeExp,
        currentEmployer ? String(currentEmployer).trim().slice(0, 180) : null,
        currentRole ? String(currentRole).trim().slice(0, 180) : null,
        cleanCover.slice(0, 5000),
        portfolioOrLinkedin ? String(portfolioOrLinkedin).trim().slice(0, 255) : null,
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

    return res.status(201).json({
      success: true,
      message: "Your online job application has been submitted cleanly.",
      data: {
        referenceCode,
        qrVerificationHash: qrHash,
        vacancyCode: vacancy.vacancy_code,
        vacancyTitle: vacancy.title,
        departmentName: vacancy.office_name,
        applicantName: cleanName,
        status: "SUBMITTED",
        submittedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    cleanupUploadedGroup(filesObj);
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "You have already applied for this vacancy using this email address.",
      });
    }
    return sendServerError(res, "Failed to submit online job application.", error);
  }
}

async function getAdminVacancies(req, res) {
  try {
    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";
    if (isOfficer && !req.user.departmentId) {
      return res.json({ success: true, data: [] });
    }

    const params = [];
    let whereSql = ` WHERE 1 = 1`;
    if (isOfficer) {
      whereSql += ` AND v.department_id = ?`;
      params.push(req.user.departmentId);
    }

    const [rows] = await pool.execute(
      `SELECT v.*, d.office_name AS department_name, w.name AS woreda_name,
              (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id) AS applicants_count,
              (SELECT COUNT(*) FROM vacancy_applications va WHERE va.vacancy_id = v.id AND va.status IN ('SHORTLISTED','INTERVIEW_SCHEDULED','OFFER_EXTENDED','HIRED')) AS shortlisted_count
       FROM vacancies v
       INNER JOIN departments d ON v.department_id = d.id
       LEFT JOIN woredas w ON v.woreda_id = w.id
       ${whereSql}
       ORDER BY v.created_at DESC`,
      params,
    );

    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load recruitment vacancies.", error);
  }
}

async function createOrUpdateVacancy(req, res) {
  try {
    const id = req.params.id ? parsePositiveInt(req.params.id) : null;
    if (req.params.id && !id) {
      return res.status(400).json({ success: false, message: "Invalid vacancy ID." });
    }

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
    } = req.body;

    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const cleanSummary = typeof summary === "string" ? summary.trim() : "";
    const cleanResp = typeof responsibilities === "string" ? responsibilities.trim() : "";
    const cleanQual = typeof qualifications === "string" ? qualifications.trim() : "";
    const cleanMinEdu = typeof minEducation === "string" ? minEducation.trim() : "";
    const cleanMinExp = typeof minExperience === "string" ? minExperience.trim() : "";
    const cleanWorkplace = typeof workplaceLocation === "string" ? workplaceLocation.trim() : "";

    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";
    const resolvedDeptId = isOfficer ? req.user.departmentId : parsePositiveInt(departmentId);

    if (!cleanTitle || !cleanSummary || !cleanResp || !cleanQual || !cleanMinEdu || !cleanMinExp || !cleanWorkplace || !resolvedDeptId || !deadlineAt) {
      return res.status(400).json({
        success: false,
        message: "Title, department, workplace, education/experience requirements, responsibilities, qualifications, summary, and deadline are required.",
      });
    }

    const empType = employmentType && ALLOWED_EMPLOYMENT_TYPES.has(employmentType) ? employmentType : "FULL_TIME";
    const vacStatus = status && ALLOWED_VACANCY_STATUSES.has(status) ? status : "OPEN";
    const safeOpenings = parsePositiveInt(openingsCount) || 1;
    const parsedWoreda = woredaId ? parsePositiveInt(woredaId) : null;
    const parsedDeadline = new Date(deadlineAt);
    if (Number.isNaN(parsedDeadline.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid application deadline date." });
    }
    if (!id && vacStatus === "OPEN" && parsedDeadline.getTime() < Date.now() - 60 * 1000) {
      return res.status(400).json({
        success: false,
        message: "Application deadline for a new OPEN vacancy cannot be in the past.",
      });
    }
    const deadlineSql = parsedDeadline.toISOString().slice(0, 19).replace("T", " ");

    if (id) {
      const [existing] = await pool.execute(`SELECT id, department_id FROM vacancies WHERE id = ? LIMIT 1`, [id]);
      if (existing.length === 0) {
        return res.status(404).json({ success: false, message: "Vacancy not found." });
      }
      if (isOfficer && Number(existing[0].department_id) !== Number(req.user.departmentId)) {
        return res.status(403).json({ success: false, message: "Access denied: vacancy belongs to another department." });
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
        userId: req.user.id,
        action: "Updated Job Vacancy",
        targetType: "VACANCY",
        targetId: id,
        targetTitle: cleanTitle,
        req,
      });

      return res.json({ success: true, message: "Vacancy updated successfully." });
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
        req.user.id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Published Job Vacancy",
      targetType: "VACANCY",
      targetId: ins.insertId,
      targetTitle: `${vacancyCode} - ${cleanTitle}`,
      req,
    });

    return res.status(201).json({
      success: true,
      message: "Vacancy published cleanly.",
      data: { id: ins.insertId, vacancyCode, slug },
    });
  } catch (error) {
    return sendServerError(res, "Failed to save vacancy posting.", error);
  }
}

async function deleteVacancy(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid vacancy ID." });
    }

    const [rows] = await pool.execute(
      `SELECT id, title, vacancy_code, department_id FROM vacancies WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Vacancy not found." });
    }
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(rows[0].department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: vacancy belongs to another department.",
      });
    }

    const [apps] = await pool.execute(
      `SELECT cv_stored_name, credentials_stored_name FROM vacancy_applications WHERE vacancy_id = ?`,
      [id],
    );
    for (const app of apps) {
      for (const fname of [app.cv_stored_name, app.credentials_stored_name]) {
        const p = resolvePrivateVacancyFileSafe(fname);
        if (p && fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
          } catch {
            // Ignore cleanup failure
          }
        }
      }
    }

    await pool.execute(`DELETE FROM vacancies WHERE id = ?`, [id]);

    await logAudit({
      userId: req.user.id,
      action: "Deleted Job Vacancy",
      targetType: "VACANCY",
      targetId: id,
      targetTitle: `${rows[0].vacancy_code} - ${rows[0].title}`,
      req,
    });

    return res.json({ success: true, message: "Vacancy and associated records deleted." });
  } catch (error) {
    return sendServerError(res, "Failed to delete vacancy.", error);
  }
}

async function getAdminVacancyApplications(req, res) {
  try {
    const { vacancyId, status, q } = req.query;
    const { page, limit, offset } = parsePagination(req.query, 100, 200);
    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";

    if (isOfficer && !req.user.departmentId) {
      return res.json({ success: true, data: [], meta: { total: 0, page, limit, totalPages: 1 } });
    }

    let whereSql = ` WHERE 1 = 1`;
    const params = [];

    if (isOfficer) {
      whereSql += ` AND v.department_id = ?`;
      params.push(req.user.departmentId);
    }
    const parsedVac = parsePositiveInt(vacancyId);
    if (parsedVac) {
      whereSql += ` AND va.vacancy_id = ?`;
      params.push(parsedVac);
    }
    if (status && status !== "ALL") {
      if (!ALLOWED_VACANCY_APP_STATUSES.has(status)) {
        return res.status(400).json({ success: false, message: "Invalid application status filter." });
      }
      whereSql += ` AND va.status = ?`;
      params.push(status);
    }
    if (typeof q === "string" && q.trim()) {
      const pattern = `%${escapeSqlLike(q.trim())}%`;
      whereSql += ` AND (va.reference_code LIKE ? OR va.applicant_name LIKE ? OR va.applicant_email LIKE ? OR va.field_of_study LIKE ? OR v.title LIKE ?)`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM vacancy_applications va
       INNER JOIN vacancies v ON va.vacancy_id = v.id
       ${whereSql}`,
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

    return res.json({
      success: true,
      data: rows,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load candidate applications.", error);
  }
}

async function updateVacancyApplicationStatus(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid application ID." });
    }

    const { status, interviewDate, interviewLocation, reviewerRemarks } = req.body;
    if (!ALLOWED_VACANCY_APP_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: "Invalid recruitment stage status." });
    }

    const [rows] = await pool.execute(
      `SELECT va.id, va.reference_code, va.applicant_name, v.department_id
       FROM vacancy_applications va
       INNER JOIN vacancies v ON va.vacancy_id = v.id
       WHERE va.id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Candidate application not found." });
    }
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(rows[0].department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: candidate belongs to another department's vacancy.",
      });
    }

    let interviewSql = null;
    if (interviewDate) {
      const parsedDt = new Date(interviewDate);
      if (Number.isNaN(parsedDt.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid interview date/time." });
      }
      if (status === "INTERVIEW_SCHEDULED" && parsedDt.getTime() < Date.now() - 5 * 60 * 1000) {
        return res.status(400).json({
          success: false,
          message: "Interview schedule date and time cannot be in the past.",
        });
      }
      interviewSql = parsedDt.toISOString().slice(0, 19).replace("T", " ");
    }

    await pool.execute(
      `UPDATE vacancy_applications
       SET status = ?,
           interview_date = ?,
           interview_location = ?,
           reviewer_remarks = ?,
           reviewed_by = ?
       WHERE id = ?`,
      [
        status,
        interviewSql,
        interviewLocation !== undefined ? String(interviewLocation || "").trim() || null : null,
        reviewerRemarks !== undefined ? String(reviewerRemarks || "").trim() || null : null,
        req.user.id,
        id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: `Updated Candidate ${rows[0].reference_code} to ${status}`,
      targetType: "VACANCY_APPLICATION",
      targetId: id,
      targetTitle: rows[0].applicant_name,
      req,
    });

    return res.json({ success: true, message: `Candidate updated to ${status.replace(/_/g, " ")}.` });
  } catch (error) {
    return sendServerError(res, "Failed to update candidate application.", error);
  }
}

async function downloadVacancyAttachment(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    const kind = req.params.kind === "credentials" ? "credentials" : req.params.kind === "cv" ? "cv" : null;
    if (!id || !kind) {
      return res.status(400).json({ success: false, message: "Invalid file request." });
    }

    const [rows] = await pool.execute(
      `SELECT va.*, v.department_id
       FROM vacancy_applications va
       INNER JOIN vacancies v ON va.vacancy_id = v.id
       WHERE va.id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Application not found." });
    }

    const app = rows[0];
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(app.department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: document belongs to another department.",
      });
    }

    const storedName = kind === "cv" ? app.cv_stored_name : app.credentials_stored_name;
    const origName = kind === "cv" ? app.cv_original_name : app.credentials_original_name;
    if (!storedName) {
      return res.status(404).json({ success: false, message: "Requested attachment was not provided." });
    }

    const resolvedPath = resolvePrivateVacancyFileSafe(storedName);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: "Stored candidate file is missing on server." });
    }

    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.download(resolvedPath, path.basename(origName || storedName));
  } catch (error) {
    return sendServerError(res, "Failed to download candidate document.", error);
  }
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
  downloadVacancyAttachment,
};
