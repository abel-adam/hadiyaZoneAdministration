// client/src/pages/public/VacanciesPage.jsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Briefcase,
  Search,
  MapPin,
  Building2,
  Clock,
  Users,
  GraduationCap,
  Award,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  X,
  Upload,
  FileText,
  AlertCircle,
  Loader2,
  CalendarClock,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Banknote,
  Share2,
  Check,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import QrConfirmationSlip from "../../components/common/QrConfirmationSlip";
import { portalService } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { saveRecentTicket } from "../../utils/recentTickets";

const EMPLOYMENT_TYPES = [
  { id: "ALL", label: "All Types" },
  { id: "FULL_TIME", label: "Full-Time" },
  { id: "CONTRACT", label: "Contract" },
  { id: "TEMPORARY", label: "Temporary" },
  { id: "INTERNSHIP", label: "Fellowship / Internship" },
];

const EMP_BADGE = {
  FULL_TIME: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CONTRACT: "bg-amber-50 text-amber-800 border-amber-200",
  TEMPORARY: "bg-sky-50 text-sky-800 border-sky-200",
  INTERNSHIP: "bg-purple-50 text-purple-800 border-purple-200",
};

function formatEmploymentType(val) {
  switch (val) {
    case "FULL_TIME":
      return "Full-Time";
    case "CONTRACT":
      return "Contract";
    case "TEMPORARY":
      return "Temporary";
    case "INTERNSHIP":
      return "Fellowship / Intern";
    default:
      return val || "Full-Time";
  }
}

function getDeadlineCountdown(deadlineAt) {
  if (!deadlineAt) return { label: "Open", expired: false };
  const diff = new Date(deadlineAt).getTime() - Date.now();
  if (Number.isNaN(diff)) return { label: "Open", expired: false };
  if (diff <= 0) return { label: "Closed", expired: true };
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return { label: `${days}d ${hours}h left`, expired: false };
  return { label: `${Math.max(1, hours)}h left`, expired: false };
}

function parseBulletLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

const INITIAL_APP_FORM = {
  applicantName: "",
  applicantEmail: "",
  applicantPhone: "",
  gender: "PREFER_NOT_TO_SAY",
  woredaId: "",
  nationalOrKebeleId: "",
  educationLevel: "Bachelor's Degree (BSc / BA)",
  fieldOfStudy: "",
  institutionName: "",
  graduationYear: "2024",
  gpa: "",
  yearsExperience: "2",
  currentEmployer: "",
  currentRole: "",
  coverLetter: "",
  portfolioOrLinkedin: "",
  acceptedDeclaration: false,
};

export default function VacanciesPage() {
  const { apiLang, t } = useLanguage();
  const { slug: routeSlug } = useParams();
  const [searchParams] = useSearchParams();
  const deepLinkJob = routeSlug || searchParams.get("job") || "";

  const [vacancies, setVacancies] = useState([]);
  const [offices, setOffices] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [empFilter, setEmpFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [woredaFilter, setWoredaFilter] = useState("ALL");
  const [includeClosed, setIncludeClosed] = useState(false);

  // Detail & Online Application Modal State
  const [selectedVacancy, setSelectedVacancy] = useState(null);
  const [applyVacancy, setApplyVacancy] = useState(null);
  const [applyStep, setApplyStep] = useState(1);
  const [form, setForm] = useState(INITIAL_APP_FORM);
  const [cvFile, setCvFile] = useState(null);
  const [credentialsFile, setCredentialsFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");
  const [receiptSlip, setReceiptSlip] = useState(null);

  const cvInputRef = useRef(null);
  const credInputRef = useRef(null);

  const loadVacancies = async (lang, closedFlag) => {
    setLoading(true);
    setError("");
    try {
      const [vacData, offData, worData] = await Promise.allSettled([
        portalService.getVacancies({
          lang,
          includeClosed: closedFlag ? "true" : "false",
        }),
        portalService.getOffices(),
        portalService.getWoredas(),
      ]);
      const vacList =
        vacData.status === "fulfilled" && Array.isArray(vacData.value)
          ? vacData.value
          : [];
      setVacancies(vacList);
      if (offData.status === "fulfilled" && Array.isArray(offData.value)) {
        setOffices(offData.value);
      }
      if (worData.status === "fulfilled" && Array.isArray(worData.value)) {
        setWoredas(worData.value);
      }
      if (vacData.status === "rejected") {
        setError("Unable to load official job openings right now.");
      }
      if (deepLinkJob && vacList.length > 0) {
        const match = vacList.find(
          (v) =>
            String(v.slug) === deepLinkJob ||
            String(v.vacancy_code) === deepLinkJob ||
            String(v.id) === deepLinkJob,
        );
        if (match) setSelectedVacancy(match);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVacancies(apiLang, includeClosed);
  }, [apiLang, includeClosed]);

  const filteredVacancies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vacancies.filter((v) => {
      if (empFilter !== "ALL" && v.employment_type !== empFilter) return false;
      if (deptFilter !== "ALL" && String(v.department_id) !== deptFilter) return false;
      if (woredaFilter !== "ALL" && String(v.woreda_id || "") !== woredaFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(v.title || "").toLowerCase().includes(q) ||
        String(v.vacancy_code || "").toLowerCase().includes(q) ||
        String(v.department_name || "").toLowerCase().includes(q) ||
        String(v.required_skills || "").toLowerCase().includes(q) ||
        String(v.summary || "").toLowerCase().includes(q)
      );
    });
  }, [vacancies, searchQuery, empFilter, deptFilter, woredaFilter]);

  const openPositionsTotal = useMemo(
    () =>
      vacancies
        .filter((v) => v.status === "OPEN" && !v.is_expired)
        .reduce((acc, v) => acc + Number(v.openings_count || 1), 0),
    [vacancies],
  );

  const activeHiringDepts = useMemo(
    () => new Set(vacancies.map((v) => v.department_id)).size,
    [vacancies],
  );

  const handleCopyVacancyLink = (vac) => {
    const url = `${window.location.origin}/vacancies/${encodeURIComponent(vac.slug || vac.vacancy_code || vac.id)}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(String(vac.id));
    setTimeout(() => setCopiedId(""), 2200);
  };

  const startOnlineApplication = (vac) => {
    setSelectedVacancy(null);
    setApplyVacancy(vac);
    setApplyStep(1);
    setForm(INITIAL_APP_FORM);
    setCvFile(null);
    setCredentialsFile(null);
    setModalError("");
    if (cvInputRef.current) cvInputRef.current.value = "";
    if (credInputRef.current) credInputRef.current.value = "";
  };

  const validateStepAndAdvance = (next) => {
    setModalError("");
    if (applyStep === 1 && next > 1) {
      if (!form.applicantName.trim() || !form.applicantEmail.trim() || !form.applicantPhone.trim()) {
        setModalError("Please fill in your full name, email address, and mobile phone number.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(form.applicantEmail.trim())) {
        setModalError("Please enter a valid email address (e.g., applicant@domain.com).");
        return;
      }
    }
    if (applyStep === 2 && next > 2) {
      if (!form.educationLevel.trim() || !form.fieldOfStudy.trim() || form.coverLetter.trim().length < 20) {
        setModalError("Education level, field of study, and a cover statement (at least 20 characters) are required.");
        return;
      }
    }
    setApplyStep(next);
  };

  const handleApplicationSubmit = async (e) => {
    e.preventDefault();
    if (!applyVacancy) return;
    setModalError("");

    if (!cvFile) {
      setModalError("Please upload your CV / Resume file (PDF or DOCX).");
      return;
    }
    if (!form.acceptedDeclaration) {
      setModalError("Please confirm the accuracy declaration before submitting your application.");
      return;
    }

    const fd = new FormData();
    fd.append("vacancyId", String(applyVacancy.id));
    fd.append("applicantName", form.applicantName.trim());
    fd.append("applicantEmail", form.applicantEmail.trim());
    fd.append("applicantPhone", form.applicantPhone.trim());
    fd.append("gender", form.gender);
    if (form.woredaId) fd.append("woredaId", form.woredaId);
    if (form.nationalOrKebeleId.trim()) fd.append("nationalOrKebeleId", form.nationalOrKebeleId.trim());
    fd.append("educationLevel", form.educationLevel.trim());
    fd.append("fieldOfStudy", form.fieldOfStudy.trim());
    if (form.institutionName.trim()) fd.append("institutionName", form.institutionName.trim());
    if (form.graduationYear) fd.append("graduationYear", form.graduationYear);
    if (form.gpa.trim()) fd.append("gpa", form.gpa.trim());
    fd.append("yearsExperience", form.yearsExperience || "0");
    if (form.currentEmployer.trim()) fd.append("currentEmployer", form.currentEmployer.trim());
    if (form.currentRole.trim()) fd.append("currentRole", form.currentRole.trim());
    fd.append("coverLetter", form.coverLetter.trim());
    if (form.portfolioOrLinkedin.trim()) fd.append("portfolioOrLinkedin", form.portfolioOrLinkedin.trim());
    fd.append("cv", cvFile);
    if (credentialsFile) fd.append("credentials", credentialsFile);

    setSubmitting(true);
    try {
      const res = await portalService.submitVacancyApplication(fd);
      const data = res?.data || {};
      const vacLabel = `${data.vacancyTitle || applyVacancy.title} (${data.vacancyCode || applyVacancy.vacancy_code})`;
      const deptLabel = data.departmentName || applyVacancy.department_name;
      saveRecentTicket({
        referenceCode: data.referenceCode,
        recordType: "VACANCY_APPLICATION",
        title: vacLabel,
        department: deptLabel,
      });
      setApplyVacancy(null);
      setReceiptSlip({
        referenceCode: data.referenceCode,
        qrVerificationHash: data.qrVerificationHash,
        serviceTitle: vacLabel,
        officeName: deptLabel,
        applicantName: data.applicantName || form.applicantName.trim(),
        status: "SUBMITTED",
      });
      loadVacancies(apiLang, includeClosed);
    } catch (err) {
      setModalError(
        err?.response?.data?.message ||
          "Unable to submit your application right now. Please verify your uploaded files and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={t("vacanciesHeroTitle", "Careers & Open Vacancies")}
          subtitle={t(
            "vacanciesHeroSub",
            "Explore official civil service openings, engineering roles, and graduate fellowships across Hadiya Zone Administration and apply 100% online.",
          )}
          backgroundImage="/images/hosaena-hero-plaza.jpg"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6 space-y-8">
          {/* Live Recruitment Telemetry Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#971A28]">
                <Briefcase size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Open Positions
                </p>
                <p className="text-2xl font-black text-[#141517]">
                  {openPositionsTotal}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                <Building2 size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Hiring Departments
                </p>
                <p className="text-2xl font-black text-[#141517]">
                  {activeHiringDepts}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <ShieldCheck size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Application Mode
                </p>
                <p className="text-sm font-extrabold text-[#141517]">
                  100% Online &amp; QR Tracked
                </p>
              </div>
            </div>

            <Link
              to="/track"
              className="group rounded-2xl border border-[#181B20] bg-[#181B20] p-5 text-white shadow-xs flex items-center justify-between gap-3 transition hover:bg-[#23272F]"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#E5A124]">
                  Already Applied?
                </p>
                <p className="mt-0.5 text-sm font-extrabold">
                  Track Status (HZ-JOB-...)
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#E5A124] transition group-hover:translate-x-0.5">
                <ArrowRight size={17} />
              </span>
            </Link>
          </div>

          {/* Search & Multi-Facet Filter Bar */}
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="relative lg:col-span-5">
                <Search
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search role title, HZ-VAC code, skills, or department..."
                  className="w-full rounded-2xl border border-stone-200 bg-[#FAF8F5] py-3 pl-11 pr-4 text-sm text-[#141517] focus:border-[#971A28] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by department"
                className="lg:col-span-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] px-4 py-3 text-sm font-medium text-[#141517] focus:border-[#971A28] focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Sector Departments</option>
                {offices.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    {o.office_name}
                  </option>
                ))}
              </select>

              <select
                value={woredaFilter}
                onChange={(e) => setWoredaFilter(e.target.value)}
                aria-label="Filter by woreda"
                className="lg:col-span-2 rounded-2xl border border-stone-200 bg-[#FAF8F5] px-4 py-3 text-sm font-medium text-[#141517] focus:border-[#971A28] focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Locations</option>
                {woredas.map((w) => (
                  <option key={w.id} value={String(w.id)}>
                    {w.name}
                  </option>
                ))}
              </select>

              <label className="lg:col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-3 text-xs font-bold text-stone-700 cursor-pointer hover:bg-stone-100">
                <input
                  type="checkbox"
                  checked={includeClosed}
                  onChange={(e) => setIncludeClosed(e.target.checked)}
                  className="h-4 w-4 accent-[#971A28]"
                />
                <span>Show Closed</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {EMPLOYMENT_TYPES.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setEmpFilter(type.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                      empFilter === type.id
                        ? "bg-[#181B20] text-[#E5A124]"
                        : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold text-stone-500">
                Showing {filteredVacancies.length} career posting
                {filteredVacancies.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-3xl bg-stone-200" />
              ))}
            </div>
          ) : filteredVacancies.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center space-y-3">
              <Briefcase size={34} className="mx-auto text-stone-300" />
              <h3 className="text-lg font-bold text-[#141517]">
                No matching job vacancies found
              </h3>
              <p className="text-sm text-stone-500 max-w-md mx-auto">
                Try clearing your search or location filters, or turn on "Show Closed" to inspect recent civil service announcements.
              </p>
            </div>
          ) : (
            <StaggerContainer
              key={`${empFilter}-${deptFilter}-${woredaFilter}-${apiLang}`}
              className="grid grid-cols-1 gap-6 lg:grid-cols-2"
            >
              {filteredVacancies.map((vac) => {
                const countdown = getDeadlineCountdown(vac.deadline_at);
                const isOpen = vac.status === "OPEN" && !countdown.expired;
                const skills = String(vac.required_skills || "")
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 4);

                return (
                  <StaggerItem
                    key={vac.id}
                    className={`group relative flex flex-col justify-between rounded-3xl border bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                      vac.is_featured
                        ? "border-amber-300 ring-1 ring-amber-200/70"
                        : "border-stone-200"
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Header Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#181B20] px-3 py-1 font-mono text-[11px] font-bold text-[#E5A124]">
                            {vac.vacancy_code}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              EMP_BADGE[vac.employment_type] ||
                              "bg-stone-100 text-stone-700 border-stone-200"
                            }`}
                          >
                            {formatEmploymentType(vac.employment_type)}
                          </span>
                          {vac.is_featured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              <Sparkles size={11} /> Priority Hiring
                            </span>
                          )}
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                            isOpen
                              ? "bg-rose-50 text-[#971A28] border border-rose-200"
                              : "bg-stone-100 text-stone-600 border border-stone-200"
                          }`}
                        >
                          <CalendarClock size={12} />
                          <span>{countdown.label}</span>
                        </span>
                      </div>

                      {/* Title & Dept */}
                      <div>
                        <h3 className="text-xl font-black text-[#141517] leading-snug group-hover:text-[#971A28] transition">
                          {vac.title}
                        </h3>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <Building2 size={14} className="text-[#971A28]" />
                            {vac.department_name}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin size={14} className="text-[#CF8E16]" />
                            {vac.workplace_location}
                          </span>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-stone-600 line-clamp-2">
                        {vac.summary}
                      </p>

                      {/* Key Requirements Micro-Grid */}
                      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-stone-100 bg-[#FAF8F5] p-3.5 text-xs sm:grid-cols-2">
                        <div className="flex items-start gap-2">
                          <GraduationCap size={15} className="mt-0.5 shrink-0 text-[#971A28]" />
                          <div>
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                              Education
                            </span>
                            <span className="font-semibold text-[#141517] line-clamp-1">
                              {vac.min_education}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <Clock size={15} className="mt-0.5 shrink-0 text-[#CF8E16]" />
                          <div>
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                              Experience
                            </span>
                            <span className="font-semibold text-[#141517] line-clamp-1">
                              {vac.min_experience}
                            </span>
                          </div>
                        </div>
                        {vac.salary_scale && (
                          <div className="flex items-start gap-2 sm:col-span-2 border-t border-stone-200/70 pt-2 mt-0.5">
                            <Banknote size={15} className="mt-0.5 shrink-0 text-emerald-700" />
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-1.5">
                                Compensation:
                              </span>
                              <span className="font-bold text-emerald-900">
                                {vac.salary_scale}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                      <div className="flex items-center gap-3 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1 font-bold text-[#141517]">
                          <Users size={14} className="text-[#971A28]" />
                          {vac.openings_count || 1} Opening
                          {Number(vac.openings_count || 1) > 1 ? "s" : ""}
                        </span>
                        <span>•</span>
                        <span>{vac.applicants_count || 0} Applied</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyVacancyLink(vac)}
                          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                          title="Copy direct vacancy link"
                        >
                          {copiedId === String(vac.id) ? (
                            <>
                              <Check size={13} className="text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Share2 size={13} />
                              <span>Share</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedVacancy(vac)}
                          className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-[#141517] transition hover:bg-stone-50 cursor-pointer"
                        >
                          View Details
                        </button>
                        {isOpen ? (
                          <button
                            type="button"
                            onClick={() => startOnlineApplication(vac)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#7E1420] cursor-pointer"
                          >
                            <span>Apply Online</span>
                            <ArrowRight size={14} />
                          </button>
                        ) : (
                          <span className="rounded-xl bg-stone-200 px-3.5 py-2 text-xs font-bold text-stone-600">
                            Closed
                          </span>
                        )}
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}
        </section>

        {/* Full Job Description Detail Modal */}
        {selectedVacancy && (
          <div
            onClick={() => setSelectedVacancy(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 bg-[#181B20] px-6 py-5 text-white">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#E5A124] px-2.5 py-0.5 font-mono text-[11px] font-black text-[#141517]">
                      {selectedVacancy.vacancy_code}
                    </span>
                    <span className="text-xs font-bold text-stone-300">
                      {formatEmploymentType(selectedVacancy.employment_type)}
                    </span>
                    {selectedVacancy.job_grade && (
                      <span className="text-xs text-amber-300">
                        • {selectedVacancy.job_grade}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-xl font-black text-white sm:text-2xl">
                    {selectedVacancy.title}
                  </h2>
                  <p className="mt-1 text-xs text-stone-300">
                    {selectedVacancy.department_name} — {selectedVacancy.workplace_location}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedVacancy(null)}
                  className="rounded-xl p-1.5 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  aria-label="Close job details"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-stone-700">
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 sm:grid-cols-3 text-xs">
                  <div>
                    <span className="block font-bold uppercase text-stone-400">
                      Compensation
                    </span>
                    <span className="font-bold text-emerald-900">
                      {selectedVacancy.salary_scale || "Civil Service Scale"}
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase text-stone-400">
                      Openings &amp; Applicants
                    </span>
                    <span className="font-bold text-[#141517]">
                      {selectedVacancy.openings_count || 1} Slot(s) •{" "}
                      {selectedVacancy.applicants_count || 0} Applied
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase text-stone-400">
                      Closing Deadline
                    </span>
                    <span className="font-bold text-[#971A28]">
                      {new Date(selectedVacancy.deadline_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#141517] mb-2">
                    Role Overview
                  </h3>
                  <p className="leading-relaxed">{selectedVacancy.summary}</p>
                </div>

                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#141517] mb-2">
                    Key Duties &amp; Responsibilities
                  </h3>
                  <ul className="space-y-2">
                    {parseBulletLines(selectedVacancy.responsibilities).map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#971A28]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#141517] mb-2">
                    Required Qualifications &amp; Eligibility
                  </h3>
                  <ul className="space-y-2">
                    {parseBulletLines(selectedVacancy.qualifications).map((item, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <Award size={16} className="mt-0.5 shrink-0 text-[#CF8E16]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {selectedVacancy.benefits && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
                    <strong className="block mb-1 uppercase tracking-wider">
                      Benefits &amp; Allowance Package
                    </strong>
                    {selectedVacancy.benefits}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setSelectedVacancy(null)}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                >
                  Close
                </button>
                {selectedVacancy.status === "OPEN" && !selectedVacancy.is_expired && (
                  <button
                    type="button"
                    onClick={() => startOnlineApplication(selectedVacancy)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#971A28] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#7E1420] cursor-pointer"
                  >
                    <span>Start Online Application</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3-Step Guided Online Job Application Modal */}
        {applyVacancy && (
          <div
            onClick={() => !submitting && setApplyVacancy(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
            >
              {/* Modal Top Bar */}
              <div className="bg-[#181B20] px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#E5A124]">
                      Online Civil Service Application • {applyVacancy.vacancy_code}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-white">
                      {applyVacancy.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setApplyVacancy(null)}
                    className="rounded-xl p-1.5 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* 3-Step Indicator */}
                <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-bold">
                  {[
                    { num: 1, label: "1. Personal Info" },
                    { num: 2, label: "2. Education & Exp" },
                    { num: 3, label: "3. CV & Submit" },
                  ].map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        if (s.num < applyStep) setApplyStep(s.num);
                      }}
                      className={`rounded-xl py-2 px-2 text-center transition ${
                        applyStep === s.num
                          ? "bg-[#971A28] text-white"
                          : applyStep > s.num
                            ? "bg-emerald-500/20 text-emerald-300 cursor-pointer"
                            : "bg-white/5 text-stone-400"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleApplicationSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {modalError && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                      <AlertCircle size={16} className="mt-0.5 shrink-0" />
                      <span>{modalError}</span>
                    </div>
                  )}

                  {applyStep === 1 && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Full Legal Name <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.applicantName}
                          onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                          placeholder="e.g., Eng. Abebe Tadesse Lombiso"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Email Address <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={form.applicantEmail}
                          onChange={(e) => setForm({ ...form, applicantEmail: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Mobile Phone <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={form.applicantPhone}
                          onChange={(e) => setForm({ ...form, applicantPhone: e.target.value })}
                          placeholder="+251 91 ..."
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Gender
                        </label>
                        <select
                          value={form.gender}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        >
                          <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                          <option value="FEMALE">Female (Affirmative Action Eligible)</option>
                          <option value="MALE">Male</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Woreda / City of Residence
                        </label>
                        <select
                          value={form.woredaId}
                          onChange={(e) => setForm({ ...form, woredaId: e.target.value })}
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        >
                          <option value="">Outside Hadiya Zone / Not Specified</option>
                          {woredas.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          National Fayda ID / Kebele ID Number (Optional)
                        </label>
                        <input
                          type="text"
                          value={form.nationalOrKebeleId}
                          onChange={(e) =>
                            setForm({ ...form, nationalOrKebeleId: e.target.value })
                          }
                          placeholder="e.g., FIN-4821-..."
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {applyStep === 2 && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Highest Education Level <span className="text-[#971A28]">*</span>
                        </label>
                        <select
                          value={form.educationLevel}
                          onChange={(e) =>
                            setForm({ ...form, educationLevel: e.target.value })
                          }
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        >
                          <option>PhD / Doctorate</option>
                          <option>Master&apos;s Degree (MSc / MA)</option>
                          <option>Bachelor&apos;s Degree (BSc / BA)</option>
                          <option>TVET Level IV / Diploma</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Field of Study <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.fieldOfStudy}
                          onChange={(e) => setForm({ ...form, fieldOfStudy: e.target.value })}
                          placeholder="e.g., Civil Engineering / Software Engineering"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          University / College
                        </label>
                        <input
                          type="text"
                          value={form.institutionName}
                          onChange={(e) =>
                            setForm({ ...form, institutionName: e.target.value })
                          }
                          placeholder="e.g., Wachemo University"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Grad Year
                          </label>
                          <input
                            type="number"
                            min="1975"
                            max="2030"
                            value={form.graduationYear}
                            onChange={(e) =>
                              setForm({ ...form, graduationYear: e.target.value })
                            }
                            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            CGPA
                          </label>
                          <input
                            type="text"
                            value={form.gpa}
                            onChange={(e) => setForm({ ...form, gpa: e.target.value })}
                            placeholder="e.g., 3.65"
                            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Relevant Experience (Years)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="50"
                          value={form.yearsExperience}
                          onChange={(e) =>
                            setForm({ ...form, yearsExperience: e.target.value })
                          }
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Current / Latest Role &amp; Organization
                        </label>
                        <input
                          type="text"
                          value={form.currentEmployer}
                          onChange={(e) =>
                            setForm({ ...form, currentEmployer: e.target.value })
                          }
                          placeholder="e.g., Roads Authority — Site Engineer"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Cover Letter / Statement of Suitability{" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={form.coverLetter}
                          onChange={(e) => setForm({ ...form, coverLetter: e.target.value })}
                          placeholder="Summarize why your education, field achievements, and public service ethics fit this Hadiya Zone role (min. 20 characters)..."
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          LinkedIn / Portfolio URL (Optional)
                        </label>
                        <input
                          type="url"
                          value={form.portfolioOrLinkedin}
                          onChange={(e) =>
                            setForm({ ...form, portfolioOrLinkedin: e.target.value })
                          }
                          placeholder="https://linkedin.com/in/..."
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {applyStep === 3 && (
                    <div className="space-y-4">
                      {/* Applicant Review Summary */}
                      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs space-y-1.5">
                        <p className="font-extrabold uppercase tracking-wider text-stone-500">
                          Applicant Profile Summary
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-stone-700">
                          <span><strong>Name:</strong> {form.applicantName}</span>
                          <span><strong>Phone:</strong> {form.applicantPhone}</span>
                          <span><strong>Email:</strong> {form.applicantEmail}</span>
                          <span>
                            <strong>Qualification:</strong> {form.educationLevel} ({form.fieldOfStudy})
                          </span>
                        </div>
                      </div>

                      {/* CV Upload Box */}
                      <div className="rounded-2xl border-2 border-dashed border-stone-300 bg-[#FAF8F5] p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-[#971A28]">
                              <FileText size={20} />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-[#141517]">
                                Curriculum Vitae (CV / Resume){" "}
                                <span className="text-[#971A28]">*</span>
                              </p>
                              <p className="text-xs text-stone-500">
                                Accepted: PDF or DOCX up to 8 MB
                              </p>
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#181B20] px-4 py-2 text-xs font-bold text-[#E5A124] hover:bg-black cursor-pointer">
                            <Upload size={14} />
                            <span>{cvFile ? "Change CV" : "Upload CV"}</span>
                            <input
                              ref={cvInputRef}
                              type="file"
                              accept=".pdf,.docx"
                              className="hidden"
                              onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                            />
                          </label>
                        </div>
                        {cvFile && (
                          <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-3.5 py-2 text-xs border border-emerald-200">
                            <span className="font-semibold text-emerald-800 truncate">
                              {cvFile.name} ({Math.max(1, Math.round(cvFile.size / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setCvFile(null);
                                if (cvInputRef.current) cvInputRef.current.value = "";
                              }}
                              className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Credentials Optional Upload Box */}
                      <div className="rounded-2xl border border-stone-200 bg-white p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                              <GraduationCap size={20} />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-[#141517]">
                                Degree, Transcript &amp; Experience Letters (Optional)
                              </p>
                              <p className="text-xs text-stone-500">
                                Combined PDF or scanned JPG/PNG up to 8 MB
                              </p>
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-[#141517] hover:bg-stone-50 cursor-pointer">
                            <Upload size={14} />
                            <span>{credentialsFile ? "Replace File" : "Attach File"}</span>
                            <input
                              ref={credInputRef}
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              className="hidden"
                              onChange={(e) => setCredentialsFile(e.target.files?.[0] || null)}
                            />
                          </label>
                        </div>
                        {credentialsFile && (
                          <div className="mt-3 flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-2 text-xs border border-stone-200">
                            <span className="font-semibold text-stone-800 truncate">
                              {credentialsFile.name} ({Math.max(1, Math.round(credentialsFile.size / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setCredentialsFile(null);
                                if (credInputRef.current) credInputRef.current.value = "";
                              }}
                              className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      <label className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.acceptedDeclaration}
                          onChange={(e) =>
                            setForm({ ...form, acceptedDeclaration: e.target.checked })
                          }
                          className="mt-0.5 h-4 w-4 accent-[#971A28]"
                        />
                        <span>
                          I certify that all personal, academic, and work history information submitted is true and accurate. I understand false statements disqualify my candidacy under Hadiya Zone Civil Service regulations.
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Modal Sticky Footer */}
                <div className="flex items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-6 py-4">
                  {applyStep > 1 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => validateStepAndAdvance(applyStep - 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      <ChevronLeft size={15} />
                      <span>Back</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setApplyVacancy(null)}
                      className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}

                  {applyStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => validateStepAndAdvance(applyStep + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#E5A124] hover:bg-black cursor-pointer"
                    >
                      <span>Continue</span>
                      <ChevronRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#971A28] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#7E1420] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting && <Loader2 size={15} className="animate-spin" />}
                      <span>{submitting ? "Submitting Application..." : "Submit Official Application"}</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Digital QR Confirmation Receipt */}
        {receiptSlip && (
          <QrConfirmationSlip slip={receiptSlip} onClose={() => setReceiptSlip(null)} />
        )}
      </div>
    </PageTransition>
  );
}
