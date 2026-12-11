"use client";

import React from "react";

interface FileSearchLoaderProps {
  message?: string;
  subMessage?: string;
  fullScreen?: boolean;
  compact?: boolean;
}

/**
 * Lottie-style animated loader: a magnifying glass orbiting and scanning over
 * a job notification file/document with a sweeping scan-beam and radar pulse.
 */
export default function FileSearchLoader({
  message = "Searching Job Notification Files...",
  subMessage = "Scanning document records & official exam portals on server",
  fullScreen = false,
  compact = false,
}: FileSearchLoaderProps) {
  if (compact) {
    return (
      <span
        role="status"
        aria-label={message}
        className="inline-flex items-center gap-2"
      >
        <svg
          viewBox="0 0 36 36"
          className="h-5 w-5 shrink-0 overflow-visible"
          aria-hidden="true"
        >
          {/* Mini Document File */}
          <rect
            x="6"
            y="4"
            width="18"
            height="24"
            rx="3"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.6"
          />
          <line
            x1="10"
            y1="10"
            x2="20"
            y2="10"
            stroke="#7dd3fc"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line
            x1="10"
            y1="15"
            x2="18"
            y2="15"
            stroke="#94a3b8"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line
            x1="10"
            y1="20"
            x2="16"
            y2="20"
            stroke="#94a3b8"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Animated Orbiting Search Glass */}
          <g className="anim-search-glass-mini">
            <circle
              cx="21"
              cy="19"
              r="6.5"
              fill="rgba(14, 165, 233, 0.25)"
              stroke="#0284c7"
              strokeWidth="2.2"
            />
            <line
              x1="25.8"
              y1="23.8"
              x2="31"
              y2="29"
              stroke="#0284c7"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        </svg>
        <span>{message}</span>
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        fullScreen
          ? "file-loader-backdrop fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 select-none"
          : "flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/75 p-6 text-center"
      }
    >
      <div className="flex flex-col items-center text-center max-w-sm w-full space-y-4">
        {/* Lottie-Style Animated SVG Scene: Search Glass Hunting Over a File */}
        <div className="relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40">
          {/* Outer subtle radar pulse ring */}
          <span
            aria-hidden="true"
            className="anim-loader-pulse absolute inset-2 rounded-full border-2 border-sky-500/30 bg-sky-500/5"
          />

          <svg
            viewBox="0 0 160 160"
            className="relative w-full h-full overflow-visible drop-shadow-xl"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="fileBodyGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
              <linearGradient
                id="scanBeamGrad"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="rgba(14, 165, 233, 0)" />
                <stop offset="50%" stopColor="rgba(14, 165, 233, 0.45)" />
                <stop offset="100%" stopColor="rgba(14, 165, 233, 0)" />
              </linearGradient>
              <linearGradient
                id="glassLensGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="rgba(56, 189, 248, 0.42)" />
                <stop offset="100%" stopColor="rgba(37, 99, 235, 0.22)" />
              </linearGradient>
              <clipPath id="fileClip">
                <rect x="38" y="20" width="76" height="104" rx="10" />
              </clipPath>
            </defs>

            {/* Back Folder / Secondary Sheet */}
            <rect
              x="30"
              y="26"
              width="76"
              height="104"
              rx="10"
              fill="#93c5fd"
              opacity="0.35"
              transform="rotate(-6 68 78)"
            />

            {/* Main Document File Sheet */}
            <g className="anim-file-float">
              <rect
                x="38"
                y="20"
                width="76"
                height="104"
                rx="10"
                fill="url(#fileBodyGrad)"
                stroke="#2563eb"
                strokeWidth="3"
              />

              {/* Folded top-right corner */}
              <path
                d="M96 20 L114 38 L96 38 Z"
                fill="#bfdbfe"
                stroke="#2563eb"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Mini Job Briefcase Header inside the Document */}
              <rect
                x="48"
                y="34"
                width="20"
                height="15"
                rx="3"
                fill="#2563eb"
              />
              <path
                d="M54 34 V31.5 C54 30.2 55 29.5 56.5 29.5 H59.5 C61 29.5 62 30.2 62 31.5 V34"
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.2"
              />
              <rect
                x="74"
                y="36"
                width="24"
                height="5"
                rx="2.5"
                fill="#1e40af"
              />
              <rect
                x="74"
                y="44"
                width="16"
                height="4"
                rx="2"
                fill="#64748b"
              />

              {/* Document Text Lines pulsing as they get scanned */}
              <rect
                x="48"
                y="60"
                width="56"
                height="5.5"
                rx="2.75"
                fill="#3b82f6"
                className="anim-doc-line-1"
              />
              <rect
                x="48"
                y="72"
                width="48"
                height="5.5"
                rx="2.75"
                fill="#64748b"
                className="anim-doc-line-2"
              />
              <rect
                x="48"
                y="84"
                width="54"
                height="5.5"
                rx="2.75"
                fill="#3b82f6"
                className="anim-doc-line-3"
              />
              <rect
                x="48"
                y="96"
                width="38"
                height="5.5"
                rx="2.75"
                fill="#64748b"
                className="anim-doc-line-2"
              />
              <rect
                x="48"
                y="108"
                width="46"
                height="5.5"
                rx="2.75"
                fill="#0ea5e9"
                className="anim-doc-line-1"
              />

              {/* Laser Scan Beam sweeping up and down inside the document */}
              <g clipPath="url(#fileClip)">
                <g className="anim-scan-beam">
                  <rect
                    x="36"
                    y="18"
                    width="80"
                    height="22"
                    fill="url(#scanBeamGrad)"
                  />
                  <line
                    x1="38"
                    y1="29"
                    x2="114"
                    y2="29"
                    stroke="#0ea5e9"
                    strokeWidth="2"
                  />
                </g>
              </g>
            </g>

            {/* Orbiting Magnifying / Search Glass Actively Searching the File */}
            <g className="anim-search-glass-orbit">
              {/* Handle */}
              <line
                x1="98"
                y1="98"
                x2="122"
                y2="122"
                stroke="#0f172a"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <line
                x1="98"
                y1="98"
                x2="122"
                y2="122"
                stroke="#1d4ed8"
                strokeWidth="7"
                strokeLinecap="round"
              />

              {/* Outer Metallic/Blue Rim */}
              <circle
                cx="78"
                cy="78"
                r="26"
                fill="url(#glassLensGrad)"
                stroke="#1d4ed8"
                strokeWidth="6"
              />
              <circle
                cx="78"
                cy="78"
                r="22"
                fill="none"
                stroke="#7dd3fc"
                strokeWidth="1.8"
                strokeDasharray="18 10"
              />

              {/* Lens Glint Highlight */}
              <path
                d="M64 64 A16 16 0 0 1 84 60"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3.2"
                strokeLinecap="round"
                opacity="0.9"
              />
            </g>
          </svg>
        </div>

        {/* Status Text */}
        <div className="space-y-1">
          <p className="text-sm sm:text-base font-extrabold tracking-tight text-white">
            {message}
          </p>
          {subMessage && (
            <p className="text-xs font-medium text-slate-400">{subMessage}</p>
          )}
        </div>
      </div>
    </div>
  );
}
