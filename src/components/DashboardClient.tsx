"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { JobWithNotifications } from "@/lib/db";
import type { CandidateProfile } from "@/lib/userProfile";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import JobForm from "./JobForm";
import JobCard, {
  formatReadableDate,
  getCountdownBadge,
  getReminderCountdownBadge,
} from "./JobCard";
import CategoryIcon from "./CategoryIcon";
import ThemeToggle from "./ThemeToggle";
import FileSearchLoader from "./FileSearchLoader";
import RecruitmentNewsFeed from "./RecruitmentNewsFeed";
import {
  INDIAN_GOV_EXAM_CATEGORIES,
  getExamCategoryById,
} from "@/lib/examCategories";

interface DashboardClientProps {
  initialJobs: JobWithNotifications[];
  candidateProfile?: CandidateProfile | null;
}

type PortalView =
  | "dashboard"
  | "applications"
  | "database"
  | "recruitment-news"
  | "exam-radar"
  | "pdfs";

interface ActivityLogItem {
  id: string;
  time: string;
  message: string;
  type: "scan" | "create" | "schedule";
}

function formatGroupDateHeading(dateStr: string) {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function currentTimeStr() {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Generates a concise short job name to display right beside the Card ID
 * in the Job Database table (e.g. "WBPSC INDUSTRIAL DEVELOPMENT OFFICER (IDO)" -> "WBPSC (IDO)").
 */
function formatShortJobName(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return "Untitled Job";
  if (trimmed.length <= 24) return trimmed;

  const parenMatch = trimmed.match(/\(([A-Z0-9\-\s/]{2,12})\)/i);
  const words = trimmed.split(/\s+/);
  const firstWord = words[0];

  if (parenMatch) {
    return `${firstWord} (${parenMatch[1].toUpperCase()})`;
  }

  // Otherwise take first 2-3 significant words or initials
  const shortWords = words.slice(0, 3).join(" ");
  return shortWords.length <= 26 ? shortWords : `${shortWords.slice(0, 24)}…`;
}

function formatCreatedAtDate(rawCreatedAt: string): string {
  if (!rawCreatedAt) return "—";
  const isoCandidate = rawCreatedAt.includes("T")
    ? rawCreatedAt
    : `${rawCreatedAt.replace(" ", "T")}Z`;
  const parsed = new Date(isoCandidate);
  if (isNaN(parsed.getTime())) return rawCreatedAt;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatCreatedAtTime(rawCreatedAt: string): string {
  if (!rawCreatedAt) return "";
  const isoCandidate = rawCreatedAt.includes("T")
    ? rawCreatedAt
    : `${rawCreatedAt.replace(" ", "T")}Z`;
  const parsed = new Date(isoCandidate);
  if (isNaN(parsed.getTime())) return "";
  return parsed.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DashboardClient({
  initialJobs,
  candidateProfile,
}: DashboardClientProps) {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobWithNotifications[]>(initialJobs);
  const [activeView, setActiveView] = useState<PortalView>(
    initialJobs.length > 0 ? "applications" : "dashboard"
  );
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "entry" | "all" | "scheduled" | "category"
  >(initialJobs.length > 0 ? "all" : "entry");
  const [isScanningAll, setIsScanningAll] = useState(false);
  const [autoPilotEnabled, setAutoPilotEnabled] = useState(true);
  const [secondsToNextScan, setSecondsToNextScan] = useState(300);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([
    {
      id: "init-1",
      time: "Portal Boot",
      message: `Auto-Scanner initialized (${initialJobs.length} application${initialJobs.length === 1 ? "" : "s"} monitored).`,
      type: "scan",
    },
  ]);

  // Green success toast shown after user actions (save, edit, delete, etc.)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null
  );

  const showToast = useCallback((message: string) => {
    const id = Date.now();
    setToast({ id, message });
    window.setTimeout(() => {
      setToast((current) => (current && current.id === id ? null : current));
    }, 3200);
  }, []);

  const appendLog = useCallback(
    (message: string, type: ActivityLogItem["type"] = "scan") => {
      setActivityLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          time: currentTimeStr(),
          message,
          type,
        },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  // Called by job cards after a user action succeeds
  const handleJobsUpdated = useCallback(
    (updatedJobs: JobWithNotifications[], logMsg?: string) => {
      setJobs(updatedJobs);
      if (logMsg) {
        appendLog(logMsg, "scan");
        showToast(logMsg);
      }
    },
    [appendLog, showToast]
  );

  const handleScanAll = useCallback(
    async (isBackground = false) => {
      if (jobs.length === 0) return;
      setIsScanningAll(true);
      try {
        const res = await fetch("/api/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "scan-all" }),
        });
        const data = await res.json();
        if (res.ok && data.jobs) {
          setJobs(data.jobs);
          const announced = Array.isArray(data.newlyAnnounced)
            ? data.newlyAnnounced
            : [];
          if (announced.length > 0) {
            const summary = announced
              .map(
                (a: { jobTitle: string; examDate: string }) =>
                  `${a.jobTitle} (${a.examDate})`
              )
              .join(", ");
            const alertMsg = `🔔 New Exam Date Announced: ${summary}`;
            appendLog(alertMsg, "schedule");
            showToast(alertMsg);
          } else {
            const msg = isBackground
              ? `AI Web Watcher checked ${data.jobs.length} official portals & live exam feeds.`
              : `AI Web Search completed across ${data.jobs.length} job entries.`;
            appendLog(msg, "scan");
            if (!isBackground) {
              showToast(msg);
            }
          }
        }
      } finally {
        setIsScanningAll(false);
        setSecondsToNextScan(300);
      }
    },
    [jobs.length, appendLog, showToast]
  );

  // Automated background countdown & periodic scan (every 5 minutes)
  useEffect(() => {
    if (!autoPilotEnabled) return;
    const timer = setInterval(() => {
      setSecondsToNextScan((prev) => {
        if (prev <= 1) {
          void handleScanAll(true);
          return 300;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoPilotEnabled, handleScanAll]);

  // Count jobs per Indian Government Exam Category
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) {
      const catId = job.exam_category || "OTHER_GOVT";
      counts.set(catId, (counts.get(catId) ?? 0) + 1);
    }
    return counts;
  }, [jobs]);

  // Only categories that have 1 or more job cards created under them
  const populatedCategories = useMemo(() => {
    return INDIAN_GOV_EXAM_CATEGORIES.filter(
      (cat) => (categoryCounts.get(cat.id) ?? 0) > 0
    );
  }, [categoryCounts]);

  // Filter jobs by search query, selected exam section, and filter mode
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (filterMode === "category") {
        if (!selectedCategory) return false;
        if ((job.exam_category || "OTHER_GOVT") !== selectedCategory) {
          return false;
        }
      }

      const catMeta = getExamCategoryById(job.exam_category);
      const matchesQuery =
        !searchQuery.trim() ||
        job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        catMeta.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.applied_date.includes(searchQuery.trim()) ||
        (job.website_url &&
          job.website_url.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesQuery) return false;

      if (filterMode === "scheduled") {
        return job.notifications.some(
          (n) => n.exam_date && n.exam_date.trim() !== ""
        );
      }
      return true;
    });
  }, [jobs, selectedCategory, searchQuery, filterMode]);

  // Group filtered jobs by applied_date (organized by date, newest first)
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, JobWithNotifications[]>();
    for (const job of filteredJobs) {
      const dateKey = job.applied_date || "Uncategorized Date";
      const existing = groups.get(dateKey) ?? [];
      existing.push(job);
      groups.set(dateKey, existing);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      b[0].localeCompare(a[0])
    );
  }, [filteredJobs]);

  // Upcoming exams, last dates & admit card dates sorted chronologically
  const scheduledExamsList = useMemo(() => {
    const list: Array<{
      job: JobWithNotifications;
      examDate: string;
      message: string;
      source: string;
    }> = [];

    for (const job of jobs) {
      const datedNotifs = job.notifications.filter(
        (n) => n.exam_date && n.exam_date.trim() !== ""
      );
      for (const found of datedNotifs) {
        if (found.exam_date) {
          list.push({
            job,
            examDate: found.exam_date,
            message: found.message,
            source: found.source,
          });
        }
      }
    }
    return list.sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [jobs]);

  // Urgent reminders (within 0-3 days: Last Date, Admit Card, or Exam Date)
  const urgentRemindersList = useMemo(() => {
    return scheduledExamsList
      .map((item) => ({
        ...item,
        badge: getReminderCountdownBadge(item.examDate, item.source),
      }))
      .filter((item) => item.badge && item.badge.isUrgent);
  }, [scheduledExamsList]);

  const totalPdfs = useMemo(() => {
    return jobs.filter((j) => Boolean(j.pdf_filename)).length;
  }, [jobs]);

  // Filtered rows for the Master Job Database Table
  const databaseRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((job) => {
      const cardId = `#jl-${String(job.id).padStart(4, "0")}`;
      const catMeta = getExamCategoryById(job.exam_category);
      return (
        cardId.includes(q) ||
        job.title.toLowerCase().includes(q) ||
        catMeta.label.toLowerCase().includes(q) ||
        catMeta.shortLabel.toLowerCase().includes(q) ||
        job.applied_date.includes(q) ||
        (job.created_at && job.created_at.toLowerCase().includes(q)) ||
        (job.website_url && job.website_url.toLowerCase().includes(q))
      );
    });
  }, [jobs, searchQuery]);

  function handleExportDatabaseCsv() {
    if (databaseRows.length === 0) return;
    const headers = [
      "Serial No",
      "Card ID",
      "Short Job Name",
      "Full Job Title",
      "Exam Category",
      "Applied Date",
      "Created At",
      "Scheduled Exam Date",
      "Official Portal URL",
      "Notification PDF",
    ];
    const rows = databaseRows.map((job, idx) => {
      const cat = getExamCategoryById(job.exam_category);
      const scheduled =
        job.notifications.find((n) => n.exam_date && n.exam_date.trim() !== "")
          ?.exam_date || "Monitoring";
      const cols = [
        String(idx + 1).padStart(2, "0"),
        `#JL-${String(job.id).padStart(4, "0")}`,
        formatShortJobName(job.title),
        job.title,
        cat.shortLabel,
        job.applied_date,
        job.created_at || "",
        scheduled,
        job.website_url || "",
        job.pdf_original_name || "",
      ];
      return cols
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `joblocker-database-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${databaseRows.length} job records to CSV.`);
  }

  const formattedCountdown = `${String(Math.floor(secondsToNextScan / 60)).padStart(2, "0")}:${String(secondsToNextScan % 60).padStart(2, "0")}`;

  return (
    <div className="portal-shell bg-[#060911] text-slate-100">
      {/* Server Loading / Scanning File Search Animation */}
      {isScanningAll && (
        <FileSearchLoader
          fullScreen
          message="Searching Job Files & Official Exam Websites..."
          subMessage="AI is scanning your notification PDFs and recruitment portals for exam dates"
        />
      )}

      {/* Green success toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="toast-success fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl bg-green-600 px-4 py-3 text-sm font-semibold text-[#ffffff] shadow-xl shadow-green-900/20"
        >
          <span className="confirm-check mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ffffff] text-xs font-black text-green-700">
            ✓
          </span>
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* LEFT PORTAL SIDEBAR (WITH NAVIGATION + EXAM RADAR + ACTIVITY LOG) */}
      {/* ================================================================= */}
      <aside className="portal-sidebar border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-slate-950/95 lg:sticky lg:top-0 lg:h-dvh flex flex-col overflow-hidden">
        {/* Fixed Brand Header + Portal Workspace Label */}
        <div className="portal-sidebar-top shrink-0 border-b border-slate-800/70 px-5 pt-5 pb-3 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-1">
            <div className="flex items-center gap-3">
              {!logoLoadFailed ? (
                <img
                  src="/JOBLOCKERLOGO.png"
                  alt="JOBLOCKER Logo"
                  onError={() => setLogoLoadFailed(true)}
                  className="h-12 w-12 shrink-0 object-contain drop-shadow-sm"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 font-black text-[#ffffff] shadow-md shadow-sky-500/20">
                  JL
                </div>
              )}
              <div>
                <h1 className="text-base font-extrabold tracking-tight text-white">
                  JOBLOCKER
                </h1>
                <p className="text-[11px] font-medium text-slate-400">
                  Govt Exam Tracker
                </p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Portal Workspace
          </p>
        </div>

        {/* Scrollable Sidebar Body */}
        <div className="scrollable-panel flex-1 min-h-0 px-5 pb-5 pt-3 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            {/* Navigation Menu */}
            <nav aria-label="Portal Navigation" className="space-y-1.5">

            <button
              type="button"
              onClick={() => {
                setActiveView("dashboard");
                setFilterMode("entry");
                setSelectedCategory(null);
              }}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeView === "dashboard"
                  ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>➕ New Job Entry</span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                Add Form
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView("applications");
                if (filterMode === "entry") {
                  setFilterMode("all");
                }
              }}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeView === "applications"
                  ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>🗂️ Stored Job Cards</span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                {jobs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("database")}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeView === "database"
                  ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>🗄️ Job Database Table</span>
              <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                {jobs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("recruitment-news")}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeView === "recruitment-news"
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>📰 Recruitment News</span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Live
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("exam-radar")}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeView === "exam-radar"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>🔔 Scheduled Exams</span>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                {scheduledExamsList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("pdfs")}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeView === "pdfs"
                  ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>📄 Notification PDFs</span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                {totalPdfs}
              </span>
            </button>
          </nav>

          {/* SIDEBAR WIDGET 1: UPCOMING EXAM SCHEDULE RADAR */}
          <section
            aria-labelledby="sidebar-radar-heading"
            className="card-clip rounded-2xl border border-slate-800/90 bg-slate-900/80"
          >
            <div className="border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
                <h3
                  id="sidebar-radar-heading"
                  className="text-[11px] font-extrabold uppercase tracking-wider text-white"
                >
                  Upcoming Exam Schedule Radar
                </h3>
              </div>
              <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                {scheduledExamsList.length}
              </span>
            </div>

            <div className="scrollable-panel max-h-48 p-3 space-y-2.5">
              {scheduledExamsList.length === 0 ? (
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-[11px] text-slate-400 leading-relaxed">
                  No confirmed exam dates yet. Detected exam dates from your
                  PDFs or portals appear here automatically.
                </div>
              ) : (
                scheduledExamsList.map((item, idx) => {
                  const badge = getReminderCountdownBadge(
                    item.examDate,
                    item.source
                  );
                  const cat = getExamCategoryById(item.job.exam_category);
                  const isLastDate = item.source === "reminder-last-date";
                  const isAdmitCard = item.source === "reminder-admit-card";
                  return (
                    <div
                      key={`${item.job.id}-${item.examDate}-${item.source}-${idx}`}
                      className={`rounded-xl border p-3 space-y-1 ${
                        badge?.isUrgent
                          ? "border-rose-500/60 bg-rose-500/15"
                          : "border-amber-500/30 bg-amber-500/10"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-white truncate">
                          <CategoryIcon
                            categoryId={cat.id}
                            className="h-4 w-4 shrink-0"
                          />
                          <span className="truncate">{item.job.title}</span>
                        </p>
                        {badge && (
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] font-semibold ${
                          badge?.isUrgent ? "text-rose-200" : "text-amber-300"
                        }`}
                      >
                        {isLastDate
                          ? "⏳ Last Date: "
                          : isAdmitCard
                            ? "🎫 Admit Card: "
                            : "📅 Exam: "}
                        {formatReadableDate(item.examDate)}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* SIDEBAR WIDGET 2: ACTIVITY LOG (collapsed by default to keep sidebar clean) */}
          <details className="sidebar-card group card-clip rounded-2xl border border-slate-800/90 bg-slate-900/80">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                Activity Log
              </span>
              <span className="text-[10px] font-semibold text-slate-400 transition group-open:rotate-180">
                ▼
              </span>
            </summary>

            <div className="scrollable-panel max-h-44 border-t border-slate-800 p-3 space-y-2">
              {activityLogs.map((log) => (
                <div key={log.id} className="px-1 py-1 text-[11px]">
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span className="font-semibold uppercase text-sky-400">
                      {log.type === "create" ? "New" : "Update"}
                    </span>
                    <span className="font-mono">{log.time}</span>
                  </div>
                  <p className="mt-0.5 text-slate-300 leading-relaxed">
                    {log.message}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </div>

        {/* Auto-scan control at bottom of sidebar */}
        <div className="sidebar-card rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  autoPilotEnabled ? "bg-green-500 animate-pulse" : "bg-slate-500"
                }`}
              />
              <span className="text-xs font-bold text-white">Auto-Scan</span>
            </div>
            <button
              type="button"
              aria-pressed={autoPilotEnabled}
              onClick={() => setAutoPilotEnabled((prev) => !prev)}
              className={autoPilotEnabled ? "btn-success !px-2.5 !py-0.5 !text-[10px]" : "btn-danger !px-2.5 !py-0.5 !text-[10px]"}
            >
              {autoPilotEnabled ? "ON" : "PAUSED"}
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            {autoPilotEnabled
              ? `Next check in ${formattedCountdown}`
              : "Background scanning paused."}
          </p>

          <button
            type="button"
            disabled={isScanningAll || jobs.length === 0}
            onClick={() => handleScanAll(false)}
            className="w-full rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-[#ffffff] hover:bg-sky-600 disabled:opacity-50 transition cursor-pointer"
          >
            {isScanningAll ? "Scanning..." : "Scan All Jobs Now"}
          </button>
          </div>

          {/* Candidate Account & Profile Shortcut */}
          {candidateProfile && (
            <div className="sidebar-card rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-sky-500/50 bg-slate-950 flex items-center justify-center">
                  {candidateProfile.avatar_url ? (
                    <img
                      src={candidateProfile.avatar_url}
                      alt={candidateProfile.full_name || "Candidate"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-black text-sky-400">
                      {(candidateProfile.full_name || candidateProfile.email || "C")
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold text-white">
                    {candidateProfile.full_name || "Candidate"}
                  </p>
                  <p className="truncate text-[10px] text-slate-400">
                    {candidateProfile.email}
                  </p>
                </div>
              </div>
              <p className="text-[10px] font-semibold text-sky-300">
                {candidateProfile.dob
                  ? `DOB: ${candidateProfile.dob} • ${candidateProfile.reservation_category}`
                  : "Complete profile for auto-eligibility"}
              </p>
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="flex-1 text-center rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25 transition"
                >
                  Edit Profile
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    const supabase = createSupabaseBrowserClient();
                    if (supabase) {
                      await supabase.auth.signOut();
                      router.push("/login");
                      router.refresh();
                    }
                  }}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* ================================================================= */}
      {/* TOP PORTAL COMMAND HEADER (SHOWN ONLY IN STORED JOB CARDS TAB)    */}
      {/* ================================================================= */}
      {activeView === "applications" && (
        <header className="portal-header sticky top-0 z-10 border-b border-slate-800/90 bg-slate-950/80 backdrop-blur px-4 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-bold text-white sm:text-base">
                Stored Job Cards (Organized by Date &amp; Category)
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <search>
                <form
                  onSubmit={(e) => e.preventDefault()}
                  className="flex items-center"
                >
                  <label htmlFor="portal-search" className="visually-hidden">
                    Search applications by job title, exam section, or date
                  </label>
                  <input
                    id="portal-search"
                    name="q"
                    type="search"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search job, SSC, Bank, Rail, WBPSC..."
                    className="min-h-[38px] w-56 sm:w-64 rounded-xl border border-slate-700/90 bg-slate-900 px-3.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                </form>
              </search>

              <div className="flex flex-wrap rounded-xl border border-slate-800 bg-slate-900 p-1 gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode("all");
                    setSelectedCategory(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
                    filterMode === "all"
                      ? "bg-sky-600 text-[#ffffff] shadow-sm"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  All ({jobs.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode("scheduled");
                    setSelectedCategory(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
                    filterMode === "scheduled"
                      ? "bg-amber-500 text-[#ffffff] shadow-sm"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Exam Scheduled ({scheduledExamsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode("category");
                    setSelectedCategory(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
                    filterMode === "category"
                      ? "bg-purple-600 text-[#ffffff] shadow-sm"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Job Category ({populatedCategories.length})
                </button>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* ================================================================= */}
      {/* MAIN PORTAL WORKSPACE (FULL WIDTH)                                */}
      {/* ================================================================= */}
      <main className="portal-main p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Urgent 2-3 Day Deadline / Admit Card / Exam Reminder Banner */}
        {urgentRemindersList.length > 0 &&
          activeView !== "database" && (
            <div className="rounded-2xl border border-rose-500/50 bg-rose-500/10 p-4 space-y-2 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-wider text-rose-300">
                  🚨 Urgent 0–3 Day Reminders (Last Date • Admit Card • Exam)
                </p>
                <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-black text-white">
                  {urgentRemindersList.length} Active
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {urgentRemindersList.map((rem, idx) => (
                  <button
                    key={`banner-${rem.job.id}-${rem.examDate}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveView("applications");
                      setFilterMode("all");
                      setSearchQuery(rem.job.title);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-500/45 bg-slate-950/80 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20 transition cursor-pointer"
                  >
                    <span>{rem.badge?.label}</span>
                    <span className="text-white">• {rem.job.title}</span>
                    <span className="font-mono text-[11px] text-rose-300">
                      ({formatReadableDate(rem.examDate)})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

        {/* Top 4 KPI Summary Cards (hidden on standalone Job Entry, Job Database, and Recruitment News tabs) */}
        {activeView !== "dashboard" &&
          activeView !== "database" &&
          activeView !== "recruitment-news" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Applications
                </p>
                <p className="mt-1 text-2xl font-black text-white">
                  {jobs.length}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Organized by Date &amp; Exam Section
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 text-lg">
                🗂️
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
                  Scheduled Exams
                </p>
                <p className="mt-1 text-2xl font-black text-amber-300">
                  {scheduledExamsList.length}
                </p>
                <p className="mt-0.5 text-[11px] text-amber-200/60">
                  Confirmed exam dates detected
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 text-lg">
                📅
              </div>
            </div>

            <div className="rounded-2xl border border-purple-500/30 bg-purple-500/5 p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-300/90">
                  Job Categories
                </p>
                <p className="mt-1 text-2xl font-black text-purple-300">
                  {populatedCategories.length}
                </p>
                <p className="mt-0.5 text-[11px] text-purple-200/60">
                  Active government exam sections
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/15 text-purple-300 text-lg">
                🏛️
              </div>
            </div>

            <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300/90">
                  Notification PDFs
                </p>
                <p className="mt-1 text-2xl font-black text-blue-300">
                  {totalPdfs}
                </p>
                <p className="mt-0.5 text-[11px] text-blue-200/60">
                  Scanned word-by-word
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300 text-lg">
                📄
              </div>
            </div>
          </div>
        )}

        {/* VIEW 1A: STANDALONE JOB ENTRY TAB (NOTHING ELSE IS DISPLAYED HERE) */}
        {activeView === "dashboard" && (
          <div className="max-w-5xl mx-auto min-w-0">
            <JobForm
              onJobCreated={(updatedJobs, createdTitle) => {
                setJobs(updatedJobs);
                const msg = `Confirmed & saved "${createdTitle}" — PDF scanned & Exam Notification created.`;
                appendLog(msg, "create");
                showToast(msg);
              }}
            />
          </div>
        )}

        {/* VIEW 1B: STORED JOB CARDS TAB (ALL / EXAM SCHEDULED / HAS LOGIN / JOB CATEGORY) */}
        {activeView === "applications" && (
          <div className="space-y-6 min-w-0">
            {/* =============================================================== */}
            {/* JOB CATEGORY TAB SECTION (AFTER HAS LOGIN TAB)                  */}
            {/* =============================================================== */}
            {filterMode === "category" ? (
              <section
                aria-labelledby="job-category-tab-heading"
                className="space-y-6"
              >
                <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
                    <div>
                      <h3
                        id="job-category-tab-heading"
                        className="text-base font-extrabold text-white"
                      >
                        Job Category ({populatedCategories.length})
                      </h3>
                      <p className="text-xs text-slate-400">
                        Displaying the categories assigned to the jobs you have
                        added. Click on any category below to reveal all the job
                        cards associated with it.
                      </p>
                    </div>

                    {selectedCategory && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(null)}
                        className="btn-danger"
                      >
                        ✕ Hide Category Job Cards
                      </button>
                    )}
                  </div>

                  {populatedCategories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-8 text-center">
                      <p className="text-sm font-bold text-slate-200">
                        No job categories have been populated yet.
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Once one or more job cards are created under a specific
                        category (such as SSC, Banking, Railways, WBPSC, etc.),
                        that category will automatically become visible here.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                      {populatedCategories.map((cat) => {
                        const count = categoryCounts.get(cat.id) ?? 0;
                        const isSelected = selectedCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            aria-expanded={isSelected}
                            onClick={() =>
                              setSelectedCategory((prev) =>
                                prev === cat.id ? null : cat.id
                              )
                            }
                            className={`text-left rounded-2xl border p-4 transition flex flex-col justify-between gap-3 cursor-pointer ${
                              isSelected
                                ? `${cat.badgeClass} shadow-lg ring-1 ring-white/20`
                                : "border-slate-800 bg-slate-950/80 hover:border-slate-700 hover:bg-slate-900"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 border border-slate-800 p-1.5">
                                  <CategoryIcon
                                    categoryId={cat.id}
                                    className="h-7 w-7 shrink-0"
                                  />
                                </span>
                                <div className="min-w-0">
                                  <h4 className="text-sm font-extrabold text-white truncate">
                                    {cat.shortLabel}
                                  </h4>
                                  <p className="text-[11px] text-slate-400 truncate">
                                    {cat.agencyName}
                                  </p>
                                </div>
                              </div>

                              <span className="shrink-0 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs font-extrabold text-sky-300">
                                {count} {count === 1 ? "Job" : "Jobs"}
                              </span>
                            </div>

                            <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px] font-semibold">
                              <span
                                className={
                                  isSelected
                                    ? "text-white"
                                    : "text-sky-400"
                                }
                              >
                                {isSelected
                                  ? "▼ Showing Associated Job Cards Below"
                                  : "▶ Click to Reveal Associated Job Cards"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Reveal all job cards associated with the clicked category */}
                {selectedCategory && (
                  <div className="space-y-5">
                    {(() => {
                      const activeCat = getExamCategoryById(selectedCategory);
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold ${activeCat.badgeClass}`}
                            >
                              <CategoryIcon
                                categoryId={activeCat.id}
                                className="h-4 w-4 shrink-0"
                              />
                              <span>{activeCat.shortLabel}</span>
                            </span>
                            <h4 className="text-sm font-extrabold text-white">
                              {activeCat.label}
                            </h4>
                          </div>
                          <span className="text-xs font-semibold text-slate-400">
                            Showing {filteredJobs.length} associated job{" "}
                            {filteredJobs.length === 1 ? "card" : "cards"}
                          </span>
                        </div>
                      );
                    })()}

                    {groupedByDate.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-xs text-slate-400">
                        No job cards in this category match your search query.
                      </div>
                    ) : (
                      <div className="space-y-8">
                        {groupedByDate.map(([dateKey, dateJobs]) => (
                          <div key={dateKey} className="space-y-4">
                            <div className="flex items-center gap-3">
                              <div className="inline-flex items-center gap-2.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-1.5 text-xs font-extrabold tracking-wide text-sky-300 shadow">
                                <span>🗓️ {formatGroupDateHeading(dateKey)}</span>
                                <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] text-sky-100">
                                  {dateJobs.length}{" "}
                                  {dateJobs.length === 1
                                    ? "Application"
                                    : "Applications"}
                                </span>
                              </div>
                              <div className="h-px flex-1 bg-slate-800" />
                            </div>

                            <div className="space-y-3.5 pl-0 sm:pl-4 border-l-0 sm:border-l-2 sm:border-slate-700/80">
                              {dateJobs.map((job) => (
                                <JobCard
                                  key={job.id}
                                  job={job}
                                  serialNumber={job.id}
                                  onJobsUpdated={handleJobsUpdated}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : (
              /* Date-Organized Job Entries (for All / Exam Scheduled / Has Login tabs) */
              <section
                aria-labelledby="date-organized-heading"
                className="space-y-5"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3
                      id="date-organized-heading"
                      className="text-base font-extrabold text-white"
                    >
                      Saved Job Entries (Organized by Date)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Each entry displays its Government Exam Section,
                      word-by-word PDF bullet points (with Bengali translation),
                      and its dedicated{" "}
                      <strong className="text-amber-300">
                        Exam Notification Section
                      </strong>{" "}
                      directly underneath it.
                    </p>
                  </div>
                </div>

                {groupedByDate.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
                    <p className="text-base font-bold text-slate-200">
                      {jobs.length === 0
                        ? "Your JobLocker Portal is ready for your first entry."
                        : "No applications match your current filter."}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 max-w-md mx-auto">
                      {jobs.length === 0
                        ? "Enter a job title, choose or auto-detect the Government Exam Section, and drop the official notification PDF above."
                        : "Switch back to 'All' or clear your search query."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {groupedByDate.map(([dateKey, dateJobs]) => (
                      <div key={dateKey} className="space-y-4">
                        {/* Date Group Banner */}
                        <div className="flex items-center gap-3">
                          <div className="inline-flex items-center gap-2.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-1.5 text-xs font-extrabold tracking-wide text-sky-300 shadow">
                            <span>🗓️ {formatGroupDateHeading(dateKey)}</span>
                            <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] text-sky-100">
                              {dateJobs.length}{" "}
                              {dateJobs.length === 1
                                ? "Application"
                                : "Applications"}
                            </span>
                          </div>
                          <div className="h-px flex-1 bg-slate-800" />
                        </div>

                        {/* Job Entries + Dedicated Notification Sections Below Each */}
                        <div className="space-y-3.5 pl-0 sm:pl-4 border-l-0 sm:border-l-2 sm:border-slate-700/80">
                          {dateJobs.map((job) => (
                            <JobCard
                              key={job.id}
                              job={job}
                              serialNumber={job.id}
                              onJobsUpdated={handleJobsUpdated}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* VIEW 1C: MASTER JOB APPLICATION DATABASE TABLE (ONLY THE TABLE) */}
        {activeView === "database" && (
          <section aria-label="Job Application Master Database">
            {databaseRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/50 p-10 text-center">
                <p className="text-sm font-bold text-slate-200">
                  {jobs.length === 0
                    ? "No job records stored in the database yet."
                    : "No database records match your search query."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800/90 bg-slate-950/80 shadow-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-800 bg-slate-950 text-slate-300 uppercase tracking-wider text-[11px] font-extrabold">
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        Serial No.
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        Card ID &amp; Short Job Name
                      </th>
                      <th className="py-3.5 px-4 min-w-[220px]">
                        Full Job Title / Post
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        Exam Section
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        Created On (DB Entry)
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        Applied Date
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        Exam Date / Status
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-right">
                        Files &amp; Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {databaseRows.map((job, idx) => {
                      const serialStr = `#${String(idx + 1).padStart(2, "0")}`;
                      const cardIdStr = `#JL-${String(job.id).padStart(4, "0")}`;
                      const shortName = formatShortJobName(job.title);
                      const cat = getExamCategoryById(job.exam_category);
                      const scheduledNotif = job.notifications.find(
                        (n) => n.exam_date && n.exam_date.trim() !== ""
                      );
                      const countdown = getCountdownBadge(
                        scheduledNotif?.exam_date || null
                      );
                      const pdfUrl = job.pdf_filename
                        ? `/api/uploads/${encodeURIComponent(job.pdf_filename)}`
                        : null;

                      return (
                        <tr
                          key={job.id}
                          className="transition hover:bg-slate-900/80"
                        >
                          {/* 1. Serial No. */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs font-extrabold text-white">
                              {serialStr}
                            </span>
                          </td>

                          {/* 2. Card ID + Short Job Name beside it */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="rounded-lg bg-indigo-600 px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-wider text-[#ffffff] shadow-sm">
                                {cardIdStr}
                              </span>
                              <span
                                title={job.title}
                                className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-sky-300"
                              >
                                {shortName}
                              </span>
                            </div>
                          </td>

                          {/* 3. Full Job Title */}
                          <td className="py-3.5 px-4">
                            <p className="font-extrabold text-white leading-snug">
                              {job.title}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate max-w-xs">
                              {cat.agencyName}
                            </p>
                          </td>

                          {/* 4. Exam Category / Section */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${cat.badgeClass}`}
                            >
                              <CategoryIcon
                                categoryId={cat.id}
                                className="h-4 w-4 shrink-0"
                              />
                              <span>{cat.shortLabel}</span>
                            </span>
                          </td>

                          {/* 5. Created On (Database Timestamp) */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-200">
                              {formatCreatedAtDate(job.created_at)}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">
                              {formatCreatedAtTime(job.created_at)}
                            </div>
                          </td>

                          {/* 6. Applied Date */}
                          <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-slate-200">
                            🗓️ {formatReadableDate(job.applied_date)}
                          </td>

                          {/* 7. Exam Date / Status */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {scheduledNotif?.exam_date ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                                  📅{" "}
                                  {formatReadableDate(scheduledNotif.exam_date)}
                                </span>
                                {countdown && (
                                  <div>
                                    <span
                                      className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${countdown.className}`}
                                    >
                                      {countdown.label}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-ping" />
                                Monitoring Portal
                              </span>
                            )}
                          </td>

                          {/* 8. Files & Jump to Card Action */}
                          <td className="py-3.5 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {pdfUrl && (
                                <a
                                  href={pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    job.pdf_original_name ||
                                    "Open Notification PDF"
                                  }
                                  className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20 transition"
                                >
                                  📄 PDF
                                </a>
                              )}
                              {job.website_url && (
                                <a
                                  href={job.website_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 transition"
                                >
                                  Portal ↗
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchQuery(job.title);
                                  setFilterMode("all");
                                  setActiveView("applications");
                                }}
                                className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-bold text-indigo-300 hover:bg-indigo-500/25 transition cursor-pointer"
                              >
                                View Card →
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* VIEW 1D: LIVE GOOGLE RECRUITMENT NEWS & NOTIFICATIONS */}
        {activeView === "recruitment-news" && (
          <RecruitmentNewsFeed
            globalSearchQuery={searchQuery}
            candidateProfile={candidateProfile}
            savedJobTitles={jobs.map((j) => j.title)}
            onJobSaved={handleJobsUpdated}
          />
        )}

        {/* VIEW 2: SCHEDULED EXAM RADAR */}
        {activeView === "exam-radar" && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
              <h3 className="text-base font-bold text-white">
                All Scheduled Exam Dates &amp; Notifications
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Chronological view of all jobs with scheduled or tentative exam
                dates.
              </p>

              <div className="mt-5 space-y-4">
                {jobs.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No job entries saved yet.
                  </p>
                ) : (
                  jobs.map((job, idx) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      serialNumber={idx + 1}
                      onJobsUpdated={handleJobsUpdated}
                    />
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* VIEW 3: PDF ARCHIVE */}
        {activeView === "pdfs" && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Uploaded Official Notification PDFs
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                All notification PDFs organized by job entry and exam section.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs
                .filter((j) => Boolean(j.pdf_filename))
                .map((job) => {
                  const pdfUrl = `/api/uploads/${encodeURIComponent(job.pdf_filename!)}`;
                  const cat = getExamCategoryById(job.exam_category);
                  return (
                    <div
                      key={job.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-sky-400">
                            Applied: {job.applied_date}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold ${cat.badgeClass}`}
                          >
                            <CategoryIcon
                              categoryId={cat.id}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            <span>{cat.shortLabel}</span>
                          </span>
                        </div>
                        <h4 className="mt-2 text-sm font-bold text-white">
                          {job.title}
                        </h4>
                        <p className="mt-1 truncate text-xs text-slate-400">
                          {job.pdf_original_name}
                        </p>
                      </div>
                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center rounded-xl bg-sky-500/15 border border-sky-500/30 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                      >
                        Open Notification PDF ↗
                      </a>
                    </div>
                  );
                })}
              {totalPdfs === 0 && (
                <p className="text-xs text-slate-400 col-span-full">
                  No PDFs uploaded yet. Upload a notification PDF in the + Job
                  Entry tab.
                </p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
