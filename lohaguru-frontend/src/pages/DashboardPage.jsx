import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Flame,
  MessageSquare,
  RotateCw,
  Sparkles,
  Zap,
} from "lucide-react";
import { apiJson } from "../api";

function ChemistryTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-white shadow-xl">
      <p className="font-semibold text-slate-100">{row.fullLabel}</p>
      <p className="mt-1 font-mono text-blue-300">
        Actual: <span className="font-bold text-white">{row.actual}%</span>
      </p>
      <p className="font-mono text-slate-300">
        Target: [{row.min}% – {row.max}%]
      </p>
      <p
        className={`mt-1 font-semibold ${
          row.status === "PASS" ? "text-emerald-400" : "text-rose-400"
        }`}
      >
        Status: {row.status}
      </p>
    </div>
  );
}

function EnergyTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-white shadow-xl">
      <p className="font-semibold text-slate-200">{label}</p>
      <p className="mt-1 font-mono text-blue-300">
        Avg: <span className="font-bold text-white">{row.avg_kwh_per_ton} kWh/T</span>
      </p>
      <p className="text-slate-400">{row.heat_count} heat(s)</p>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [heats, setHeats] = useState([]);
  const [selectedHeatId, setSelectedHeatId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, heatsRes] = await Promise.all([
        apiJson("/api/dashboard/stats/"),
        apiJson("/api/heats/"),
      ]);
      setStats(statsRes);
      setHeats(Array.isArray(heatsRes) ? heatsRes : []);
      if (statsRes?.focus_heat?.id) {
        setSelectedHeatId(String(statsRes.focus_heat.id));
      } else if (Array.isArray(heatsRes) && heatsRes.length > 0) {
        setSelectedHeatId(String(heatsRes[0].id));
      }
    } catch (err) {
      setError(err.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeHeat = useMemo(() => {
    if (!heats.length) return stats?.focus_heat || null;
    return (
      heats.find((h) => String(h.id) === String(selectedHeatId)) ||
      stats?.focus_heat ||
      heats[0]
    );
  }, [heats, selectedHeatId, stats]);

  const chemistryData = useMemo(() => {
    const checks = activeHeat?.element_checks || [];
    const shortMap = {
      carbon_pct: "C",
      silicon_pct: "Si",
      manganese_pct: "Mn",
      sulphur_pct: "S",
      phosphorus_pct: "P",
    };
    return checks.map((c) => ({
      element: shortMap[c.key] || c.key,
      fullLabel: c.label,
      actual: c.actual,
      targetMid: Number(((c.min + c.max) / 2).toFixed(4)),
      min: c.min,
      max: c.max,
      status: c.status,
    }));
  }, [activeHeat]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="lg:col-span-5 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">Unable to load dashboard</h2>
        <p className="mt-1 text-sm text-slate-600">{error}</p>
        <button
          type="button"
          onClick={loadData}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
        >
          <RotateCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  const latestSummaryLabel = stats?.latest_summary_at
    ? new Date(stats.latest_summary_at).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "None yet";

  const passRate = Number(stats?.pass_rate_pct || 0);

  return (
    <div className="space-y-6">
      {/* Row 1: 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Heats Today
            </span>
            <Flame className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {stats?.active_heats_today ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total recorded: <span className="font-mono font-semibold">{stats?.total_heats ?? 0}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Quality Pass Rate
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-bold text-slate-900">{passRate}%</p>
            <span className="text-xs text-slate-500">
              all time ({stats?.pass_count ?? 0}/{stats?.total_heats ?? 0})
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(passRate, 100)}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Avg Energy Used
            </span>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {stats?.avg_energy_kwh_per_ton ?? 0}
            <span className="ml-1.5 text-xs font-normal text-slate-500">kWh/Ton</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all logged heats</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {stats?.whatsapp_mode === "wa_me_dry_run" && (stats?.sent_count ?? 0) === 0
                ? "Summaries Drafted"
                : "Summaries Sent"}
            </span>
            <MessageSquare className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-bold text-slate-900">
              {stats?.summaries_sent ?? 0}
            </p>
            {stats?.whatsapp_mode === "wa_me_dry_run" && (stats?.mocked_count ?? 0) > 0 && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                Mocked (Dry-run)
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 truncate">Latest: {latestSummaryLabel}</p>
        </div>
      </div>

      {/* Row 2: 2-Column Recharts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Chemistry Check */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Chemistry Check — Actual vs Target
              </h2>
              <p className="text-xs text-slate-500">
                {activeHeat
                  ? `${activeHeat.target_grade} • ${activeHeat.furnace_name}`
                  : "Select a heat batch"}
              </p>
            </div>

            {heats.length > 0 && (
              <select
                value={selectedHeatId}
                onChange={(e) => setSelectedHeatId(e.target.value)}
                aria-label="Select Heat ID"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                {heats.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.heat_id} ({h.status === "PASS" ? "PASS" : "NEEDS FIX"})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chemistryData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="element"
                  tick={{ fill: "#475569", fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip content={<ChemistryTooltip />} cursor={{ fill: "#F1F5F9" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="actual"
                  name="Actual %"
                  fill="#2563EB"
                  radius={[6, 6, 0, 0]}
                  minPointSize={4}
                />
                <Bar
                  dataKey="targetMid"
                  name="Target Mid %"
                  fill="#94A3B8"
                  radius={[6, 6, 0, 0]}
                  minPointSize={4}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 5 Compact Element Status Chips */}
          {chemistryData.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {chemistryData.map((el) => {
                const isPass = el.status === "PASS";
                return (
                  <span
                    key={el.element}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                      isPass
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    <span className="font-mono font-bold">{el.element}</span>
                    <span className="font-mono">{el.actual}%</span>
                    <span className="text-[10px] font-bold uppercase">{el.status}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: 7-Day Energy Trend */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">7-Day Energy Trend</h2>
            <p className="text-xs text-slate-500">Average furnace consumption (kWh / Ton)</p>
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats?.energy_trend || []}
                margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="energyBlueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<EnergyTooltip />} />
                <Area
                  type="monotone"
                  dataKey="avg_kwh_per_ton"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#energyBlueFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Recent Heat Batches Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Heat Batches</h2>
            <p className="text-xs text-slate-500">Latest spectrometer logs across furnaces</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/heats?action=upload"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Upload Excel
            </Link>
            <Link
              to="/summary"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              Summary PDF &amp; WhatsApp
            </Link>
            <Link
              to="/heats"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 ml-1"
            >
              View All Heats
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Heat ID</th>
                <th className="px-4 py-3">Metal Grade</th>
                <th className="px-4 py-3">Furnace</th>
                <th className="px-4 py-3">C%</th>
                <th className="px-4 py-3">Si%</th>
                <th className="px-4 py-3">Mn%</th>
                <th className="px-4 py-3">Energy</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {heats.slice(0, 6).map((h) => {
                const isPass = h.status === "PASS";
                return (
                  <tr key={h.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5 font-mono font-semibold text-slate-900">
                      {h.heat_id}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{h.target_grade}</td>
                    <td className="px-4 py-3.5 text-slate-600">{h.furnace_name}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-800">
                      {h.reading?.carbon_pct ?? "-"}%
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-800">
                      {h.reading?.silicon_pct ?? "-"}%
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-800">
                      {h.reading?.manganese_pct ?? "-"}%
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-700">
                      {h.energy_per_ton} <span className="text-xs text-slate-400">kWh/T</span>
                    </td>
                    <td className="px-4 py-3.5">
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
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/heats?heat=${h.id}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" />
                        AI Fix
                      </button>
                    </td>
                  </tr>
                );
              })}
              {heats.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm text-slate-500">
                    No heat batches recorded yet. Click <strong>+ Log Heat</strong> to add your
                    first reading.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
