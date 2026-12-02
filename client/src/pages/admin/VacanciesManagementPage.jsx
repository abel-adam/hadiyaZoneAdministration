import React, { useState, useEffect, useCallback } from "react";
import {
  Briefcase,
  Users,
  Plus,
  Edit3,
  Trash2,
  Download,
  Search,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  CalendarClock,
  GraduationCap,
  Building2,
  ExternalLink,
} from "lucide-react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ConfirmModal from "../../components/common/ConfirmModal";
import DualDateBadge from "../../components/common/DualDateBadge";
import { getNowLocalDateTimeStr } from "../../utils/dateSchedule";
import { exportToCsv } from "../../utils/exportReport";

const VACANCY_STATUSES = ["OPEN", "CLOSED", "DRAFT", "ARCHIVED"];
const EMP_TYPES = ["FULL_TIME", "CONTRACT", "TEMPORARY", "INTERNSHIP"];
const APP_STATUSES = [
  "SUBMITTED",
  "UNDER_SCREENING",
  "ELIGIBLE",
  "DISQUALIFIED",
  "SHORTLISTED",
  "EXAM",
  "INTERVIEW_SCHEDULED",
  "OFFER_EXTENDED",
  "SELECTED",
  "HIRED",
  "NOT_SELECTED",
];

const APP_TRANSITIONS = {
  SUBMITTED: ["SUBMITTED", "UNDER_SCREENING", "ELIGIBLE", "DISQUALIFIED", "SHORTLISTED", "NOT_SELECTED"],
  UNDER_SCREENING: ["UNDER_SCREENING", "ELIGIBLE", "DISQUALIFIED", "SHORTLISTED", "NOT_SELECTED"],
  ELIGIBLE: ["ELIGIBLE", "SHORTLISTED", "EXAM", "INTERVIEW_SCHEDULED", "DISQUALIFIED", "NOT_SELECTED"],
  SHORTLISTED: ["SHORTLISTED", "EXAM", "INTERVIEW_SCHEDULED", "OFFER_EXTENDED", "SELECTED", "NOT_SELECTED"],
  EXAM: ["EXAM", "INTERVIEW_SCHEDULED", "SHORTLISTED", "DISQUALIFIED", "NOT_SELECTED"],
  INTERVIEW_SCHEDULED: ["INTERVIEW_SCHEDULED", "OFFER_EXTENDED", "SELECTED", "HIRED", "NOT_SELECTED"],
  OFFER_EXTENDED: ["OFFER_EXTENDED", "SELECTED", "HIRED", "NOT_SELECTED"],
  SELECTED: ["SELECTED", "HIRED", "NOT_SELECTED"],
  HIRED: ["HIRED"],
  DISQUALIFIED: ["DISQUALIFIED"],
  NOT_SELECTED: ["NOT_SELECTED"],
};

const STATUS_BADGE = {
  OPEN: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-stone-200 text-stone-700",
  DRAFT: "bg-amber-100 text-amber-800",
  ARCHIVED: "bg-stone-100 text-stone-500",
  SUBMITTED: "bg-sky-100 text-sky-800",
  UNDER_SCREENING: "bg-amber-100 text-amber-800",
  ELIGIBLE: "bg-teal-100 text-teal-800",
  DISQUALIFIED: "bg-rose-100 text-rose-800",
  SHORTLISTED: "bg-indigo-100 text-indigo-800",
  EXAM: "bg-blue-100 text-blue-800",
  INTERVIEW_SCHEDULED: "bg-purple-100 text-purple-800",
  OFFER_EXTENDED: "bg-emerald-100 text-emerald-800",
  SELECTED: "bg-emerald-200 text-emerald-900",
  HIRED: "bg-emerald-200 text-emerald-900",
  NOT_SELECTED: "bg-rose-100 text-rose-800",
};

function toDateTimeLocal(val) {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 16);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const EMPTY_VACANCY = {
  title: "",
  titleAm: "",
  titleHdy: "",
  departmentId: "",
  woredaId: "",
  employmentType: "FULL_TIME",
  workplaceLocation: "Main Administration Plaza, Hosaena",
  jobGrade: "",
  salaryScale: "",
  openingsCount: 1,
  minEducation: "",
  minExperience: "",
  requiredSkills: "",
  summary: "",
  summaryAm: "",
  summaryHdy: "",
  responsibilities: "",
  qualifications: "",
  benefits: "",
  deadlineAt: "",
  status: "OPEN",
  isFeatured: false,
};

export default function VacanciesManagementPage() {
  const { user } = useAuth();
  const isOfficer = user?.role === "DEPARTMENT_OFFICER";

  const [activeTab, setActiveTab] = useState("APPLICATIONS");
  const [vacancies, setVacancies] = useState([]);
  const [applications, setApplications] = useState([]);
  const [offices, setOffices] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [vacFilter, setVacFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [appPage, setAppPage] = useState(1);
  const APP_PAGE_SIZE = 15;

  // Vacancy Create/Edit Modal
  const [vacModalOpen, setVacModalOpen] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState(null);
  const [vacForm, setVacForm] = useState(EMPTY_VACANCY);
  const [savingVac, setSavingVac] = useState(false);
  const [vacModalError, setVacModalError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Application Review Modal
  const [selectedApp, setSelectedApp] = useState(null);
  const [appNextStatus, setAppNextStatus] = useState("UNDER_SCREENING");
  const [interviewDate, setInterviewDate] = useState("");
  const [interviewLocation, setInterviewLocation] = useState("");
  const [reviewerRemarks, setReviewerRemarks] = useState("");
  const [savingApp, setSavingApp] = useState(false);
  const [appModalError, setAppModalError] = useState("");
  const [downloadingKey, setDownloadingKey] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [vacRes, appRes, offRes, worRes] = await Promise.allSettled([
        portalApi.getAdminVacancies(),
        portalApi.getAdminVacancyApplications({ limit: 500 }),
        portalApi.getOffices(),
        portalApi.getAdminWoredas(),
      ]);
      if (vacRes.status === "fulfilled") setVacancies(vacRes.value.data?.data || []);
      if (appRes.status === "fulfilled") setApplications(appRes.value.data?.data || []);
      if (offRes.status === "fulfilled") setOffices(offRes.value.data?.data || []);
      if (worRes.status === "fulfilled") setWoredas(worRes.value.data?.data || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load recruitment workspace.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateVacancy = () => {
    setEditingVacancy(null);
    const defaultDeadline = new Date(Date.now() + 21 * 24 * 3600 * 1000);
    setVacForm({
      ...EMPTY_VACANCY,
      departmentId: isOfficer && user?.departmentId ? String(user.departmentId) : offices[0]?.id ? String(offices[0].id) : "",
      deadlineAt: toDateTimeLocal(defaultDeadline),
    });
    setVacModalError("");
    setVacModalOpen(true);
  };

  const openEditVacancy = (v) => {
    setEditingVacancy(v);
    setVacForm({
      title: v.title || "",
      titleAm: v.title_am || "",
      titleHdy: v.title_hdy || "",
      departmentId: String(v.department_id || ""),
      woredaId: v.woreda_id ? String(v.woreda_id) : "",
      employmentType: v.employment_type || "FULL_TIME",
      workplaceLocation: v.workplace_location || "",
      jobGrade: v.job_grade || "",
      salaryScale: v.salary_scale || "",
      openingsCount: v.openings_count || 1,
      minEducation: v.min_education || "",
      minExperience: v.min_experience || "",
      requiredSkills: v.required_skills || "",
      summary: v.summary || "",
      summaryAm: v.summary_am || "",
      summaryHdy: v.summary_hdy || "",
      responsibilities: v.responsibilities || "",
      qualifications: v.qualifications || "",
      benefits: v.benefits || "",
      deadlineAt: toDateTimeLocal(v.deadline_at),
      status: v.status || "OPEN",
      isFeatured: Boolean(v.is_featured),
    });
    setVacModalError("");
    setVacModalOpen(true);
  };

  const handleSaveVacancy = async (e) => {
    e.preventDefault();
    setVacModalError("");
    const nowLocal = getNowLocalDateTimeStr();
    if (!editingVacancy && vacForm.status === "OPEN" && vacForm.deadlineAt && vacForm.deadlineAt < nowLocal) {
      setVacModalError("Application deadline cannot be in the past for a new open vacancy.");
      return;
    }

    setSavingVac(true);
    try {
      const payload = {
        ...vacForm,
        openingsCount: Number(vacForm.openingsCount) || 1,
        woredaId: vacForm.woredaId || null,
      };
      if (editingVacancy) {
        await portalApi.updateAdminVacancy(editingVacancy.id, payload);
        setFeedback({ type: "success", text: `Updated vacancy "${vacForm.title}".` });
      } else {
        await portalApi.createAdminVacancy(payload);
        setFeedback({ type: "success", text: `Published new vacancy "${vacForm.title}".` });
      }
      setVacModalOpen(false);
      await loadAll();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setVacModalError(err.response?.data?.message || "Failed to save vacancy.");
    } finally {
      setSavingVac(false);
    }
  };

  const handleDeleteVacancy = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await portalApi.deleteAdminVacancy(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback({ type: "success", text: `Deleted vacancy ${deleteTarget.vacancy_code}.` });
      await loadAll();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to delete vacancy.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const openReviewApp = (app) => {
    setSelectedApp(app);
    setAppNextStatus(app.status || "UNDER_SCREENING");
    setInterviewDate(app.interview_date ? toDateTimeLocal(app.interview_date) : "");
    setInterviewLocation(app.interview_location || "Main Administration Plaza, Room 204, Hosaena");
    setReviewerRemarks(app.reviewer_remarks || "");
    setAppModalError("");
  };

  const handleSaveAppDecision = async (e) => {
    e.preventDefault();
    if (!selectedApp) return;
    setAppModalError("");
    const nowLocal = getNowLocalDateTimeStr();
    if (["DISQUALIFIED", "NOT_SELECTED"].includes(appNextStatus) && reviewerRemarks.trim().length < 5) {
      setAppModalError(
        "Mandatory justification: please enter clear committee remarks (at least 5 characters) when disqualifying or rejecting a candidate.",
      );
      return;
    }
    if (appNextStatus === "INTERVIEW_SCHEDULED") {
      if (!interviewDate) {
        setAppModalError("Please select an interview date & time when scheduling an interview.");
        return;
      }
      if (interviewDate < nowLocal) {
        setAppModalError("Interview date & time cannot be in the past.");
        return;
      }
    }
    setSavingApp(true);
    try {
      await portalApi.updateVacancyApplicationStatus(selectedApp.id, {
        status: appNextStatus,
        interviewDate: interviewDate || null,
        interviewLocation: interviewLocation.trim() || null,
        reviewerRemarks: reviewerRemarks.trim() || null,
      });
      setSelectedApp(null);
      setFeedback({
        type: "success",
        text: `Candidate ${selectedApp.reference_code} updated to ${appNextStatus.replace(/_/g, " ")}.`,
      });
      await loadAll();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setAppModalError(err.response?.data?.message || "Failed to update candidate stage.");
    } finally {
      setSavingApp(false);
    }
  };

  const handleDownloadFile = async (app, kind) => {
    const key = `${app.id}-${kind}`;
    setDownloadingKey(key);
    try {
      const res = await portalApi.downloadVacancyAttachment(app.id, kind);
      const origName = kind === "cv" ? app.cv_original_name : app.credentials_original_name;
      const mime = kind === "cv" ? app.cv_mime_type : app.credentials_mime_type;
      const blob = new Blob([res.data], { type: mime || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = origName || `${app.reference_code}-${kind}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to download candidate document.",
      });
    } finally {
      setDownloadingKey("");
    }
  };

  const filteredApps = applications.filter((a) => {
    if (vacFilter !== "ALL" && String(a.vacancy_id) !== vacFilter) return false;
    if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(a.reference_code || "").toLowerCase().includes(q) ||
      String(a.applicant_name || "").toLowerCase().includes(q) ||
      String(a.applicant_email || "").toLowerCase().includes(q) ||
      String(a.field_of_study || "").toLowerCase().includes(q) ||
      String(a.vacancy_title || "").toLowerCase().includes(q)
    );
  });

  const filteredVacancies = vacancies.filter((v) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(v.title || "").toLowerCase().includes(q) ||
      String(v.vacancy_code || "").toLowerCase().includes(q) ||
      String(v.department_name || "").toLowerCase().includes(q)
    );
  });

  const totalAppPages = Math.max(1, Math.ceil(filteredApps.length / APP_PAGE_SIZE));
  const safeAppPage = Math.min(appPage, totalAppPages);
  const paginatedApps = filteredApps.slice(
    (safeAppPage - 1) * APP_PAGE_SIZE,
    safeAppPage * APP_PAGE_SIZE
  );

  const handleExportApplicants = () => {
    exportToCsv(
      "hadiya-vacancy-applicants.csv",
      [
        { label: "Reference Code", key: "reference_code" },
        { label: "Vacancy Code", key: "vacancy_code" },
        { label: "Vacancy Title", key: "vacancy_title" },
        { label: "Department", key: "department_name" },
        { label: "Applicant Name", key: "applicant_name" },
        { label: "Phone", key: "applicant_phone" },
        { label: "Email", key: "applicant_email" },
        { label: "Education", key: "education_level" },
        { label: "Field of Study", key: "field_of_study" },
        { label: "Years Experience", key: "years_experience" },
        { label: "GPA", key: "gpa" },
        { label: "Stage", key: "status" },
        { label: "Interview Date", key: "interview_date" },
      ],
      filteredApps
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold text-[#141517] tracking-tight">
          Vacancies &amp; Online Applications
        </h1>

        <button
          type="button"
          onClick={openCreateVacancy}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#971A28] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#7E1420] cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>Post New Vacancy</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("APPLICATIONS")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === "APPLICATIONS"
                ? "bg-[#181B20] text-[#E5A124]"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            <Users size={15} />
            <span>Online Applicants ({applications.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("VACANCIES")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === "VACANCIES"
                ? "bg-[#181B20] text-[#E5A124]"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            <Briefcase size={15} />
            <span>Job Postings ({vacancies.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setAppPage(1);
              }}
              placeholder="Search ref code, name, role..."
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] py-2 pl-9 pr-3 text-xs focus:border-[#971A28] focus:bg-white focus:outline-none"
            />
          </div>

          {activeTab === "APPLICATIONS" && (
            <>
              <select
                value={vacFilter}
                onChange={(e) => {
                  setVacFilter(e.target.value);
                  setAppPage(1);
                }}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-stone-700"
              >
                <option value="ALL">All Vacancies</option>
                {vacancies.map((v) => (
                  <option key={v.id} value={String(v.id)}>
                    {v.vacancy_code}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setAppPage(1);
                }}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-stone-700"
              >
                <option value="ALL">All Stages</option>
                {APP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportApplicants}
                disabled={filteredApps.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-[#141517] hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={28} className="animate-spin text-[#971A28]" />
        </div>
      ) : activeTab === "APPLICATIONS" ? (
        <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3.5">Ref / Candidate</th>
                  <th className="px-4 py-3.5">Applied Role</th>
                  <th className="px-4 py-3.5">Qualifications</th>
                  <th className="px-4 py-3.5">Documents</th>
                  <th className="px-4 py-3.5">Stage</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {paginatedApps.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-stone-500">
                      No matching online job applications found.
                    </td>
                  </tr>
                ) : (
                  paginatedApps.map((app) => (
                    <tr key={app.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3.5">
                        <span className="font-mono text-[11px] font-extrabold text-[#971A28]">
                          {app.reference_code}
                        </span>
                        <div className="font-bold text-[#141517]">{app.applicant_name}</div>
                        <div className="text-[11px] text-stone-500">
                          {app.applicant_email} • {app.applicant_phone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#141517] line-clamp-1">
                          {app.vacancy_title}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {app.vacancy_code} • {app.department_name}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-stone-800">{app.education_level}</div>
                        <div className="text-[11px] text-stone-500">
                          {app.field_of_study} • {app.years_experience} yrs exp
                          {app.gpa ? ` • GPA ${app.gpa}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadFile(app, "cv")}
                            disabled={downloadingKey === `${app.id}-cv`}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#141517] hover:bg-stone-100 cursor-pointer"
                          >
                            <Download size={12} />
                            <span>CV</span>
                          </button>
                          {app.credentials_stored_name && (
                            <button
                              type="button"
                              onClick={() => handleDownloadFile(app, "credentials")}
                              disabled={downloadingKey === `${app.id}-credentials`}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                            >
                              <Download size={12} />
                              <span>Credentials</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                            STATUS_BADGE[app.status] || "bg-stone-100 text-stone-700"
                          }`}
                        >
                          {String(app.status || "").replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openReviewApp(app)}
                          className="rounded-xl bg-[#181B20] px-3 py-1.5 text-[11px] font-bold text-[#E5A124] hover:bg-black cursor-pointer"
                        >
                          Screen &amp; Update
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalAppPages > 1 && (
            <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50 px-4 py-3 text-xs font-semibold text-stone-600">
              <span>
                Showing {(safeAppPage - 1) * APP_PAGE_SIZE + 1}–
                {Math.min(safeAppPage * APP_PAGE_SIZE, filteredApps.length)} of {filteredApps.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAppPage((p) => Math.max(1, p - 1))}
                  disabled={safeAppPage <= 1}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1 font-bold text-stone-700 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span>
                  Page {safeAppPage} of {totalAppPages}
                </span>
                <button
                  type="button"
                  onClick={() => setAppPage((p) => Math.min(totalAppPages, p + 1))}
                  disabled={safeAppPage >= totalAppPages}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1 font-bold text-stone-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredVacancies.map((v) => (
            <div
              key={v.id}
              className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#181B20] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#E5A124]">
                    {v.vacancy_code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      STATUS_BADGE[v.status] || "bg-stone-100 text-stone-700"
                    }`}
                  >
                    {v.status}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#141517]">{v.title}</h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <Building2 size={13} className="text-[#971A28]" />
                    {v.department_name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock size={13} className="text-amber-700" />
                    Closes {new Date(v.deadline_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-stone-600 line-clamp-2">{v.summary}</p>
              </div>

              <div className="flex items-center justify-between border-t border-stone-100 pt-3 text-xs">
                <div className="font-bold text-stone-700">
                  {v.applicants_count || 0} Applicant(s) • {v.shortlisted_count || 0} Shortlisted
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditVacancy(v)}
                    className="rounded-xl border border-stone-300 px-3 py-1.5 font-bold text-stone-700 hover:bg-stone-100 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(v)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Candidate Screening Modal */}
      {selectedApp && (
        <div
          onClick={() => !savingApp && setSelectedApp(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-stone-200 bg-white px-6 py-4">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#971A28]">
                  {selectedApp.reference_code} • {selectedApp.vacancy_code}
                </span>
                <h3 className="text-lg font-bold text-stone-900">{selectedApp.applicant_name}</h3>
                <p className="text-xs text-stone-500">{selectedApp.vacancy_title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAppDecision} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {appModalError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 font-semibold">
                  {appModalError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 rounded-2xl bg-[#FAF8F5] p-4 sm:grid-cols-2 border border-stone-200">
                <div>
                  <strong>Gender:</strong>{" "}
                  {selectedApp.gender === "FEMALE"
                    ? "Female"
                    : selectedApp.gender === "MALE"
                      ? "Male"
                      : "—"}
                </div>
                <div>
                  <strong>Woreda / ID:</strong> {selectedApp.woreda_name || "Outside Zone"}
                  {selectedApp.national_or_kebele_id
                    ? ` • ${selectedApp.national_or_kebele_id}`
                    : ""}
                  {selectedApp.fayda_fin && (
                    <span className="block font-mono text-[11px] text-emerald-800 mt-0.5">
                      Fayda FIN: {selectedApp.fayda_fin} ({selectedApp.fayda_verification_status || "PENDING"})
                    </span>
                  )}
                </div>
                <div>
                  <strong>Education:</strong> {selectedApp.education_level} ({selectedApp.field_of_study})
                </div>
                <div>
                  <strong>Institution / GPA:</strong> {selectedApp.institution_name || "N/A"}
                  {selectedApp.graduation_year ? ` • ${selectedApp.graduation_year}` : ""}
                  {selectedApp.gpa ? ` • GPA ${selectedApp.gpa}` : ""}
                </div>
                <div>
                  <strong>Experience:</strong> {selectedApp.years_experience} years
                  {selectedApp.current_role ? ` • ${selectedApp.current_role}` : ""}
                  {selectedApp.current_employer ? ` (${selectedApp.current_employer})` : ""}
                </div>
                <div>
                  <strong>Contact &amp; Filed:</strong> {selectedApp.applicant_phone} • {selectedApp.applicant_email}
                  {selectedApp.submitted_at && (
                    <div className="mt-1">
                      <DualDateBadge date={selectedApp.submitted_at} compact />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <strong className="block mb-1 text-stone-700">Applicant Cover Statement</strong>
                <p className="rounded-2xl border border-stone-200 bg-white p-3.5 text-stone-700 leading-relaxed whitespace-pre-line">
                  {selectedApp.cover_letter}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadFile(selectedApp, "cv")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 font-bold text-[#141517] hover:bg-stone-50 cursor-pointer"
                >
                  <Download size={14} /> Download CV ({selectedApp.cv_original_name})
                </button>
                {selectedApp.credentials_stored_name && (
                  <button
                    type="button"
                    onClick={() => handleDownloadFile(selectedApp, "credentials")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    <GraduationCap size={14} /> Download Credentials
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-stone-200 pt-4">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Recruitment Stage
                  </label>
                  <select
                    value={appNextStatus}
                    onChange={(e) => setAppNextStatus(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 font-semibold"
                  >
                    {(APP_TRANSITIONS[selectedApp.status] || APP_STATUSES).map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Interview Date &amp; Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    min={getNowLocalDateTimeStr()}
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-stone-700 mb-1">
                    Interview Venue / Office Room
                  </label>
                  <input
                    type="text"
                    value={interviewLocation}
                    onChange={(e) => setInterviewLocation(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-stone-700 mb-1">
                    Committee Remarks (Shown on Public /track Page){" "}
                    {["DISQUALIFIED", "NOT_SELECTED"].includes(appNextStatus) && (
                      <span className="text-[#971A28]">* Required for Disqualification / Rejection</span>
                    )}
                  </label>
                  <textarea
                    rows={3}
                    value={reviewerRemarks}
                    onChange={(e) => setReviewerRemarks(e.target.value)}
                    placeholder="Instructions for applicant, missing document note, or interview panel instructions..."
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 font-bold text-stone-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingApp}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-5 py-2 font-bold text-white hover:bg-[#7E1420] cursor-pointer"
                >
                  {savingApp && <Loader2 size={14} className="animate-spin" />}
                  Save Screening Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Vacancy Modal */}
      {vacModalOpen && (
        <div
          onClick={() => !savingVac && setVacModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
              <h3 className="text-base font-bold text-stone-900">
                {editingVacancy ? `Edit Vacancy (${editingVacancy.vacancy_code})` : "Publish New Job Vacancy"}
              </h3>
              <button
                type="button"
                onClick={() => setVacModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveVacancy} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {vacModalError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 font-semibold">
                  {vacModalError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-stone-700 mb-1">Position Title (English) *</label>
                  <input
                    required
                    type="text"
                    value={vacForm.title}
                    onChange={(e) => setVacForm({ ...vacForm, title: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Amharic Title (አማርኛ)</label>
                  <input
                    type="text"
                    value={vacForm.titleAm}
                    onChange={(e) => setVacForm({ ...vacForm, titleAm: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Hadiyyisa Title</label>
                  <input
                    type="text"
                    value={vacForm.titleHdy}
                    onChange={(e) => setVacForm({ ...vacForm, titleHdy: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Hiring Department *</label>
                  <select
                    required
                    disabled={isOfficer}
                    value={vacForm.departmentId}
                    onChange={(e) => setVacForm({ ...vacForm, departmentId: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 disabled:bg-stone-100"
                  >
                    <option value="">Select department...</option>
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.office_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Target Woreda / City</label>
                  <select
                    value={vacForm.woredaId}
                    onChange={(e) => setVacForm({ ...vacForm, woredaId: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  >
                    <option value="">Zone-Wide / Hosaena HQ</option>
                    {woredas.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Employment Type</label>
                  <select
                    value={vacForm.employmentType}
                    onChange={(e) => setVacForm({ ...vacForm, employmentType: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  >
                    {EMP_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Status</label>
                  <select
                    value={vacForm.status}
                    onChange={(e) => setVacForm({ ...vacForm, status: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  >
                    {VACANCY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Workplace Location *</label>
                  <input
                    required
                    type="text"
                    value={vacForm.workplaceLocation}
                    onChange={(e) => setVacForm({ ...vacForm, workplaceLocation: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Application Deadline *</label>
                  <input
                    required
                    type="datetime-local"
                    min={!editingVacancy && vacForm.status === "OPEN" ? getNowLocalDateTimeStr() : undefined}
                    value={vacForm.deadlineAt}
                    onChange={(e) => setVacForm({ ...vacForm, deadlineAt: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Salary Scale</label>
                  <input
                    type="text"
                    value={vacForm.salaryScale}
                    onChange={(e) => setVacForm({ ...vacForm, salaryScale: e.target.value })}
                    placeholder="e.g., ETB 14,500 - 17,200"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Civil Service Grade</label>
                    <input
                      type="text"
                      value={vacForm.jobGrade}
                      onChange={(e) => setVacForm({ ...vacForm, jobGrade: e.target.value })}
                      placeholder="PS-XII"
                      className="w-full rounded-xl border border-stone-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Openings *</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={vacForm.openingsCount}
                      onChange={(e) => setVacForm({ ...vacForm, openingsCount: e.target.value })}
                      className="w-full rounded-xl border border-stone-300 px-3 py-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Minimum Education *</label>
                  <input
                    required
                    type="text"
                    value={vacForm.minEducation}
                    onChange={(e) => setVacForm({ ...vacForm, minEducation: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Minimum Experience *</label>
                  <input
                    required
                    type="text"
                    value={vacForm.minExperience}
                    onChange={(e) => setVacForm({ ...vacForm, minExperience: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-stone-700 mb-1">Required Skills (comma-separated)</label>
                  <input
                    type="text"
                    value={vacForm.requiredSkills}
                    onChange={(e) => setVacForm({ ...vacForm, requiredSkills: e.target.value })}
                    placeholder="e.g., AutoCAD, Contract Admin, Bilingual Reporting"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-stone-700 mb-1">Role Summary *</label>
                  <textarea
                    required
                    rows={2}
                    value={vacForm.summary}
                    onChange={(e) => setVacForm({ ...vacForm, summary: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Key Responsibilities (one per line) *</label>
                  <textarea
                    required
                    rows={4}
                    value={vacForm.responsibilities}
                    onChange={(e) => setVacForm({ ...vacForm, responsibilities: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Qualifications Checklist (one per line) *</label>
                  <textarea
                    required
                    rows={4}
                    value={vacForm.qualifications}
                    onChange={(e) => setVacForm({ ...vacForm, qualifications: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center gap-2">
                  <input
                    id="vac-featured"
                    type="checkbox"
                    checked={vacForm.isFeatured}
                    onChange={(e) => setVacForm({ ...vacForm, isFeatured: e.target.checked })}
                    className="h-4 w-4 accent-[#971A28]"
                  />
                  <label htmlFor="vac-featured" className="font-bold text-stone-700">
                    Pin as Priority Hiring Vacancy
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
                <button
                  type="button"
                  onClick={() => setVacModalOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 font-bold text-stone-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVac}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-5 py-2 font-bold text-white hover:bg-[#7E1420] cursor-pointer"
                >
                  {savingVac && <Loader2 size={14} className="animate-spin" />}
                  {editingVacancy ? "Save Changes" : "Publish Vacancy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Job Vacancy?"
        message={
          deleteTarget
            ? Number(deleteTarget.applicants_count || 0) > 0
              ? `"${deleteTarget.title}" (${deleteTarget.vacancy_code}) already has ${deleteTarget.applicants_count} submitted applicant(s). Permanent deletion is blocked for audit compliance—edit the vacancy and set its status to ARCHIVED instead.`
              : `Delete empty vacancy "${deleteTarget.title}" (${deleteTarget.vacancy_code})? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Vacancy"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteVacancy}
      />
    </div>
  );
}
