import axios from "axios";

// API configuration
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const getMediaUrl = (path) => {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("blob:") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  const base = API_BASE_URL.replace(/\/api\/?$/, "");
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
};

const TOKEN_KEY = "hadiya_admin_token";

// Create centralized Axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: "application/json",
  },
});

// Attach authentication token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Centralized response error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
    }

    return Promise.reject(error);
  },
);

// API service methods
export const portalApi = {
  // Authentication
  login: (email, password) => api.post("/auth/login", { email, password }),
  changePassword: (payload) => api.put("/auth/change-password", payload),

  // Public website
  getHomeData: () => api.get("/public/home"),

  getPublicContents: (type, category) =>
    api.get("/public/contents", {
      params: { type, category },
    }),

  getPublicContentBySlug: (slug) =>
    api.get(`/public/contents/${encodeURIComponent(slug)}`),

  getPublicInitiatives: (category) =>
    api.get("/public/contents", {
      params: { type: "INITIATIVE", category },
    }),

  getInitiativeBySlug: (slug) =>
    api.get(`/public/contents/${encodeURIComponent(slug)}`),

  getPublicOffices: () => api.get("/public/offices"),

  submitCitizenFeedback: (payload) => api.post("/public/feedback", payload),

  // Media management (Axios automatically handles multipart/form-data boundaries)
  getMediaLibrary: (params) => api.get("/admin/media", { params }),

  uploadImage: (formData) => api.post("/admin/media/image", formData),

  uploadDocument: (formData) => api.post("/admin/media/document", formData),

  deleteMedia: (id) => api.delete(`/admin/media/${id}`),

  // Categories
  getCategories: (type) =>
    api.get("/admin/categories", { params: type ? { type } : {} }),

  // Content management
  getAdminContents: (params) => api.get("/admin/contents", { params }),

  createContent: (payload) => api.post("/admin/contents", payload),

  updateContent: (id, payload) => api.put(`/admin/contents/${id}`, payload),

  deleteContent: (id) => api.delete(`/admin/contents/${id}`),

  // Content review and approval
  submitReviewDecision: (contentId, decision, comment) =>
    api.post(`/admin/reviews/${contentId}/decision`, {
      decision,
      comment,
    }),

  // Government offices
  getOffices: (params) => api.get("/admin/offices", { params }),

  createOffice: (payload) => api.post("/admin/offices", payload),

  updateOffice: (id, payload) => api.put(`/admin/offices/${id}`, payload),

  deleteOffice: (id) => api.delete(`/admin/offices/${id}`),

  // User management
  getUsers: (params) => api.get("/admin/users", { params }),

  createUser: (payload) => api.post("/admin/users", payload),

  updateUser: (id, payload) => api.put(`/admin/users/${id}`, payload),

  // Feedback management
  getFeedbackList: (params) => api.get("/admin/feedback", { params }),

  updateFeedbackStatus: (id, status) =>
    api.put(`/admin/feedback/${id}`, { status }),

  // Audit logs and settings
  getAuditLogs: (params) => api.get("/admin/audit-logs", { params }),

  getPortalSettings: () => api.get("/admin/settings"),

  updatePortalSettings: (payload) => api.put("/admin/settings", payload),
};

export default api;
