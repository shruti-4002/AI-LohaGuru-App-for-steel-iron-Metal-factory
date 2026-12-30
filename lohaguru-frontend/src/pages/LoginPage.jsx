import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";

export default function LoginPage() {
  const { login, startDemo } = useAuth();
  const { addToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      addToast("Welcome back to LohaGuru!", "success");
    } catch (err) {
      setError(err.message || "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError("");
    setDemoLoading(true);
    try {
      await startDemo();
      addToast("Signed into Demo Steel Foundry.", "success");
    } catch (err) {
      setError(err.message || "Unable to start demo session.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50">
      {/* Left Dark Slate-Navy Panel */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-slate-900 bg-dark-grid p-10 text-white">
        <div>
          <Link to="/">
            <Logo light />
          </Link>
          <h1 className="mt-12 text-3xl font-bold tracking-tight leading-snug">
            Precision melt chemistry for modern Indian foundries.
          </h1>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            Every factory account is strictly isolated—view your furnace heats, AI ChargeMix
            guidance, and shift reports in one place.
          </p>

          <ul className="mt-8 space-y-4 text-sm text-slate-200">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
              <span>Instant PASS / NEEDS ADDITION checks for SG Iron &amp; Mild Steel</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
              <span>AI ChargeMix kg &amp; INR cost guidance in one click</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
              <span>Executive Summary PDFs &amp; instant WhatsApp shift alerts</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-400">LohaGuru Foundry Operations SaaS</p>
      </div>

      {/* Right White Form Card */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-7 sm:p-8">
          <div className="mb-6 lg:hidden">
            <Link to="/">
              <Logo />
            </Link>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">Sign in to your factory</h2>
          <p className="mt-1 text-sm text-slate-600">
            Enter your credentials or explore the live demo workspace.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="supervisor@yourfoundry.in"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || demoLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider + One-Click Demo */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              or
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={demoLoading || submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 transition cursor-pointer"
          >
            {demoLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading Demo Foundry...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-blue-600" />
                Skip login &amp; Try Live Demo
              </>
            )}
          </button>

          <p className="mt-2.5 text-center text-xs text-slate-400">
            Demo uses <span className="font-mono">demo@lohaguru.in</span> via the one-click
            button above.
          </p>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to LohaGuru?{" "}
            <Link to="/signup" className="font-semibold text-blue-600 hover:text-blue-700">
              Create a free factory account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
