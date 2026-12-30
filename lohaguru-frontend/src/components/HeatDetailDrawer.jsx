import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { apiJson } from "../api";
import { useToast } from "./Toast";

export default function HeatDetailDrawer({ heat, onClose, onUpdated, onDeleted }) {
  const { addToast } = useToast();
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(heat?.ai_suggestion || null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showMath, setShowMath] = useState(false);

  useEffect(() => {
    setAiResult(heat?.ai_suggestion || null);
    setConfirmDelete(false);
    setShowMath(false);
  }, [heat]);

  useEffect(() => {
    if (!heat) return;
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [heat, onClose]);

  if (!heat) return null;

  const isPass = heat.status === "PASS";
  const formattedTime =
    heat.created_label ||
    (heat.created_at
      ? new Date(heat.created_at).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }) + " IST"
      : "");

  const handleOptimize = async () => {
    setAiLoading(true);
    try {
      const data = await apiJson(`/api/heats/${heat.id}/ai-optimize/`, {
        method: "POST",
        body: {},
      });
      setAiResult(data);
      addToast("ChargeMix suggestion ready.", "success");
      if (onUpdated) onUpdated({ ...heat, ai_suggestion: data });
    } catch (err) {
      addToast(err.message || "Could not generate AI suggestion.", "error");
    } finally {
      setAiLoading(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiJson(`/api/heats/${heat.id}/`, { method: "DELETE" });
      addToast(`Heat ${heat.heat_id} deleted.`, "success");
      if (onDeleted) onDeleted(heat.id);
      onClose();
    } catch (err) {
      if (err.status === 403) {
        addToast(err.message, "warning");
      } else {
        addToast(err.message || "Failed to delete heat.", "error");
      }
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-mono text-xl font-bold text-slate-900">{heat.heat_id}</h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  isPass
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {heat.status_label || (isPass ? "Pass" : "Needs addition")}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {heat.target_grade} • {heat.furnace_name} • {formattedTime}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                title="Delete Heat"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                >
                  {deleting ? "Deleting..." : "Confirm"}
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs font-medium text-slate-600 hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Close detail drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Tonnage</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {heat.tonnage} T
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Energy</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {heat.energy_kwh} kWh
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Intensity</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {heat.energy_per_ton} kWh/T
              </p>
            </div>
          </div>

          {/* Chemistry Breakdown */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Chemistry Breakdown
            </h3>
            <div className="space-y-3.5">
              {(heat.element_checks || []).map((el) => {
                const spanMax = Math.max(el.max * 1.4, el.actual * 1.15, 0.05);
                const bandLeft = Math.min((el.min / spanMax) * 100, 100);
                const bandWidth = Math.max(((el.max - el.min) / spanMax) * 100, 4);
                const pinLeft = Math.min(Math.max((el.actual / spanMax) * 100, 2), 98);

                let devText = "Within target";
                if (el.status === "LOW") devText = `Low by ${Math.abs(el.diff).toFixed(3)}%`;
                if (el.status === "HIGH") devText = `High by ${Math.abs(el.diff).toFixed(3)}%`;

                const elPass = el.status === "PASS";

                return (
                  <div
                    key={el.key}
                    className="rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{el.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {el.actual}%
                        </span>
                        <span
                          className={`font-semibold ${
                            elPass ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {devText}
                        </span>
                      </div>
                    </div>

                    {/* Range Bar with Shaded Emerald Target Band & Pin */}
                    <div className="relative mt-2.5 h-3 w-full rounded-full bg-slate-100">
                      <div
                        className="absolute top-0 bottom-0 rounded-full bg-emerald-200/80 border border-emerald-400/50"
                        style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
                      />
                      <div
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full border-2 border-white shadow ${
                          elPass ? "bg-emerald-600" : "bg-rose-600"
                        }`}
                        style={{ left: `${pinLeft}%` }}
                      />
                    </div>

                    <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
                      <span>0%</span>
                      <span>
                        Target: {el.min}% – {el.max}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Mix Suggestion Card */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">AI Mix Suggestion</h3>
              </div>

              {aiResult?.source && (
                <span className="rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                  {aiResult.source === "gemini" ? "Live Gemini" : "Rule-based fallback"}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleOptimize}
              disabled={aiLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Calculating Optimal ChargeMix...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {aiResult ? "Recalculate AI Mix Suggestion" : "Get AI Mix Suggestion"}
                </>
              )}
            </button>

            {aiLoading && (
              <div className="space-y-2 animate-pulse">
                <div className="h-4 w-3/4 rounded bg-blue-200/70" />
                <div className="h-14 w-full rounded-xl bg-blue-200/50" />
              </div>
            )}

            {!aiLoading && aiResult && (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-slate-700">{aiResult.summary}</p>

                {aiResult.additions && aiResult.additions.length > 0 ? (
                  <div className="space-y-2">
                    {aiResult.additions.map((add, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-blue-100 bg-white p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{add.material}</span>
                          <div className="flex items-center gap-2 shrink-0 font-mono">
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                              +{add.quantity_kg} kg
                            </span>
                            <span className="text-slate-600">
                              ₹{Number(add.estimated_cost_inr || 0).toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 text-slate-600">{add.reason}</p>
                        {add.calculation_breakdown && (
                          <div className="mt-2 border-t border-slate-100 pt-2">
                            <button
                              type="button"
                              onClick={() => setShowMath((prev) => !prev)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                            >
                              {showMath ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                              How was this calculated?
                            </button>

                            {showMath && (
                              <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-700 space-y-1">
                                <p>
                                  <span className="font-semibold">Melt Weight:</span>{" "}
                                  <span className="font-mono">
                                    {add.calculation_breakdown.melt_kg} kg
                                  </span>{" "}
                                  • <span className="font-semibold">Actual:</span>{" "}
                                  <span className="font-mono">
                                    {add.calculation_breakdown.actual_pct}%
                                  </span>{" "}
                                  • <span className="font-semibold">Aim:</span>{" "}
                                  <span className="font-mono">
                                    {add.calculation_breakdown.target_aim_pct}%
                                  </span>{" "}
                                  (min{" "}
                                  <span className="font-mono">
                                    {add.calculation_breakdown.target_min_pct}%
                                  </span>
                                  )
                                </p>
                                <p>
                                  <span className="font-semibold">Formula:</span>{" "}
                                  <span className="font-mono text-slate-900">
                                    {add.calculation_breakdown.formula}
                                  </span>
                                </p>
                                <p>
                                  <span className="font-semibold">
                                    {add.calculation_breakdown.rate_note}:
                                  </span>{" "}
                                  <span className="font-mono">
                                    ₹{add.calculation_breakdown.est_rate_inr_per_kg}/kg
                                  </span>{" "}
                                  • {add.calculation_breakdown.assumption_note}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    No trim additions needed—heat is within specification.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-200/70 pt-3 text-xs">
                  <span className="text-slate-600">{aiResult.expected_result}</span>
                  <span className="rounded-full bg-slate-900 px-3 py-1 font-mono font-bold text-white">
                    Total: ₹{Number(aiResult.total_estimated_cost_inr || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <Link
            to="/summary"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            View in Summary PDF / WhatsApp
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
