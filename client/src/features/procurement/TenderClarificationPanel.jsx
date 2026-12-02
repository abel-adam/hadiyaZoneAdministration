import React, { useState } from "react";
import { MessageSquare, Send, Loader2, CheckCircle2 } from "lucide-react";
import { portalService } from "../../services/portalService";

export default function TenderClarificationPanel({ tenderId, clarifications = [] }) {
  const [companyName, setCompanyName] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedMsg, setSubmittedMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmittedMsg("");
    if (questionText.trim().length < 10) {
      setError("Please enter a clear technical or procedural question (at least 10 characters).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await portalService.submitTenderClarification(tenderId, {
        companyName: companyName.trim() || undefined,
        questionText: questionText.trim(),
      });
      setSubmittedMsg(
        res?.message ||
          "Clarification logged cleanly. Official Procurement Committee answers will appear publicly here once published.",
      );
      setQuestionText("");
    } catch (err) {
      setError(
        err?.response?.data?.message || "Unable to submit clarification request right now.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
        <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[#141517]">
          <MessageSquare size={14} className="text-[#971A28]" />
          <span>Public Tender Clarifications &amp; Addenda ({clarifications.length})</span>
        </span>
      </div>

      {clarifications.length === 0 ? (
        <p className="text-stone-500">
          No published clarification Q&amp;As yet for this tender. Submit a question below for the Procurement Committee.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
          {clarifications.map((cl) => (
            <div key={cl.id} className="rounded-xl border border-stone-200 bg-white p-3 space-y-1.5">
              <div className="font-bold text-stone-800">
                Q ({cl.company_name || "Prospective Bidder"}):{" "}
                <span className="font-normal text-stone-700">{cl.question_text}</span>
              </div>
              {cl.answer_text && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-emerald-950">
                  <strong className="text-emerald-800">Official Answer:</strong> {cl.answer_text}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5 border-t border-stone-200 pt-3">
        <p className="font-bold text-stone-700">Ask a Tender Clarification Question</p>
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-rose-700 font-semibold">
            {error}
          </p>
        )}
        {submittedMsg && (
          <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-800 font-semibold">
            <CheckCircle2 size={13} className="shrink-0" />
            <span>{submittedMsg}</span>
          </p>
        )}
        <input
          type="text"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder="Vendor / Company Name (optional)"
          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#971A28] focus:outline-none"
        />
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Request technical spec, BoQ unit, or delivery schedule clarification..."
            className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#971A28] focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#181B20] px-4 py-2 font-bold text-[#E5A124] hover:bg-black disabled:opacity-60 cursor-pointer"
          >
            {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            <span>Ask Committee</span>
          </button>
        </div>
      </form>
    </div>
  );
}
