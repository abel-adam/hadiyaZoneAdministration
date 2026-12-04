import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "/api" : "http://localhost:5000/api");

function getCookieValue(name) {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  const parts = String(document.cookie || "").split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return "";
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: true,
});

apiClient.interceptors.request.use(
  (config) => {
    const method = String(config.method || "get").toUpperCase();
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrf = getCookieValue("hadiya_csrf_token");
      if (csrf) {
        config.headers["X-CSRF-Token"] = csrf;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      sessionStorage.removeItem("hadiya_admin_user");
      window.dispatchEvent(new Event("hadiya:auth-expired"));
    }
    return Promise.reject(error);
  },
);

export function getMediaUrl(filePath) {
  if (!filePath) return "";
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    return filePath;
  }
  const serverOrigin = API_BASE_URL.replace(/\/api\/?$/, "");
  if (filePath.startsWith("/")) {
    return `${serverOrigin}${filePath}`;
  }
  return `${serverOrigin}/${filePath}`;
}

export const portalApi = {
  // Authentication
  login: (email, password) =>
    apiClient.post("/auth/login", { email, password }),
  logout: () => apiClient.post("/auth/logout"),
  forgotPassword: (payload) =>
    apiClient.post("/auth/forgot-password", payload),
  getCurrentUser: () => apiClient.get("/auth/me"),
  updateProfile: (payload) => apiClient.put("/auth/profile", payload),

  // Public helpers consumed inside admin or shared flows
  getHomeData: (lang) =>
    apiClient.get("/public/home", { params: lang ? { lang } : {} }),
  getPublicContentBySlug: (slug, lang) =>
    apiClient.get(`/public/contents/${slug}`, { params: lang ? { lang } : {} }),
  globalSearch: (q, lang) =>
    apiClient.get("/public/search", { params: { q, ...(lang ? { lang } : {}) } }),
  submitServiceRequest: (formData) =>
    apiClient.post("/public/service-requests", formData),
  verifiedTrackLookup: (payload) => apiClient.post("/public/track/lookup", payload),
  submitVacancyApplication: (formData) =>
    apiClient.post("/public/vacancies/apply", formData),
  submitTenderClarification: (tenderId, payload) =>
    apiClient.post(`/public/tenders/${tenderId}/clarifications`, payload),
  submitBidProposal: (formData) =>
    apiClient.post("/public/tenders/submit", formData),

  // Categories
  getCategories: (type) =>
    apiClient.get("/admin/categories", { params: type ? { type } : {} }),

  // Media Library
  getMediaLibrary: (params) => apiClient.get("/admin/media", { params }),
  uploadImage: (formData) => apiClient.post("/admin/media/image", formData),
  uploadDocument: (formData) => apiClient.post("/admin/media/document", formData),
  toggleMediaGalleryVisibility: (id, isPublicGallery) =>
    apiClient.patch(`/admin/media/${id}/gallery-visibility`, { isPublicGallery }),
  deleteMedia: (id) => apiClient.delete(`/admin/media/${id}`),

  // Content & Approval Workflow
  getAdminContents: (params) => apiClient.get("/admin/contents", { params }),
  createContent: (payload) => apiClient.post("/admin/contents", payload),
  updateContent: (id, payload) =>
    apiClient.put(`/admin/contents/${id}`, payload),
  deleteContent: (id) => apiClient.delete(`/admin/contents/${id}`),
  getReviews: () => apiClient.get("/admin/reviews"),
  getContentReviews: (contentId) =>
    apiClient.get(`/admin/contents/${contentId}/reviews`),
  submitReviewDecision: (contentId, decision, comment) =>
    apiClient.post(`/admin/reviews/${contentId}/decision`, {
      decision,
      comment,
    }),

  // Government Sector Offices
  getOffices: () => apiClient.get("/admin/offices"),
  createOffice: (payload) => apiClient.post("/admin/offices", payload),
  updateOffice: (id, payload) => apiClient.put(`/admin/offices/${id}`, payload),

  // Woredas Directory
  getAdminWoredas: () => apiClient.get("/admin/woredas"),
  createWoreda: (payload) => apiClient.post("/admin/woredas", payload),
  updateWoreda: (id, payload) => apiClient.put(`/admin/woredas/${id}`, payload),

  // Department E-Service Requests, Appointments & SLA Scorecard
  getAdminOverviewStats: () => apiClient.get("/admin/overview-stats"),
  getWoredaSlaScorecard: () => apiClient.get("/admin/sla/scorecard"),
  acknowledgeSlaEscalation: (id) =>
    apiClient.patch(`/admin/sla/escalations/${id}/acknowledge`),
  getAdminServiceRequests: (params) =>
    apiClient.get("/admin/service-requests", { params }),
  updateServiceRequestStatus: (id, payload) =>
    apiClient.patch(`/admin/service-requests/${id}/status`, payload),
  reassignServiceRequestDepartment: (id, departmentId) =>
    apiClient.patch(`/admin/service-requests/${id}/reassign`, { departmentId }),
  downloadServiceAttachment: (requestId, attachmentId) =>
    apiClient.get(
      `/admin/service-requests/${requestId}/attachments/${attachmentId}`,
      { responseType: "blob" },
    ),
  getAdminAppointments: (params) =>
    apiClient.get("/admin/appointments", { params }),
  getAdminAppointmentSlots: (departmentId, date) =>
    apiClient.get("/admin/appointments/slots", { params: { departmentId, date } }),
  assignAdminAppointment: (payload) =>
    apiClient.post("/admin/appointments", payload),
  updateAppointmentStatus: (id, payload) =>
    apiClient.patch(`/admin/appointments/${id}/status`, payload),
  postAppointmentResponse: (id, payload) =>
    apiClient.post(`/admin/appointments/${id}/responses`, payload),
  getOfficeScheduleSettings: (departmentId) =>
    apiClient.get("/admin/appointments/schedule-settings", {
      params: departmentId ? { departmentId } : {},
    }),
  upsertOfficeSlotConfig: (payload) =>
    apiClient.put("/admin/appointments/slot-configs", payload),
  createOfficeHolidayBlock: (payload) =>
    apiClient.post("/admin/appointments/holidays", payload),
  deleteOfficeHolidayBlock: (id) =>
    apiClient.delete(`/admin/appointments/holidays/${id}`),

  // Users, Roles & Password Resets
  getUsers: (params) => apiClient.get("/admin/users", { params }),
  createUser: (payload) => apiClient.post("/admin/users", payload),
  updateUser: (id, payload) => apiClient.put(`/admin/users/${id}`, payload),
  deleteUser: (id) => apiClient.delete(`/admin/users/${id}`),
  bulkDeleteUsers: (ids) => apiClient.post("/admin/users/bulk-delete", { ids }),
  getRolesAndPermissions: () => apiClient.get("/admin/roles"),
  updateRolePermissions: (roleId, permissionIds) =>
    apiClient.put(`/admin/roles/${roleId}/permissions`, { permissionIds }),
  getPasswordResetRequests: () => apiClient.get("/admin/password-resets"),
  resolvePasswordResetRequest: (id, payload) =>
    apiClient.patch(`/admin/password-resets/${id}`, payload),

  // Citizen Feedback & System Audit Logs
  getFeedbackList: (params) => apiClient.get("/admin/feedback", { params }),
  updateFeedbackStatus: (id, status) =>
    apiClient.put(`/admin/feedback/${id}`, { status }),
  postFeedbackResponse: (id, payload) =>
    apiClient.post(`/admin/feedback/${id}/responses`, payload),
  reassignFeedbackDepartment: (id, departmentId) =>
    apiClient.patch(`/admin/feedback/${id}/reassign`, { departmentId }),
  getAuditLogs: (params) => apiClient.get("/admin/audit-logs", { params }),

  // Careers, Vacancies & Recruitment (`SUPER_ADMIN` + `DEPARTMENT_OFFICER`)
  getAdminVacancies: (params) => apiClient.get("/admin/vacancies", { params }),
  createAdminVacancy: (payload) => apiClient.post("/admin/vacancies", payload),
  updateAdminVacancy: (id, payload) =>
    apiClient.put(`/admin/vacancies/${id}`, payload),
  deleteAdminVacancy: (id) => apiClient.delete(`/admin/vacancies/${id}`),
  getAdminVacancyApplications: (params) =>
    apiClient.get("/admin/vacancies/applications", { params }),
  updateVacancyApplicationStatus: (id, payload) =>
    apiClient.patch(`/admin/vacancies/applications/${id}/status`, payload),
  downloadVacancyAttachment: (applicationId, kind) =>
    apiClient.get(`/admin/vacancies/applications/${applicationId}/files/${kind}`, {
      responseType: "blob",
    }),

  // Online E-Procurement Bid Evaluation (`SUPER_ADMIN` + `DEPARTMENT_OFFICER`)
  getAdminBidSubmissions: (params) =>
    apiClient.get("/admin/tenders/submissions", { params }),
  openTenderBids: (tenderId) =>
    apiClient.post(`/admin/tenders/${tenderId}/open-bids`),
  answerTenderClarification: (id, payload) =>
    apiClient.patch(`/admin/tenders/clarifications/${id}`, payload),
  updateBidSubmissionStatus: (id, payload) =>
    apiClient.patch(`/admin/tenders/submissions/${id}/status`, payload),
  downloadBidAttachment: (submissionId, kind) =>
    apiClient.get(`/admin/tenders/submissions/${submissionId}/files/${kind}`, {
      responseType: "blob",
    }),

  // Portal Settings
  getPortalSettings: () => apiClient.get("/admin/settings"),
  updatePortalSettings: (payload) => apiClient.put("/admin/settings", payload),
  uploadSettingsImage: (formData) =>
    apiClient.post("/admin/settings/upload-image", formData),
  addHeroImages: (mediaIds) =>
    apiClient.post("/admin/settings/hero-images", { mediaIds }),
  deleteHeroImage: (mediaId) =>
    apiClient.delete(`/admin/settings/hero-images/${mediaId}`),

  // About Page Sections (Admin-managed & Multilingual)
  getAdminAboutSections: () => apiClient.get("/admin/about"),
  createAboutSection: (payload) => apiClient.post("/admin/about", payload),
  updateAboutSection: (id, payload) => apiClient.put(`/admin/about/${id}`, payload),
  deleteAboutSection: (id) => apiClient.delete(`/admin/about/${id}`),
  uploadAboutImage: (formData) =>
    apiClient.post("/admin/about/upload-image", formData),
};

export default apiClient;
