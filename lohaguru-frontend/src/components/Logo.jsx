import React from "react";

export default function Logo({ light = false, size = "md" }) {
  const iconSize = size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const textSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconSize}
        aria-hidden="true"
      >
        <path
          d="M18 2L31.8564 10V26L18 34L4.14359 26V10L18 2Z"
          fill={light ? "#1E293B" : "#0F172A"}
          stroke={light ? "#38BDF8" : "#2563EB"}
          strokeWidth="2"
        />
        <path
          d="M18 8.5C18 8.5 23.5 14.2 23.5 18.8C23.5 21.9 21.0376 24.5 18 24.5C14.9624 24.5 12.5 21.9 12.5 18.8C12.5 14.2 18 8.5 18 8.5Z"
          fill="#2563EB"
        />
        <circle cx="18" cy="19.5" r="2.3" fill="#FFFFFF" />
      </svg>
      <span
        className={`font-bold tracking-tight ${textSize} ${
          light ? "text-white" : "text-slate-900"
        }`}
      >
        Loha<span className="text-blue-600">Guru</span>
      </span>
    </span>
  );
}
