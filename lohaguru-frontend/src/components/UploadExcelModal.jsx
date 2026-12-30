import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { apiBlob, apiUpload } from "../api";
import { useToast } from "./Toast";

const REQUIRED_COLUMNS = [
  "heat_id",
  "furnace_name",
  "target_grade",
  "carbon_pct",
  "silicon_pct",
  "manganese_pct",
  "sulphur_pct",
  "phosphorus_pct",
  "energy_kwh",
  "tonnage",
];

export default function UploadExcelModal({ open, onClose, onUploaded }) {
  const { addToast } = useToast();
  const inputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingSample, setDownloadingSample] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  if (!open) return null;

  const handleFilePick = (file) => {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith(".xlsx") && !name.endsWith(".csv")) {
      setError("Unsupported file type. Please choose a .xlsx or .csv file.");
      return;
    }
    setError("");
    setResult(null);
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFilePick(e.dataTransfer.files[0]);
    }
  };

  const handleDownloadSample = async () => {
    setDownloadingSample(true);
    try {
      const { blob, filename } = await apiBlob("/api/heats/sample-excel/");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "lohaguru_sample_heats.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast(err.message || "Failed to download sample template.", "error");
    } finally {
      setDownloadingSample(false);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError("Please select an .xlsx or .csv file first.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await apiUpload("/api/heats/upload-excel/", formData);
      setResult(res);
      addToast(
        `Upload complete: ${res.created} created, ${res.skipped} skipped.`,
        res.errors?.length ? "warning" : "success"
      );
      if (res.created > 0 && onUploaded) {
        onUploaded();
      }
    } catch (err) {
      setError(err.message || "Failed to process uploaded file.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Upload Heat Sheet</h2>
              <p className="text-xs text-slate-500">Import .xlsx or .csv spectrometer logs</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
              dragActive
                ? "border-blue-500 bg-blue-50/70"
                : "border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-slate-50"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <Upload className="mx-auto h-8 w-8 text-blue-600" />
            <p className="mt-2.5 text-sm font-semibold text-slate-800">
              {selectedFile ? selectedFile.name : "Drag & drop your .xlsx or .csv file here"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB • Click to choose another file`
                : "or click to browse from your computer (max 5 MB)"}
            </p>
          </div>

          {/* Required Columns + Sample Template */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Required Column Headers
              </span>
              <button
                type="button"
                onClick={handleDownloadSample}
                disabled={downloadingSample}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {downloadingSample ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download Sample Template (.xlsx)
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {REQUIRED_COLUMNS.map((col) => (
                <code
                  key={col}
                  className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                >
                  {col}
                </code>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Result Summary Banner */}
          {result && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  Created <span className="font-mono">{result.created}</span> • Skipped{" "}
                  <span className="font-mono">{result.skipped}</span> duplicates •{" "}
                  <span className="font-mono">{result.errors?.length || 0}</span> errors
                </span>
              </div>

              {result.errors && result.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-rose-200 bg-white p-2.5 space-y-1 text-xs text-rose-700">
                  {result.errors.map((errItem, idx) => (
                    <div key={idx}>
                      <span className="font-mono font-semibold">Row {errItem.row}:</span>{" "}
                      {errItem.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload &amp; Validate
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
