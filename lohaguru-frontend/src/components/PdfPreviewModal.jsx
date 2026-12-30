import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RotateCw,
  X,
} from "lucide-react";
import { apiBlob } from "../api";
import { useToast } from "./Toast";

const SCOPE_LABELS = {
  today: "Today",
  "7d": "Last 7 Days",
  all: "All Heats",
};

export default function PdfPreviewModal({ open, scope, onClose }) {
  const { addToast } = useToast();
  const [blobUrl, setBlobUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const activeUrlRef = useRef("");

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = "";
    }
  }, []);

  const loadPdf = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError("");
    revokeActiveUrl();
    setBlobUrl("");

    try {
      const { blob } = await apiBlob(`/api/summary/pdf/?scope=${scope}&download=0`);
      const nextUrl = URL.createObjectURL(blob);
      activeUrlRef.current = nextUrl;
      setBlobUrl(nextUrl);
    } catch (err) {
      setError(err.message || "Unable to load PDF preview.");
    } finally {
      setLoading(false);
    }
  }, [open, scope, revokeActiveUrl]);

  useEffect(() => {
    if (open) {
      loadPdf();
    } else {
      revokeActiveUrl();
      setBlobUrl("");
    }
    return () => {
      revokeActiveUrl();
    };
  }, [open, scope, loadPdf, revokeActiveUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownload = async () => {
    setDownloading(true);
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
      addToast(err.message || "Failed to download PDF.", "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 flex flex-col max-w-4xl w-full h-[85vh] rounded-2xl border border-slate-700 bg-white shadow-2xl overflow-hidden">
        {/* Navy Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-blue-400" />
            <h2 className="text-sm font-bold">LohaGuru Summary PDF</h2>
            <span className="rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-200">
              {SCOPE_LABELS[scope] || scope}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in New Tab
              </a>
            )}

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Close PDF preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 bg-slate-100 relative">
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-slate-600">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <p className="text-sm font-medium">Rendering Summary PDF...</p>
            </div>
          )}

          {!loading && error && (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <AlertTriangle className="h-10 w-10 text-rose-500" />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                Could not display PDF preview
              </p>
              <p className="mt-1 text-xs text-slate-600 max-w-md">{error}</p>
              <button
                type="button"
                onClick={loadPdf}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          {!loading && !error && blobUrl && (
            <iframe
              src={blobUrl}
              title="LohaGuru Summary PDF Preview"
              className="h-full w-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  );
}
