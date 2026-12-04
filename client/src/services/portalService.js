import { apiClient, getMediaUrl } from "./api";

export const getUploadsUrl = getMediaUrl;

function unwrapData(res, fallback = []) {
  return res?.data?.data ?? fallback;
}

export const portalService = {
  async getHomeData(lang = "en") {
    const res = await apiClient.get("/public/home", { params: { lang } });
    return unwrapData(res, {});
  },

  async getAboutSections(lang = "en") {
    const res = await apiClient.get("/public/about", { params: { lang } });
    return unwrapData(res, []);
  },

  async getNews(category, lang = "en") {
    const res = await apiClient.get("/public/news", {
      params: { ...(category && category !== "All" ? { category } : {}), lang },
    });
    return unwrapData(res, []);
  },

  async getAnnouncements(kind, lang = "en") {
    const res = await apiClient.get("/public/announcements", {
      params: { ...(kind && kind !== "ALL" ? { kind } : {}), lang },
    });
    return unwrapData(res, []);
  },

  async getEvents(lang = "en") {
    const res = await apiClient.get("/public/events", { params: { lang } });
    return unwrapData(res, []);
  },

  async getServices(category, lang = "en", woredaId = null) {
    const res = await apiClient.get("/public/services", {
      params: {
        ...(category && category !== "All" ? { category } : {}),
        ...(woredaId ? { woredaId } : {}),
        lang,
      },
    });
    return unwrapData(res, []);
  },

  async getTourism(lang = "en") {
    const res = await apiClient.get("/public/tourism", { params: { lang } });
    return unwrapData(res, []);
  },

  async getDocuments(category, lang = "en") {
    const res = await apiClient.get("/public/documents", {
      params: { ...(category && category !== "All" ? { category } : {}), lang },
    });
    return unwrapData(res, []);
  },

  async getInitiatives(lang = "en", woredaId = null) {
    const res = await apiClient.get("/public/initiatives", {
      params: { ...(woredaId ? { woredaId } : {}), lang },
    });
    return unwrapData(res, []);
  },

  async getPublicContentBySlug(slug, lang = "en") {
    const res = await apiClient.get(`/public/contents/${slug}`, {
      params: { lang },
    });
    return unwrapData(res, null);
  },

  async getGallery() {
    const res = await apiClient.get("/public/gallery");
    return unwrapData(res, []);
  },

  async getOffices() {
    const res = await apiClient.get("/public/offices");
    return unwrapData(res, []);
  },

  async getWoredas() {
    const res = await apiClient.get("/public/woredas");
    return unwrapData(res, []);
  },

  async getWoredaBySlug(slug) {
    const res = await apiClient.get(`/public/woredas/${slug}`);
    return unwrapData(res, null);
  },

  async globalSearch(query, lang = "en") {
    const res = await apiClient.get("/public/search", {
      params: { q: query, lang },
    });
    return unwrapData(res, []);
  },

  async submitFeedback(payload) {
    const res = await apiClient.post("/public/feedback", payload);
    return res.data;
  },

  async submitServiceRequest(formData) {
    const res = await apiClient.post("/public/service-requests", formData);
    return res.data;
  },

  async cancelAppointment(code, payload) {
    const res = await apiClient.post(
      `/public/appointments/${encodeURIComponent(code)}/cancel`,
      payload,
    );
    return res.data;
  },

  async trackTicket(code) {
    const res = await apiClient.get(`/public/track/${encodeURIComponent(code)}`);
    return res.data;
  },

  async verifiedTrackLookup(payload) {
    const res = await apiClient.post("/public/track/lookup", payload);
    return res.data;
  },

  async recoverTickets(payload) {
    const res = await apiClient.post("/public/track/recover", payload);
    return res.data;
  },

  async verifyDocument(code) {
    const res = await apiClient.get(`/public/verify/${encodeURIComponent(code)}`);
    return res.data;
  },

  async getVerifiedDocuments() {
    const res = await apiClient.get("/public/verify");
    return unwrapData(res, []);
  },

  async getVacancies(params = {}) {
    const res = await apiClient.get("/public/vacancies", { params });
    return unwrapData(res, []);
  },

  async getVacancyBySlug(slug, lang = "en") {
    const res = await apiClient.get(`/public/vacancies/${encodeURIComponent(slug)}`, {
      params: { lang },
    });
    return unwrapData(res, null);
  },

  async submitVacancyApplication(formData) {
    const res = await apiClient.post("/public/vacancies/apply", formData);
    return res.data;
  },

  async getTenders(params = {}) {
    const res = await apiClient.get("/public/tenders", { params });
    return unwrapData(res, []);
  },

  async getTenderAwards() {
    const res = await apiClient.get("/public/tenders/awards");
    return unwrapData(res, []);
  },

  async getTenderBySlug(slug, lang = "en") {
    const res = await apiClient.get(`/public/tenders/${encodeURIComponent(slug)}`, {
      params: { lang },
    });
    return unwrapData(res, null);
  },

  async submitTenderClarification(tenderId, payload) {
    const res = await apiClient.post(`/public/tenders/${tenderId}/clarifications`, payload);
    return res.data;
  },

  async submitBidProposal(formData) {
    const res = await apiClient.post("/public/tenders/submit", formData);
    return res.data;
  },
};

export default portalService;
