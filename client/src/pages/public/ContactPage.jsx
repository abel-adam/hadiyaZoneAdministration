// client/src/pages/public/ContactPage.jsx
import React, { useState, useEffect } from "react";
import { MapPin, Phone, Mail, CheckCircle2, AlertCircle } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";

const ContactPage = () => {
  const [form, setForm] = useState({
    department: "General Zone Administration",
    category: "General Inquiry",
    subject: "",
    message: "",
    contact: "",
  });
  const [offices, setOffices] = useState([]);
  const [settings, setSettings] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });

  useEffect(() => {
    let mounted = true;
    portalService
      .getHomeData()
      .then((data) => {
        if (!mounted || !data) return;
        if (data.settings) setSettings(data.settings);
        if (Array.isArray(data.offices)) setOffices(data.offices);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      setStatus({
        type: "error",
        text: "Please enter both a subject and your message.",
      });
      return;
    }

    try {
      setSubmitting(true);
      setStatus({ type: "", text: "" });
      const res = await portalService.submitFeedback(form);
      const refCode = res?.referenceCode || res?.data?.referenceCode;
      setStatus({
        type: "success",
        text: refCode
          ? `Thank you. Your inquiry has been submitted (Reference: ${refCode}).`
          : "Thank you. Your inquiry has been submitted to Hadiya Zone Administration.",
      });
      setForm({
        department: "General Zone Administration",
        category: "General Inquiry",
        subject: "",
        message: "",
        contact: "",
      });
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err?.response?.data?.message ||
          "Failed to submit feedback. Please try again later.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const contactAddress =
    settings?.contact_address ||
    "Main Administration Plaza, Hosaena, Hadiya Zone, Central Ethiopia Regional State";
  const contactPhone = settings?.contact_phone || "+251 46 555 2000";
  const secondaryPhone = settings?.secondary_phone || "+251 46 555 2101";
  const contactEmail = settings?.contact_email || "info@hadiyazone.gov.et";

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Contact & Citizen Feedback"
          subtitle="Reach Hadiya Zone Administration headquarters in Hosaena or submit an inquiry, suggestion, or service complaint."
          backgroundImage="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=80"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Official Contact Information */}
            <div className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm lg:col-span-5">
              <h2 className="mb-6 text-xl font-extrabold text-[#141517]">
                Official Contact Information
              </h2>
              <div className="space-y-6 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin
                    size={18}
                    className="mt-0.5 shrink-0 text-[#CF8E16]"
                  />
                  <div>
                    <div className="font-bold text-[#141517]">
                      Headquarters Address
                    </div>
                    <p className="mt-1 text-gray-600">{contactAddress}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone size={18} className="mt-0.5 shrink-0 text-[#CF8E16]" />
                  <div>
                    <div className="font-bold text-[#141517]">Telephone</div>
                    <p className="mt-1 text-gray-600">
                      {contactPhone}
                      {secondaryPhone ? ` / ${secondaryPhone}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail size={18} className="mt-0.5 shrink-0 text-[#CF8E16]" />
                  <div>
                    <div className="font-bold text-[#141517]">
                      Official Email
                    </div>
                    <p className="mt-1 text-gray-600">{contactEmail}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Citizen Feedback Form */}
            <div className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm lg:col-span-7">
              <h2 className="mb-6 text-xl font-extrabold text-[#141517]">
                Submit Citizen Inquiry or Feedback
              </h2>

              {status.text && (
                <div
                  className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                    status.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {status.type === "success" ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <AlertCircle size={18} />
                  )}
                  <span>{status.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                      Target Department
                    </label>
                    <select
                      name="department"
                      value={form.department}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#E5A124] focus:outline-none"
                    >
                      <option value="General Zone Administration">
                        General Zone Administration
                      </option>
                      {offices.length > 0 ? (
                        offices.map((off) => (
                          <option
                            key={off.id}
                            value={off.office_name || off.name}
                          >
                            {off.office_name || off.name}
                          </option>
                        ))
                      ) : (
                        <>
                          <option>Agriculture & Natural Resources</option>
                          <option>Trade & Market Development</option>
                          <option>Education Department</option>
                          <option>Health Department</option>
                          <option>Revenues Authority</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                      Feedback Category
                    </label>
                    <select
                      name="category"
                      value={form.category}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#E5A124] focus:outline-none"
                    >
                      <option>General Inquiry</option>
                      <option>Service Suggestion</option>
                      <option>Service Complaint</option>
                      <option>Document Request</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                    Subject
                  </label>
                  <input
                    type="text"
                    name="subject"
                    value={form.subject}
                    onChange={handleChange}
                    placeholder="Brief summary of your inquiry or feedback"
                    required
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#E5A124] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                    Message
                  </label>
                  <textarea
                    name="message"
                    rows={5}
                    value={form.message}
                    onChange={handleChange}
                    placeholder="Write your full message here..."
                    required
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#E5A124] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                    Phone or Email (Optional — only if you want a direct reply)
                  </label>
                  <input
                    type="text"
                    name="contact"
                    value={form.contact}
                    onChange={handleChange}
                    placeholder="Optional phone or email"
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-[#E5A124] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#18191C] px-6 py-3 text-sm font-semibold text-[#E5A124] transition hover:bg-[#23252A] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Feedback"}
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

export default ContactPage;
