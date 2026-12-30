import React, { useEffect, useState } from "react";
import { AlertCircle, Flame, Loader2, X } from "lucide-react";
import { apiJson } from "../api";
import { useToast } from "./Toast";

const DEFAULT_GRADES = ["SG Iron 400/15", "SG Iron 500/7", "Mild Steel Grade A"];

const READING_FIELDS = [
  { key: "carbon_pct", label: "Carbon (C) %", step: "0.01" },
  { key: "silicon_pct", label: "Silicon (Si) %", step: "0.01" },
  { key: "manganese_pct", label: "Manganese (Mn) %", step: "0.01" },
  { key: "sulphur_pct", label: "Sulphur (S) %", step: "0.001" },
  { key: "phosphorus_pct", label: "Phosphorus (P) %", step: "0.001" },
];

export default function LogHeatModal({ open, onClose, onCreated }) {
  const { addToast } = useToast();
  const [gradesMap, setGradesMap] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    heat_id: "",
    furnace_name: "Induction Furnace 1",
    target_grade: "SG Iron 400/15",
    energy_kwh: "",
    tonnage: "",
    carbon_pct: "",
    silicon_pct: "",
    manganese_pct: "",
    sulphur_pct: "",
    phosphorus_pct: "",
  });

  useEffect(() => {
    if (!open) return;
    apiJson("/api/grades/")
      .then((res) => {
        if (res?.grades) setGradesMap(res.grades);
      })
      .catch(() => {
        // Non-fatal; hints simply stay blank if offline
      });
  }, [open]);

  if (!open) return null;

  const gradeNames = Object.keys(gradesMap).length ? Object.keys(gradesMap) : DEFAULT_GRADES;
  const activeSpecs = gradesMap[form.target_grade] || {};

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.heat_id.trim() || !form.furnace_name.trim()) {
      setError("Heat ID and Furnace Name are required.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        heat_id: form.heat_id.trim(),
        furnace_name: form.furnace_name.trim(),
        target_grade: form.target_grade,
        energy_kwh: form.energy_kwh,
        tonnage: form.tonnage,
        reading: {
          carbon_pct: form.carbon_pct,
          silicon_pct: form.silicon_pct,
          manganese_pct: form.manganese_pct,
          sulphur_pct: form.sulphur_pct,
          phosphorus_pct: form.phosphorus_pct,
        },
      };

      const created = await apiJson("/api/heats/", {
        method: "POST",
        body: payload,
      });

      addToast(
        `Heat ${created.heat_id} logged (${created.status === "PASS" ? "PASS" : "NEEDS ADDITION"}).`,
        created.status === "PASS" ? "success" : "warning"
      );
      setForm({
        heat_id: "",
        furnace_name: "Induction Furnace 1",
        target_grade: "SG Iron 400/15",
        energy_kwh: "",
        tonnage: "",
        carbon_pct: "",
        silicon_pct: "",
        manganese_pct: "",
        sulphur_pct: "",
        phosphorus_pct: "",
      });
      if (onCreated) onCreated(created);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to save heat batch.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Log New Heat Batch</h2>
              <p className="text-xs text-slate-500">
                Enter furnace details and spectrometer percentages
              </p>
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

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Batch Metadata */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Heat ID</label>
                <input
                  type="text"
                  required
                  value={form.heat_id}
                  onChange={(e) => updateField("heat_id", e.target.value)}
                  placeholder="HT-205"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Furnace Name</label>
                <input
                  type="text"
                  required
                  value={form.furnace_name}
                  onChange={(e) => updateField("furnace_name", e.target.value)}
                  placeholder="Induction Furnace 1"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Target Grade</label>
                <select
                  value={form.target_grade}
                  onChange={(e) => updateField("target_grade", e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {gradeNames.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Energy (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={form.energy_kwh}
                    onChange={(e) => updateField("energy_kwh", e.target.value)}
                    placeholder="2050"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tonnage (T)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.tonnage}
                    onChange={(e) => updateField("tonnage", e.target.value)}
                    placeholder="3.4"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Spectrometer Readings */}
            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Spectrometer Chemistry (%)
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {READING_FIELDS.map((field) => {
                  const spec = activeSpecs[field.key];
                  return (
                    <div key={field.key}>
                      <label className="block text-xs font-semibold text-slate-700">
                        {field.label}
                      </label>
                      <input
                        type="number"
                        step={field.step}
                        min="0"
                        max="100"
                        required
                        value={form[field.key]}
                        onChange={(e) => updateField(field.key, e.target.value)}
                        placeholder={spec ? `${spec.min} - ${spec.max}` : "0.00"}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      {spec && (
                        <p className="mt-1 font-mono text-[11px] text-slate-500">
                          Target: {spec.min}% – {spec.max}%
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Evaluating...
                </>
              ) : (
                "Save & Evaluate Heat"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
