import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCw,
  Save,
  Send,
} from "lucide-react";
import { apiBlob, apiJson } from "../api";
import { useToast } from "../components/Toast";
import PdfPreviewModal from "../components/PdfPreviewModal";

const SCOPES = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "all", label: "All Heats" },
];

function renderWhatsAppFormatted(text) {
  if (!text) return null;
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, pIdx) => {
          if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
            return (
              <strong key={pIdx} className="font-bold text-slate-900">
                {part.slice(1, -1)}
              </strong>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

function StatusBadge({ status, label }) {
  if (status === "SENT") {
    return (
      <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        {label || "Sent"}
      </span>
    );
  }
  if (status === "MOCKED") {
    return (
      <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
        {label || "Mocked (Dry-run)"}
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
      {label || "Failed"}
    </span>
  );
}

export default function SummaryPage() {
  const { addToast } = useToast();

  const [scope, setScope] = useState("today");
  const [preview, setPreview] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [sendResult, setSendResult] = useState(null);
  const [expandedLogIds, setExpandedLogIds] = useState({});

  const loadPreview = useCallback(async (targetScope) => {
    setLoading(true);
    setError("");
    try {
      const data = await apiJson(`/api/summary/preview/?scope=${targetScope}`);
      setPreview(data);
    } catch (err) {
      setError(err.message || "Unable to load summary preview.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    try {
      const data = await apiJson("/api/whatsapp/logs/");
      setLogs(Array.isArray(data) ? data : []);
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    loadPreview(scope);
  }, [scope, loadPreview]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const { blob, filename } = await apiBlob(`/api/summary/pdf/?scope=${scope}&download=1`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || `lohaguru_summary_${scope}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addToast("Summary PDF downloaded.", "success");
    } catch (err) {
      addToast(err.message || "Failed to download Summary PDF.", "error");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSavePhone = async (e) => {
    e.preventDefault();
    setSavingPhone(true);
    try {
      const res = await apiJson("/api/whatsapp/settings/", {
        method: "PATCH",
        body: { whatsapp_number: phoneNumber.trim() },
      });
      setPhoneNumber(res.whatsapp_number || "");
      addToast("Factory WhatsApp number saved.", "success");
    } catch (err) {
      addToast(err.message || "Invalid WhatsApp number.", "error");
    } finally {
      setSavingPhone(false);
    }
  };

  const handleSendWhatsApp = async () => {
    const isDryRun = preview?.whatsapp_mode === "wa_me_dry_run";
    if (!phoneNumber.trim() && !isDryRun) {
      addToast("Enter a recipient WhatsApp number first (e.g. +919876543210).", "warning");
      return;
    }
    setSendingWhatsApp(true);
    setSendResult(null);
    try {
      const res = await apiJson("/api/whatsapp/send-summary/", {
        method: "POST",
        body: { scope, recipient_number: phoneNumber.trim() },
      });
      setSendResult(res);
      if (res.status === "SENT") {
        addToast("WhatsApp summary sent!", "success");
      } else if (res.status === "MOCKED") {
        addToast("Drafted in dry-run (Mocked) mode.", "warning");
      } else {
        addToast(res.provider_note || "WhatsApp delivery failed.", "error");
      }
      loadLogs();
    } catch (err) {
      addToast(err.message || "Could not send WhatsApp summary.", "error");
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const handleCopySummary = () => {
    const text = preview?.whatsapp_text || "";
    if (!text) return;
    navigator.clipboard?.writeText(text);
    addToast("Summary copied to clipboard.", "success");
  };

  const waMeHref = (() => {
    const encoded = encodeURIComponent(preview?.whatsapp_text || "");
    const digits = phoneNumber.replace(/\D/g, "");
    return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  })();

  const toggleLogExpand = (id) => {
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Scope Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          Review your foundry summary, download the clean Summary PDF, and send that exact summary
          on WhatsApp.
        </p>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {SCOPES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setScope(item.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                scope === item.key
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading Skeleton or Error Banner */}
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="lg:col-span-6 h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-9 w-9 text-rose-500" />
          <p className="mt-2 text-sm font-semibold text-slate-900">{error}</p>
          <button
            type="button"
            onClick={() => loadPreview(scope)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Compact 4-Stat KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {scope === "today" ? "Heats Today" : "Total Heats"}
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                {preview?.total_heats ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Selected period ({preview?.total_heats ?? 0} of{" "}
                {preview?.all_factory_heats_count ?? preview?.total_heats ?? 0} total)
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Passed
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700">
                {preview?.pass_count ?? 0}
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  ({preview?.pass_rate_pct ?? 0}%)
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Needs Addition
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-rose-700">
                {preview?.needs_addition_count ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg kWh / Ton
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                {preview?.avg_energy_kwh_per_ton ?? 0}
              </p>
            </div>
          </div>

          {preview?.total_heats === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-3.5 text-sm text-blue-900">
              <span>No heats logged for this period yet.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScope("7d")}
                  className="rounded-lg border border-blue-300 bg-white px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  Switch to Last 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => setScope("all")}
                  className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Switch to All Heats
                </button>
              </div>
            </div>
          )}

          {/* 2-Column Main Workspace */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Summary PDF & Flagged Heats */}
            <div className="lg:col-span-6 self-start rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-blue-600" />
                      <h2 className="text-base font-bold text-slate-900">
                        {preview?.label || "Summary Report"}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{preview?.date_range}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-600">
                    {preview?.pass_rate_pct ?? 0}% Pass
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${Math.min(preview?.pass_rate_pct || 0, 100)}%` }}
                  />
                </div>

                {/* Flagged Heats */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Flagged Heats &amp; Suggested Fixes
                  </h3>

                  {preview?.flagged_heats?.length > 0 ? (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {preview.flagged_heats.map((item) => (
                        <div
                          key={item.heat_id}
                          className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-slate-900">
                              {item.heat_id}
                            </span>
                            <span className="text-slate-600">
                              {item.target_grade} • {item.furnace_name}
                            </span>
                          </div>
                          <p className="mt-1 text-rose-800">{item.issue_summary}</p>
                          <span className="mt-2 inline-block rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-medium text-blue-700">
                            Suggested Fix: {item.suggested_fix}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : preview?.total_heats > 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      All batches are within target spec.
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No flagged heats in this period.</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPdfModalOpen(true)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  Preview Summary PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition cursor-pointer"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Download Summary PDF
                </button>
              </div>
            </div>

            {/* Right: Send This Exact Summary on WhatsApp */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Send This Exact Summary on WhatsApp
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => loadPreview(scope)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh
                </button>
              </div>

              {/* Authentic WhatsApp Bubble Preview */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="flex items-center justify-between bg-[#075E54] px-4 py-2.5 text-white">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">LohaGuru Bot</span>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                  </div>
                  <span className="text-[11px] text-emerald-100">WhatsApp Preview</span>
                </div>

                <div className="bg-[#EFEAE2] p-4">
                  <div className="max-w-md rounded-xl rounded-tl-none bg-white p-3.5 text-xs leading-relaxed text-slate-800 shadow-xs">
                    <div>{renderWhatsAppFormatted(preview?.whatsapp_text)}</div>
                    <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-slate-400">
                      <span>Now</span>
                      <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Enter Number & Send */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Enter Number &amp; Send
                </p>

                <form onSubmit={handleSavePhone} className="flex gap-2">
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+919876543210"
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingPhone}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    {savingPhone ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Save
                  </button>
                </form>

                <p className="text-[11px] text-slate-500">
                  Include country code, e.g., <span className="font-mono">+91</span>. Use a phone
                  number, not a WhatsApp username.
                </p>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={waMeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open in WhatsApp
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                    Copy Summary
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  disabled={sendingWhatsApp}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 transition cursor-pointer"
                >
                  {sendingWhatsApp ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Logging Summary...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      {preview?.whatsapp_mode === "wa_me_dry_run"
                        ? "Log Drafted Summary (Dry-run)"
                        : "Send via Twilio Sandbox"}
                    </>
                  )}
                </button>

                {sendResult && (
                  <div
                    className={`rounded-xl border p-3 text-xs leading-relaxed ${
                      sendResult.status === "SENT"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : sendResult.status === "MOCKED"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    }`}
                  >
                    <span className="font-mono font-bold mr-1.5">
                      [{sendResult.status_label || sendResult.status}]
                    </span>
                    {sendResult.provider_note}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Card: Sent Summary History Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">Sent Summary History</h2>
              <p className="text-xs text-slate-500">Latest 50 WhatsApp summary dispatches</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Sent At</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Summary Text</th>
                    <th className="px-4 py-3">Note</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => {
                    const expanded = Boolean(expandedLogIds[log.id]);
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                        <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {new Date(log.sent_at).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-700 uppercase">
                          {log.scope}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-900 whitespace-nowrap">
                          {log.recipient_number}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-700 max-w-xs">
                          <div
                            onClick={() => toggleLogExpand(log.id)}
                            className={`cursor-pointer ${
                              expanded ? "whitespace-pre-line" : "line-clamp-2"
                            }`}
                            title="Click to expand or collapse"
                          >
                            {log.summary_text}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 max-w-xs">
                          {log.provider_note || "-"}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <StatusBadge status={log.status} label={log.status_label} />
                        </td>
                      </tr>
                    );
                  })}

                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                        No WhatsApp summaries sent yet. Use the panel above to send your first
                        report.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <PdfPreviewModal
        open={pdfModalOpen}
        scope={scope}
        onClose={() => setPdfModalOpen(false)}
      />
    </div>
  );
}
