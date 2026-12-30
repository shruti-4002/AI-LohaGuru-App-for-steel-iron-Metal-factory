import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Loader2,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";

export default function LandingPage() {
  const { startDemo } = useAuth();
  const { addToast } = useToast();
  const [demoLoading, setDemoLoading] = useState(false);

  const handleStartDemo = async () => {
    setDemoLoading(true);
    try {
      await startDemo();
      addToast("Loaded Demo Steel Foundry with 12 sample heats.", "success");
    } catch (err) {
      addToast(err.message || "Could not launch live demo.", "error");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <Logo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/login"
              className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              Login
            </Link>
            <Link
              to="/signup"
              className="hidden sm:inline-flex rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition"
            >
              Sign Up
            </Link>
            <button
              type="button"
              onClick={handleStartDemo}
              disabled={demoLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
            >
              {demoLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading...
                </>
              ) : (
                <>
                  Try Live Demo
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Split Hero Section */}
      <section className="relative overflow-hidden bg-dot-grid border-b border-slate-200/80">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold tracking-wide text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              AI-POWERED FOUNDRY OPERATIONS
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Smarter Metal Mixing. Instant Summary PDF &amp; WhatsApp Alerts.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Log or upload Excel heat sheets, get AI alloy addition suggestions, download a
              clean Summary PDF, and send that exact summary on WhatsApp.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleStartDemo}
                disabled={demoLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
              >
                {demoLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Launching Demo...
                  </>
                ) : (
                  <>
                    Try Live Demo — No Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <Link
                to="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition"
              >
                Create Free Account
              </Link>
            </div>

            <p className="mt-5 text-xs font-medium tracking-wide text-slate-500">
              React • Django • PostgreSQL • Gemini AI
            </p>
          </div>

          {/* Right Layered Mock UI Card + Hero Preview Clipart */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-lg space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <img
                  src="/hero-preview.png"
                  alt="LohaGuru Foundry Operations Preview"
                  className="block h-64 w-full object-cover"
                />
              </div>

              {/* Main Heat Chemistry Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-slate-900">
                        HT-112
                      </span>
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        Needs addition
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      SG Iron 400/15 • Induction Furnace 2 •{" "}
                      <span className="font-mono text-slate-700">629.4 kWh/T</span>
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    +11.95 kg CPC 98%
                  </span>
                </div>

                {/* Chemistry Bars */}
                <div className="mt-4 space-y-3.5">
                  <div>
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700">Carbon (C)</span>
                      <span className="font-mono text-rose-700 font-semibold">
                        3.24% <span className="text-slate-400 font-normal">/ 3.50–3.85%</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-[68%] rounded-full bg-rose-500" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700">Silicon (Si)</span>
                      <span className="font-mono text-emerald-700 font-semibold">
                        2.42% <span className="text-slate-400 font-normal">/ 2.20–2.75%</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-[82%] rounded-full bg-emerald-500" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-700">Manganese (Mn)</span>
                      <span className="font-mono text-emerald-700 font-semibold">
                        0.25% <span className="text-slate-400 font-normal">/ 0.10–0.40%</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-[74%] rounded-full bg-emerald-500" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Layered Mini WhatsApp Daily Summary Preview */}
              <div className="mt-4 sm:mt-0 sm:ml-auto sm:-mt-5 sm:mr-2 sm:w-80 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-4 shadow-sm backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <MessageSquare className="h-3.5 w-3.5" />
                    WhatsApp Shift Summary
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-700">
                    Drafted
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-900">
                  <strong>Demo Steel Foundry:</strong> 2 heats today • 1 PASS • 1 NEEDS
                  ACTION (<span className="font-mono">HT-112</span>: +11.95 kg CPC 98%). Avg{" "}
                  <span className="font-mono">611.6 kWh/T</span>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Everything your melt shop needs in one place
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Built for induction-furnace supervisors and plant heads—no complex spreadsheets or
            manual calculations.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-6">
          {/* 3 Crisp White Cards */}
          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition">
            <div className="mb-4 h-32 w-full rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center overflow-hidden">
              <img
                src="/mix-guidance.png"
                alt="AI Mix Guidance"
                className="h-full w-full object-contain"
              />
            </div>
            <h3 className="text-base font-bold text-slate-900">AI Mix Guidance</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Automatically checks C, Si, Mn, S, and P against target grades and calculates exact
              kg trim additions with estimated <span className="font-mono">₹</span> cost.
            </p>
          </div>

          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition">
            <div className="mb-4 h-32 w-full rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center overflow-hidden">
              <img
                src="/excel-upload.png"
                alt="Excel and CSV Heat Upload"
                className="h-full w-full object-contain"
              />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Excel / CSV Heat Upload
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Download our ready template or upload <span className="font-mono">.xlsx</span> and{" "}
              <span className="font-mono">.csv</span> spectrometer logs. Duplicate Heat IDs are
              safely skipped.
            </p>
          </div>

          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition">
            <div className="mb-4 h-32 w-full rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center overflow-hidden">
              <img
                src="/summary-pdf.png"
                alt="Unified Summary PDF"
                className="h-full w-full object-contain"
              />
            </div>
            <h3 className="text-base font-bold text-slate-900">Unified Summary PDF</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Export a clean executive PDF for Today, Last 7 Days, or All Heats—complete with KPI
              cards, flagged heat notes, and color-coded status rows.
            </p>
          </div>

          {/* 2 Wider Highlight Cards */}
          <div className="md:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="h-28 w-28 shrink-0 rounded-xl bg-emerald-50/60 border border-emerald-100 p-2 flex items-center justify-center">
                <img
                  src="/whatsapp-summary.png"
                  alt="One-Tap WhatsApp Summary"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  One-Tap WhatsApp Summary
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Send the exact shift summary—total heats, pass rate, average{" "}
                  <span className="font-mono">kWh/T</span>, and flagged heat fixes—directly via
                  WhatsApp with full delivery logs.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Includes direct wa.me sharing &amp; dry-run preview mode
            </div>
          </div>

          <div className="md:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="h-28 w-28 shrink-0 rounded-xl bg-blue-50/60 border border-blue-100 p-2 flex items-center justify-center">
                <img
                  src="/ai-chatbot.png"
                  alt="Built-In Factory AI Chatbot"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Built-In Factory AI Chatbot
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Ask plain-English questions like <em>&ldquo;What is the status of HT-112?&rdquo;</em>{" "}
                  or <em>&ldquo;Which heats need additions today?&rdquo;</em>—powered by your live
                  factory database.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <CheckCircle2 className="h-4 w-4" />
              Strictly isolated to your factory&apos;s own heat records
            </div>
          </div>
        </div>
      </section>

      {/* How It Works 3-Step Strip */}
      <section id="how-it-works" className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-center">
            How It Works
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Upload or Log Heats",
                desc: "Enter a spectrometer reading or upload your daily .xlsx / .csv furnace log in seconds.",
              },
              {
                step: "02",
                title: "AI Flags & Calculates Fix",
                desc: "Out-of-spec elements are flagged immediately with exact kg ChargeMix additions and INR cost.",
              },
              {
                step: "03",
                title: "Export Summary PDF & Send on WhatsApp",
                desc: "Download a crisp shift PDF or dispatch the exact summary to your team on WhatsApp.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
              >
                <span className="font-mono text-xs font-bold tracking-wider text-blue-600">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dark-Navy Bottom CTA Band */}
      <section className="bg-slate-900 bg-dark-grid text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-14 text-center sm:px-6 md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Explore LohaGuru with 12 live sample heats
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Jump straight into Demo Steel Foundry—no sign-up or credit card required.
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartDemo}
            disabled={demoLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-60 transition cursor-pointer shrink-0"
          >
            {demoLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Launching Demo...
              </>
            ) : (
              <>
                Launch Live Demo
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:px-6">
          <Logo size="sm" />
          <p>AI-powered metal foundry management &amp; quality reporting.</p>
        </div>
      </footer>
    </div>
  );
}
