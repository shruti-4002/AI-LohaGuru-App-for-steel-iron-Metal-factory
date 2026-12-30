import React, { useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bot,
  FileText,
  Flame,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import Logo from "./Logo";
import ChatbotWidget from "./ChatbotWidget";
import { useAuth } from "../context/AuthContext";

const PAGE_META = {
  "/dashboard": {
    title: "Foundry Dashboard",
    subtitle: "Live shift KPIs, melt chemistry checks, and 7-day energy efficiency",
  },
  "/heats": {
    title: "Heats & Spectrometer Upload",
    subtitle: "Log individual furnace heats, bulk upload Excel/CSV, and run AI ChargeMix",
  },
  "/summary": {
    title: "Summary PDF & WhatsApp Alerts",
    subtitle: "Preview shift reports, download executive PDFs, and send WhatsApp updates",
  },
};

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/heats", label: "Heats & Upload", icon: Flame },
  { to: "/summary", label: "Summary & WhatsApp", icon: FileText },
];

export default function AppLayout({ children }) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Verifying factory session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const meta = PAGE_META[location.pathname] || {
    title: "LohaGuru Workspace",
    subtitle: user?.factory_name || "Foundry Operations",
  };

  const initials = (user?.name || user?.email || "LG")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Top Brand */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800">
        <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
          <Logo light />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 px-3 py-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            window.dispatchEvent(new Event("open-lohaguru-chat"));
          }}
          className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition cursor-pointer"
        >
          <Bot className="h-4 w-4 shrink-0 text-blue-400" />
          <span>Chat with AI</span>
        </button>
      </nav>

      {/* Footer Factory & User */}
      <div className="border-t border-slate-800 p-4 space-y-3">
        <div className="rounded-xl bg-slate-800/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-white">
              {user?.factory_name || "Factory Workspace"}
            </p>
            {user?.is_demo && (
              <span className="shrink-0 rounded-full bg-blue-500/20 border border-blue-400/30 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                Demo Mode
              </span>
            )}
          </div>
          <div className="mt-2.5 flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {initials}
            </div>
            <p className="truncate text-xs text-slate-300">{user?.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Sticky Top Workspace Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                  {meta.title}
                </h1>
                <p className="hidden sm:block truncate text-xs text-slate-500">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {user?.is_demo && (
                <Link
                  to="/signup"
                  className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Demo Mode — Create Free Account
                </Link>
              )}

              <Link
                to="/summary"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <FileText className="h-3.5 w-3.5 text-slate-500" />
                Summary PDF
              </Link>

              <button
                type="button"
                onClick={() => navigate("/heats?action=new")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Log Heat
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
          {children || <Outlet />}
        </main>
      </div>

      {/* Global Floating AI Copilot */}
      <ChatbotWidget />
    </div>
  );
}
