import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  RotateCw,
  Search,
  Sparkles,
} from "lucide-react";
import { apiBlob, apiJson } from "../api";
import { useToast } from "../components/Toast";
import LogHeatModal from "../components/LogHeatModal";
import UploadExcelModal from "../components/UploadExcelModal";
import HeatDetailDrawer from "../components/HeatDetailDrawer";

export default function HeatsPage() {
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [heats, setHeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [furnaceFilter, setFurnaceFilter] = useState("ALL");

  const [logOpen, setLogOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedHeat, setSelectedHeat] = useState(null);
  const [downloadingSample, setDownloadingSample] = useState(false);

  const loadHeats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiJson("/api/heats/");
      setHeats(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load heat batches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHeats();
  }, [loadHeats]);

  // Handle ?action=new | ?action=upload | ?heat=<id>
  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "new") setLogOpen(true);
    if (action === "upload") setUploadOpen(true);

    const heatParam = searchParams.get("heat");
    if (heatParam && heats.length > 0) {
      const match = heats.find((h) => String(h.id) === String(heatParam));
      if (match) setSelectedHeat(match);
    }
  }, [searchParams, heats]);

  const clearParam = (key) => {
    const next = new URLSearchParams(searchParams);
    next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const furnaces = useMemo(() => {
    const unique = Array.from(new Set(heats.map((h) => h.furnace_name).filter(Boolean)));
    return unique.sort();
  }, [heats]);

  const filteredHeats = useMemo(() => {
    return heats.filter((h) => {
      if (statusFilter !== "ALL" && h.status !== statusFilter) return false;
      if (furnaceFilter !== "ALL" && h.furnace_name !== furnaceFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit =
          h.heat_id.toLowerCase().includes(q) ||
          h.target_grade.toLowerCase().includes(q) ||
          h.furnace_name.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [heats, statusFilter, furnaceFilter, search]);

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
      addToast(err.message || "Failed to download sample Excel.", "error");
    } finally {
      setDownloadingSample(false);
    }
  };

  const isOutOfRange = (heat, elementKey) => {
    const check = (heat.element_checks || []).find((c) => c.key === elementKey);
    return check ? check.status !== "PASS" : false;
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setFurnaceFilter("ALL");
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search + Filters */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Heat ID, grade, furnace..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { key: "ALL", label: "All" },
                { key: "PASS", label: "PASS" },
                { key: "NEEDS_ADDITION", label: "NEEDS ADDITION" },
              ].map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setStatusFilter(chip.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    statusFilter === chip.key
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <select
              value={furnaceFilter}
              onChange={(e) => setFurnaceFilter(e.target.value)}
              aria-label="Filter by furnace"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Furnaces</option>
              {furnaces.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSample}
              disabled={downloadingSample}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              {downloadingSample ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 text-slate-500" />
              )}
              Sample Excel
            </button>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Upload Excel / CSV
            </button>

            <button
              type="button"
              onClick={() => setLogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Log Heat
            </button>
          </div>
        </div>
      </div>

      {/* Table Card */}
      {loading ? (
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadHeats}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[68vh]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 whitespace-nowrap">Heat ID</th>
                  <th className="px-3 py-3">Grade</th>
                  <th className="px-3 py-3">Furnace</th>
                  <th className="px-3 py-3" title="C = Carbon">
                    C%
                  </th>
                  <th className="px-3 py-3" title="Si = Silicon">
                    Si%
                  </th>
                  <th className="px-3 py-3" title="Mn = Manganese">
                    Mn%
                  </th>
                  <th className="px-3 py-3" title="S = Sulphur">
                    S%
                  </th>
                  <th className="px-3 py-3" title="P = Phosphorus">
                    P%
                  </th>
                  <th className="px-3 py-3">Energy</th>
                  <th className="px-3 py-3">Logged (IST)</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHeats.map((h) => {
                  const isPass = h.status === "PASS";
                  const renderEl = (key, val) => {
                    const flagged = isOutOfRange(h, key);
                    return (
                      <span className="inline-flex items-center gap-1.5 font-mono text-slate-800">
                        {flagged && (
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                        )}
                        {val ?? "-"}%
                      </span>
                    );
                  };

                  return (
                    <tr
                      key={h.id}
                      onClick={() => setSelectedHeat(h)}
                      className="hover:bg-blue-50/40 transition cursor-pointer"
                    >
                      <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {h.heat_id}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {h.target_grade}
                      </td>
                      <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                        {h.furnace_name}
                      </td>
                      <td className="px-3 py-3">{renderEl("carbon_pct", h.reading?.carbon_pct)}</td>
                      <td className="px-3 py-3">
                        {renderEl("silicon_pct", h.reading?.silicon_pct)}
                      </td>
                      <td className="px-3 py-3">
                        {renderEl("manganese_pct", h.reading?.manganese_pct)}
                      </td>
                      <td className="px-3 py-3">
                        {renderEl("sulphur_pct", h.reading?.sulphur_pct)}
                      </td>
                      <td className="px-3 py-3">
                        {renderEl("phosphorus_pct", h.reading?.phosphorus_pct)}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-700 whitespace-nowrap">
                        {h.energy_per_ton} <span className="text-xs text-slate-400">kWh/T</span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {h.created_label ||
                          new Date(h.created_at).toLocaleString("en-IN", {
                            timeZone: "Asia/Kolkata",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }) + " IST"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            isPass
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {h.status_label || (isPass ? "Pass" : "Needs addition")}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedHeat(h);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredHeats.length === 0 && (
                  <tr>
                    <td colSpan={12} className="px-6 py-12 text-center">
                      <p className="text-sm font-medium text-slate-700">
                        No heat batches match your current filters.
                      </p>
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-3 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals & Drawer */}
      <LogHeatModal
        open={logOpen}
        onClose={() => {
          setLogOpen(false);
          clearParam("action");
        }}
        onCreated={() => loadHeats()}
      />

      <UploadExcelModal
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          clearParam("action");
        }}
        onUploaded={() => loadHeats()}
      />

      <HeatDetailDrawer
        heat={selectedHeat}
        onClose={() => {
          setSelectedHeat(null);
          clearParam("heat");
        }}
        onUpdated={(updated) => {
          setSelectedHeat(updated);
          setHeats((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        }}
        onDeleted={(deletedId) => {
          setHeats((prev) => prev.filter((item) => item.id !== deletedId));
        }}
      />
    </div>
  );
}
