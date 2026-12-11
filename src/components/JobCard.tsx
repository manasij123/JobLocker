"use client";

import React, { useState, useRef, useId } from "react";
import type { JobWithNotifications, ExamBulletCategory } from "@/lib/db";
import CategoryIcon from "./CategoryIcon";
import FileSearchLoader from "./FileSearchLoader";
import {
  INDIAN_GOV_EXAM_CATEGORIES,
  getExamCategoryById,
} from "@/lib/examCategories";

const MASTER_VAULT_PASSWORD = "M@n@$!j#081199";

function getCategoryAccentBorderColor(categoryId: string): string {
  switch (categoryId) {
    case "SSC":
      return "#2563eb";
    case "BANKING":
      return "#059669";
    case "RAILWAY":
      return "#ea580c";
    case "WBPSC":
      return "#9333ea";
    case "WB_POLICE":
      return "#e11d48";
    case "UPSC":
      return "#d97706";
    case "DEFENCE":
      return "#0d9488";
    case "TEACHING":
      return "#4f46e5";
    case "PSU_TECH":
      return "#0891b2";
    case "STATE_PSC":
      return "#c026d3";
    case "JUDICIARY_LAW":
      return "#ca8a04";
    case "MEDICAL_HEALTH":
      return "#65a30d";
    case "POSTAL_CENTRAL":
      return "#db2777";
    default:
      return "#0284c7";
  }
}

interface JobCardProps {
  job: JobWithNotifications;
  serialNumber?: number;
  onJobsUpdated: (jobs: JobWithNotifications[], logMsg?: string) => void;
}

export function getCountdownBadge(examDateStr: string | null) {
  if (!examDateStr) return null;
  const target = new Date(`${examDateStr}T00:00:00`);
  if (isNaN(target.getTime())) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      diffDays,
      label: `Completed (${Math.abs(diffDays)}d ago)`,
      className: "border-slate-700 bg-slate-800/90 text-slate-300",
    };
  }
  if (diffDays === 0) {
    return {
      diffDays,
      label: "EXAM TODAY!",
      className:
        "border-rose-500/60 bg-rose-500/20 text-rose-200 animate-pulse",
    };
  }
  if (diffDays <= 7) {
    return {
      diffDays,
      label: `${diffDays} day${diffDays === 1 ? "" : "s"} left!`,
      className: "border-amber-500/60 bg-amber-500/20 text-amber-200",
    };
  }
  return {
    diffDays,
    label: `${diffDays} days remaining`,
    className: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
  };
}

export function getReminderCountdownBadge(
  dateStr: string | null,
  source?: string
) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (isNaN(target.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  const isLastDate = source === "reminder-last-date";
  const isAdmitCard = source === "reminder-admit-card";
  const prefix = isLastDate
    ? "⏳ LAST DATE"
    : isAdmitCard
      ? "🎫 ADMIT CARD"
      : "📅 EXAM";

  if (diffDays < 0) {
    return {
      diffDays,
      isUrgent: false,
      label: isLastDate
        ? `Closed ${Math.abs(diffDays)}d ago`
        : isAdmitCard
          ? `Released ${Math.abs(diffDays)}d ago`
          : `Passed (${Math.abs(diffDays)}d ago)`,
      className: "border-slate-700 bg-slate-800/80 text-slate-400",
    };
  }
  if (diffDays === 0) {
    return {
      diffDays,
      isUrgent: true,
      label: `🚨 ${prefix} TODAY!`,
      className:
        "border-rose-500/80 bg-rose-600/30 text-rose-200 animate-pulse font-black",
    };
  }
  if (diffDays <= 3) {
    return {
      diffDays,
      isUrgent: true,
      label: `🚨 ${prefix} IN ${diffDays} DAY${diffDays === 1 ? "" : "S"}!`,
      className:
        "border-rose-500/75 bg-rose-500/25 text-rose-200 animate-pulse font-black",
    };
  }
  if (diffDays <= 7) {
    return {
      diffDays,
      isUrgent: false,
      label: `${prefix} in ${diffDays}d`,
      className: "border-amber-500/60 bg-amber-500/20 text-amber-200",
    };
  }
  return {
    diffDays,
    isUrgent: false,
    label: `${prefix}: ${diffDays}d left`,
    className: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
  };
}

export function formatReadableDate(dateStr: string) {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function sourceBadgeLabel(source: string) {
  switch (source) {
    case "ai-pdf":
      return "AI PDF Analysis";
    case "pdf-scan":
      return "Word-by-Word PDF Scanner";
    case "web-scan":
      return "Portal Website Scan";
    case "reminder-last-date":
      return "⏳ Form Last Date";
    case "reminder-admit-card":
      return "🎫 Admit Card Alert";
    case "manual":
      return "Scheduled Alert";
    default:
      return "Auto Monitor";
  }
}

function getCategoryStyle(category: ExamBulletCategory["category"]) {
  switch (category) {
    case "for_exam":
      return {
        headingText: "text-sky-300",
        headingDot: "bg-sky-400",
        pointDot: "bg-slate-400",
      };
    case "to_pass":
      return {
        headingText: "text-emerald-300",
        headingDot: "bg-emerald-400",
        pointDot: "bg-slate-400",
      };
    case "after_exam":
      return {
        headingText: "text-purple-300",
        headingDot: "bg-purple-400",
        pointDot: "bg-slate-400",
      };
  }
}

function formatBulletHeading(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/^[📋🎯🏆✦•.\-\s]+/u, "")
    .replace(/[:\-\s]+$/u, "")
    .trim();
  return `${cleaned}:-`;
}

export default function JobCard({
  job,
  serialNumber,
  onJobsUpdated,
}: JobCardProps) {
  // Compact/Expanded state for the entire Job Card (collapsed by default)
  const [isCardExpanded, setIsCardExpanded] = useState(false);

  // Both Login ID and Password are locked behind MASTER_VAULT_PASSWORD
  const [isCredentialsUnlocked, setIsCredentialsUnlocked] = useState(false);
  const [showUnlockPrompt, setShowUnlockPrompt] = useState(false);
  const [masterPassInput, setMasterPassInput] = useState("");
  const [masterPassError, setMasterPassError] = useState<string | null>(null);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [newReminderType, setNewReminderType] = useState<
    "manual" | "reminder-last-date" | "reminder-admit-card"
  >("reminder-last-date");
  const [newExamDate, setNewExamDate] = useState("");
  const [newNotifMessage, setNewNotifMessage] = useState("");
  const [isSavingNotif, setIsSavingNotif] = useState(false);

  // Language state for the Word-by-Word Extracted Bullet Points ('en' | 'bn')
  const [bulletLang, setBulletLang] = useState<"en" | "bn">("en");
  const [isTranslating, setIsTranslating] = useState(false);
  const [showBulletsExpanded, setShowBulletsExpanded] = useState(false);

  // Edit state for existing Job Card
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editSaved, setEditSaved] = useState(false);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState(job.title);
  const [editExamCategory, setEditExamCategory] = useState(
    job.exam_category || "OTHER_GOVT"
  );
  const [editAppliedDate, setEditAppliedDate] = useState(job.applied_date);
  const [editWebsiteUrl, setEditWebsiteUrl] = useState(job.website_url || "");
  const [editLoginId, setEditLoginId] = useState("");
  const [editLoginPassword, setEditLoginPassword] = useState("");
  const [editPdfFile, setEditPdfFile] = useState<File | null>(null);

  const pdfDialogRef = useRef<HTMLDialogElement>(null);
  const confirmDeleteDialogRef = useRef<HTMLDialogElement>(null);
  const dialogHeadingId = useId();
  const deleteDialogHeadingId = useId();
  const masterInputId = useId();

  const pdfUrl = job.pdf_filename
    ? `/api/uploads/${encodeURIComponent(job.pdf_filename)}`
    : null;

  const categoryMeta = getExamCategoryById(job.exam_category);

  const scheduledNotification = job.notifications.find(
    (n) =>
      n.exam_date &&
      n.exam_date.trim() !== "" &&
      n.source !== "reminder-last-date" &&
      n.source !== "reminder-admit-card"
  );
  const countdown = getCountdownBadge(
    scheduledNotification?.exam_date ?? null
  );

  // Find urgent (0-3 days) Last Date / Admit Card / Exam reminders for header highlight
  const urgentAlerts = job.notifications
    .filter((n) => n.exam_date && n.exam_date.trim() !== "")
    .map((n) => ({
      notif: n,
      badge: getReminderCountdownBadge(n.exam_date, n.source),
    }))
    .filter((entry) => entry.badge && entry.badge.isUrgent);

  const activeBullets: ExamBulletCategory[] =
    bulletLang === "bn" && job.bullets_bn && job.bullets_bn.length > 0
      ? job.bullets_bn
      : job.bullets_en || [];

  function handleUnlockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (masterPassInput === MASTER_VAULT_PASSWORD) {
      setIsCredentialsUnlocked(true);
      setShowUnlockPrompt(false);
      setMasterPassInput("");
      setMasterPassError(null);
      setJustUnlocked(true);
      window.setTimeout(() => setJustUnlocked(false), 1200);
    } else {
      setMasterPassError("Incorrect master password. Access denied.");
    }
  }

  function handleLockCredentials() {
    setIsCredentialsUnlocked(false);
    setShowUnlockPrompt(false);
    setMasterPassInput("");
    setMasterPassError(null);
  }

  async function copyToClipboard(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleToggleBengali() {
    setShowBulletsExpanded(true);
    if (bulletLang === "bn") {
      setBulletLang("en");
      return;
    }

    if (job.bullets_bn && job.bullets_bn.length > 0) {
      setBulletLang("bn");
      return;
    }

    setIsTranslating(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "translate-bn", job_id: job.id }),
      });
      const data = await res.json();
      if (res.ok && data.jobs) {
        onJobsUpdated(
          data.jobs,
          `Translated bullet points to Bengali (বাংলা) for "${job.title}".`
        );
        setBulletLang("bn");
      }
    } finally {
      setIsTranslating(false);
    }
  }

  async function handleScanNow() {
    setIsScanning(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "scan", job_id: job.id }),
      });
      const data = await res.json();
      if (res.ok && data.jobs) {
        const foundDate = data.scanResult?.examDate;
        onJobsUpdated(
          data.jobs,
          foundDate
            ? `🔔 Exam Date Detected (${foundDate}) for "${job.title}"!`
            : `AI Website & PDF Search completed for "${job.title}" — monitoring for exam date announcement.`
        );
      }
    } finally {
      setIsScanning(false);
    }
  }

  async function handleAddNotification(e: React.FormEvent) {
    e.preventDefault();
    if (!newExamDate && !newNotifMessage.trim()) return;
    setIsSavingNotif(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          job_id: job.id,
          exam_date: newExamDate || null,
          source: newReminderType,
          message: newNotifMessage.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.jobs) {
        onJobsUpdated(
          data.jobs,
          `Updated scheduled exam date for "${job.title}"`
        );
        setNewExamDate("");
        setNewNotifMessage("");
        setShowAddSchedule(false);
      }
    } finally {
      setIsSavingNotif(false);
    }
  }

  async function handleDeleteNotification(notifId: number) {
    const res = await fetch(`/api/notifications?id=${notifId}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.jobs) {
      onJobsUpdated(data.jobs);
    }
  }

  function handleToggleEdit() {
    if (!isEditing) {
      setIsCardExpanded(true);
      setEditTitle(job.title);
      setEditExamCategory(job.exam_category || "OTHER_GOVT");
      setEditAppliedDate(job.applied_date);
      setEditWebsiteUrl(job.website_url || "");
      // Pre-fill Login ID & Password only if unlocked or if none were saved yet
      const canShowCreds =
        isCredentialsUnlocked || (!job.login_id && !job.login_password);
      setEditLoginId(canShowCreds ? job.login_id || "" : "");
      setEditLoginPassword(canShowCreds ? job.login_password || "" : "");
      setEditPdfFile(null);
      setEditError(null);
    }
    setIsEditing((prev) => !prev);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTitle.trim()) {
      setEditError("Job title cannot be empty.");
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    try {
      const formData = new FormData();
      formData.append("title", editTitle.trim());
      formData.append("exam_category", editExamCategory);
      formData.append("applied_date", editAppliedDate);
      formData.append("website_url", editWebsiteUrl.trim());

      const canEditCreds =
        isCredentialsUnlocked || (!job.login_id && !job.login_password);
      if (canEditCreds) {
        formData.append("login_id", editLoginId.trim());
        formData.append("login_password", editLoginPassword.trim());
      } else {
        if (editLoginId.trim() !== "") {
          formData.append("login_id", editLoginId.trim());
        }
        if (editLoginPassword.trim() !== "") {
          formData.append("login_password", editLoginPassword.trim());
        }
      }

      if (editPdfFile) {
        formData.append("pdf", editPdfFile);
      }

      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to update job card.");
      }

      if (data.jobs) {
        const updatedCat = getExamCategoryById(editExamCategory);
        const savedTitle = editTitle.trim();
        // Show green "✓ Saved" confirmation, then close the editor
        setEditSaved(true);
        window.setTimeout(() => {
          setEditSaved(false);
          setIsEditing(false);
          setEditPdfFile(null);
          onJobsUpdated(
            data.jobs,
            `Updated "${savedTitle}" (${updatedCat.shortLabel})`
          );
        }, 900);
      }
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Failed to save changes."
      );
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDeleteJob() {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.jobs) {
        confirmDeleteDialogRef.current?.close();
        onJobsUpdated(data.jobs, `Deleted entry "${job.title}"`);
      }
    } finally {
      setIsDeleting(false);
    }
  }

  const accentColor = getCategoryAccentBorderColor(categoryMeta.id);

  return (
    <article
      style={{ borderLeftColor: accentColor }}
      className="job-card-frame card-clip rounded-2xl transition"
    >
      {(isScanning || isSavingEdit) && (
        <FileSearchLoader
          fullScreen
          message={
            isScanning
              ? `Searching Official Website & PDF for "${job.title}"...`
              : `Updating & Scanning "${job.title}"...`
          }
          subMessage="Scanning document files and official recruitment notices on the server"
        />
      )}

      {/* Top Portal Dossier Strip */}
      <div className="job-card-header flex items-center justify-between gap-3 px-5 py-3 text-xs">
        <div className="tag-row min-w-0 flex-1">
          <span
            style={{ backgroundColor: accentColor }}
            className="rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-wider text-[#ffffff] shadow-sm"
          >
            #JL-{String(serialNumber ?? job.id).padStart(4, "0")}
          </span>
          <button
            type="button"
            onClick={handleToggleEdit}
            title="Click to change Government Exam Category or edit job details"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-bold transition hover:brightness-125 cursor-pointer ${categoryMeta.badgeClass}`}
          >
            <CategoryIcon
              categoryId={categoryMeta.id}
              className="h-4 w-4 shrink-0"
            />
            <span>{categoryMeta.shortLabel}</span>
            <span className="opacity-70 text-[10px]">✎</span>
          </button>
          <span className="text-slate-600">•</span>
          <span className="font-semibold text-slate-200">
            Applied on {formatReadableDate(job.applied_date)}
          </span>
          {urgentAlerts.map(({ notif, badge }) =>
            badge ? (
              <span
                key={`urgent-${notif.id}`}
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] ${badge.className}`}
              >
                {badge.label}
              </span>
            ) : null
          )}
          {isCardExpanded && job.pdf_word_count > 0 && (
            <>
              <span className="text-slate-600">•</span>
              <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                ✓ {job.pdf_word_count.toLocaleString()} PDF Words Scanned
              </span>
            </>
          )}
          {isCardExpanded && job.website_url && (
            <>
              <span className="text-slate-600">•</span>
              <a
                href={job.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:text-sky-300 underline"
              >
                Official Portal ↗
              </a>
            </>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {isCardExpanded && (
            <>
              {isEditing ? (
                <button
                  type="button"
                  aria-expanded={isEditing}
                  onClick={handleToggleEdit}
                  className="btn-danger !px-3 !py-1 !text-[11px] whitespace-nowrap"
                >
                  ✕ Cancel
                </button>
              ) : (
                <button
                  type="button"
                  aria-expanded={isEditing}
                  onClick={handleToggleEdit}
                  className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20 transition cursor-pointer whitespace-nowrap"
                >
                  ✏️ Edit
                </button>
              )}

              <button
                type="button"
                onClick={() => confirmDeleteDialogRef.current?.showModal()}
                className="btn-danger !px-3 !py-1 !text-[11px] whitespace-nowrap"
                aria-label={`Delete ${job.title}`}
              >
                Delete
              </button>
            </>
          )}

          <button
            type="button"
            aria-expanded={isCardExpanded}
            onClick={() => setIsCardExpanded((prev) => !prev)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-800 transition cursor-pointer whitespace-nowrap"
          >
            {isCardExpanded ? "Hide Details ▲" : "Expand Details ▼"}
          </button>
        </div>
      </div>

      {/* Main Entry Section: Job Title (Always Visible) */}
      <div className="px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div
              style={{ borderColor: accentColor }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 bg-slate-950 p-1.5 shadow-sm"
            >
              <CategoryIcon
                categoryId={categoryMeta.id}
                className="h-7 w-7 shrink-0"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  {job.title}
                </h3>
                <span className="rounded-md border border-slate-700/80 bg-slate-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {categoryMeta.agencyName}
                </span>
              </div>
              {isCardExpanded && (
                <p className="text-xs text-slate-400">
                  {job.pdf_original_name
                    ? `Official Notification PDF: ${job.pdf_original_name}`
                    : "No notification PDF uploaded — monitoring by job title & portal URL"}
                </p>
              )}
            </div>
          </div>

          {/* PDF Actions (shown when expanded) */}
          {isCardExpanded && (
            <div className="flex flex-wrap items-center gap-2">
              {pdfUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => pdfDialogRef.current?.showModal()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition cursor-pointer"
                  >
                    📄 View Notification PDF
                  </button>
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
                  >
                    Open Tab ↗
                  </a>
                </>
              ) : (
                <span className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-500">
                  No PDF File
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Smooth Ease Animated Expandable Details Section */}
      <div
        aria-hidden={!isCardExpanded}
        className={`job-card-expandable ${isCardExpanded ? "is-open" : ""}`}
      >
        <div className="job-card-expandable-inner">
          <div className="px-4 pb-5 sm:px-5 sm:pb-6 space-y-4">
            {/* INLINE EDIT PANEL FOR EXISTING JOB CARDS */}
            {isEditing && (
          <form
            onSubmit={handleSaveEdit}
            className="rounded-2xl border border-sky-500/40 bg-slate-950/95 p-4 sm:p-5 space-y-4 shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  ✏️ Edit Saved Job Dossier (#JL-{String(job.id).padStart(4, "0")})
                </h4>
                <p className="text-[11px] text-slate-400">
                  Update the Job Title, Indian Government Exam Category, Applied Date, Portal URL, Credentials, or Notification PDF.
                </p>
              </div>
            </div>

            {editError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200">
                ⚠️ {editError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`edit-title-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Job Title / Exam Name <span className="text-rose-400">*</span>
                </label>
                <input
                  id={`edit-title-${job.id}`}
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`edit-category-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Government Exam Section / Category
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900">
                    <CategoryIcon
                      categoryId={
                        editExamCategory === "AUTO"
                          ? categoryMeta.id
                          : editExamCategory
                      }
                      className="h-5 w-5 shrink-0"
                    />
                  </div>
                  <select
                    id={`edit-category-${job.id}`}
                    value={editExamCategory}
                    onChange={(e) => setEditExamCategory(e.target.value)}
                    className="flex-1 min-w-0 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100"
                  >
                    <option value="AUTO">
                      [AUTO] Auto-Detect Category from Title / PDF
                    </option>
                    {INDIAN_GOV_EXAM_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon} {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`edit-date-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Application Date
                </label>
                <input
                  id={`edit-date-${job.id}`}
                  type="date"
                  required
                  value={editAppliedDate}
                  onChange={(e) => setEditAppliedDate(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`edit-url-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Official Portal Website URL
                </label>
                <input
                  id={`edit-url-${job.id}`}
                  type="url"
                  value={editWebsiteUrl}
                  onChange={(e) => setEditWebsiteUrl(e.target.value)}
                  placeholder="https://ssc.gov.in or https://psc.wb.gov.in"
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`edit-login-id-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Portal Login ID / Registration No.
                </label>
                <input
                  id={`edit-login-id-${job.id}`}
                  type="text"
                  value={editLoginId}
                  onChange={(e) => setEditLoginId(e.target.value)}
                  placeholder={
                    !isCredentialsUnlocked && job.login_id
                      ? "Locked (Unlock vault or type new ID to overwrite)"
                      : "Enter Registration / Roll / User ID"
                  }
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`edit-login-pass-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Portal Password
                </label>
                <input
                  id={`edit-login-pass-${job.id}`}
                  type="password"
                  value={editLoginPassword}
                  onChange={(e) => setEditLoginPassword(e.target.value)}
                  placeholder={
                    !isCredentialsUnlocked && job.login_password
                      ? "Locked (Unlock vault or type new password to overwrite)"
                      : "Enter Portal Password"
                  }
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1">
                <label
                  htmlFor={`edit-pdf-${job.id}`}
                  className="text-xs font-bold text-slate-200"
                >
                  Upload / Replace Notification PDF (Optional — auto-rescans word-by-word)
                </label>
                <input
                  id={`edit-pdf-${job.id}`}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setEditPdfFile(e.target.files?.[0] || null)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-500/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-sky-300"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={editSaved}
                className="btn-danger"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit || editSaved}
                className={`btn-success ${editSaved ? "is-confirmed" : ""}`}
              >
                {editSaved ? (
                  <>
                    <span className="confirm-check">✓</span> Saved
                  </>
                ) : isSavingEdit ? (
                  "Saving..."
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </form>
            )}

            {/* MASTER-PASSWORD PROTECTED LOGIN ID & PASSWORD VAULT STRIP */}
            {(job.login_id || job.login_password) && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm">
                  {isCredentialsUnlocked ? "🔓" : "🔒"}
                </span>
                <span className="font-bold uppercase tracking-wider text-slate-300">
                  Saved Login ID &amp; Password Vault
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    isCredentialsUnlocked
                      ? `bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 ${
                          justUnlocked ? "is-confirmed" : ""
                        }`
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  }`}
                >
                  {isCredentialsUnlocked ? (
                    <>
                      <span className="confirm-check">✓</span> UNLOCKED
                    </>
                  ) : (
                    "PASSWORD PROTECTED"
                  )}
                </span>
              </div>

              {isCredentialsUnlocked ? (
                <button
                  type="button"
                  onClick={handleLockCredentials}
                  className="btn-danger !px-3 !py-1"
                >
                  🔒 Lock ID &amp; Password
                </button>
              ) : (
                <button
                  type="button"
                  aria-expanded={showUnlockPrompt}
                  onClick={() => {
                    setShowUnlockPrompt((prev) => !prev);
                    setMasterPassError(null);
                  }}
                  className={
                    showUnlockPrompt
                      ? "btn-danger !px-3 !py-1"
                      : "btn-success !px-3 !py-1"
                  }
                >
                  {showUnlockPrompt
                    ? "✕ Cancel"
                    : "🔑 Enter Master Password to Show ID & Password"}
                </button>
              )}
            </div>

            {/* Master Password Prompt */}
            {!isCredentialsUnlocked && showUnlockPrompt && (
              <form
                onSubmit={handleUnlockSubmit}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-slate-900/90 p-2.5"
              >
                <label
                  htmlFor={masterInputId}
                  className="text-xs font-semibold text-amber-200"
                >
                  Master Password:
                </label>
                <input
                  id={masterInputId}
                  type="password"
                  value={masterPassInput}
                  onChange={(e) => {
                    setMasterPassInput(e.target.value);
                    if (masterPassError) setMasterPassError(null);
                  }}
                  placeholder="Enter master password to reveal ID & Password"
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <button type="submit" className="btn-success">
                  ✓ Unlock Both
                </button>
                {masterPassError && (
                  <p className="w-full text-[11px] font-semibold text-rose-400 mt-1">
                    {masterPassError}
                  </p>
                )}
              </form>
            )}

            {/* Both Login ID and Password Boxes */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/70 px-3 py-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Portal Login ID / Reg No.
                  </span>
                  <code className="block truncate font-mono text-xs font-semibold text-sky-300 mt-0.5">
                    {job.login_id
                      ? isCredentialsUnlocked
                        ? job.login_id
                        : "••••••••••••"
                      : "Not provided"}
                  </code>
                </div>
                {job.login_id && isCredentialsUnlocked && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(job.login_id, "id")}
                    className={
                      copiedField === "id"
                        ? "btn-success is-confirmed !px-2.5 !py-1 !text-[11px]"
                        : "shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                    }
                  >
                    {copiedField === "id" ? (
                      <>
                        <span className="confirm-check">✓</span> Copied
                      </>
                    ) : (
                      "Copy ID"
                    )}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/70 px-3 py-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Portal Password
                  </span>
                  <code className="block truncate font-mono text-xs font-semibold text-amber-300 mt-0.5">
                    {job.login_password
                      ? isCredentialsUnlocked
                        ? job.login_password
                        : "••••••••••••"
                      : "Not provided"}
                  </code>
                </div>
                {job.login_password && isCredentialsUnlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(job.login_password, "password")
                    }
                    className={
                      copiedField === "password"
                        ? "btn-success is-confirmed !px-2.5 !py-1 !text-[11px]"
                        : "shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                    }
                  >
                    {copiedField === "password" ? (
                      <>
                        <span className="confirm-check">✓</span> Copied
                      </>
                    ) : (
                      "Copy Password"
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* WORD-BY-WORD EXTRACTED BULLET POINTS + BENGALI TRANSLATION BUTTON */}
        {/* ================================================================= */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 sm:p-5 space-y-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 ${
              showBulletsExpanded ? "border-b border-slate-800/90 pb-3.5" : ""
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-bold">
                  ✦
                </span>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                  {bulletLang === "bn"
                    ? "পিডিএফ থেকে সংগৃহীত গুরুত্বপূর্ণ তথ্য (পরীক্ষার জন্য, পাস করার কৌশল ও পরীক্ষার পরে)"
                    : "Word-by-Word PDF Key Information (For Exam • To Pass • After Exam)"}
                </h4>
              </div>
              <p className="text-[11px] text-slate-400">
                {bulletLang === "bn"
                  ? "বিজ্ঞপ্তির পিডিএফ শব্দ ধরে স্ক্যান করে স্বয়ংক্রিয়ভাবে বুলেট পয়েন্ট আকারে সাজানো হয়েছে।"
                  : `Automatically extracted bullet points from your notification PDF${job.pdf_word_count > 0 ? ` (${job.pdf_word_count.toLocaleString()} words scanned)` : ""}.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isTranslating}
                aria-pressed={bulletLang === "bn"}
                onClick={handleToggleBengali}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold shadow-sm transition cursor-pointer ${
                  bulletLang === "bn"
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-200 hover:from-amber-500/30 hover:to-orange-500/30"
                }`}
              >
                {isTranslating ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-200 border-t-transparent" />
                    Translating...
                  </>
                ) : bulletLang === "bn" ? (
                  <>Translate (Bengali &lt;---&gt; English)</>
                ) : (
                  <>Translate (English &lt;---&gt; Bengali)</>
                )}
              </button>

              <button
                type="button"
                aria-expanded={showBulletsExpanded}
                onClick={() => setShowBulletsExpanded((prev) => !prev)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                {showBulletsExpanded ? "Hide Bullets ▲" : "Show Bullets ▼"}
              </button>
            </div>
          </div>

          {showBulletsExpanded && (
            <div className="pt-1">
              {activeBullets.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400">
                  Click{" "}
                  <strong className="text-sky-300">
                    🔄 Re-Scan PDF &amp; Website
                  </strong>{" "}
                  below to extract word-by-word bullet points for this entry.
                </div>
              ) : (
                <ul className="space-y-2 text-xs leading-relaxed">
                  {activeBullets.map((section) => {
                    const style = getCategoryStyle(section.category);
                    return (
                      <React.Fragment key={section.category}>
                        {/* Section Heading Bullet Line ending with :- */}
                        <li className="flex items-start gap-2.5 pt-2 first:pt-0">
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.headingDot}`}
                            aria-hidden="true"
                          />
                          <span
                            className={`font-extrabold tracking-wide ${style.headingText}`}
                          >
                            {formatBulletHeading(section.title)}
                          </span>
                        </li>

                        {/* Extracted Bullet Points directly below */}
                        {section.points.map((point, idx) => (
                          <li
                            key={`${section.category}-${idx}`}
                            className="flex items-start gap-2.5 text-slate-200"
                          >
                            <span
                              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${style.pointDot}`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1">{point}</span>
                          </li>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
            </div>
          </div>

          {/* ===================================================================== */}
          {/* DEDICATED NOTIFICATION SECTION DIRECTLY BELOW THE CREATED JOB ENTRY   */}
          {/* ===================================================================== */}
          <section
            aria-label={`Exam Notifications for ${job.title}`}
        className={`border-t-2 px-5 py-4 sm:px-6 ${
          scheduledNotification
            ? "border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-slate-950 to-slate-950"
            : "border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-slate-950 to-slate-950"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="tag-row">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  scheduledNotification ? "bg-amber-400" : "bg-sky-400"
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  scheduledNotification ? "bg-amber-400" : "bg-sky-400"
                }`}
              />
            </span>

            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Dedicated Exam Notification Section
            </h4>

            {scheduledNotification?.exam_date ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-xs font-bold text-amber-200">
                📅 Scheduled Exam:{" "}
                {formatReadableDate(scheduledNotification.exam_date)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                📡 Auto-Scanning PDF &amp; Portal
              </span>
            )}

            {countdown && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${countdown.className}`}
              >
                ⏱️ {countdown.label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isScanning}
              onClick={handleScanNow}
              className="btn-success !px-3 !py-1.5"
            >
              {isScanning ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Searching Website &amp; PDF...
                </>
              ) : (
                <>🔍 AI Search Website for Exam Date</>
              )}
            </button>

            <button
              type="button"
              aria-expanded={showAddSchedule}
              onClick={() => setShowAddSchedule((prev) => !prev)}
              className={
                showAddSchedule
                  ? "btn-danger !px-3 !py-1.5"
                  : "inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition cursor-pointer"
              }
            >
              {showAddSchedule ? "✕ Cancel" : "⏰ Set Last Date / Admit / Exam"}
            </button>
          </div>
        </div>

        {showAddSchedule && (
          <form
            onSubmit={handleAddNotification}
            className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/95 p-3.5 sm:grid-cols-4"
          >
            <div className="flex flex-col gap-1">
              <label
                htmlFor={`reminder-type-${job.id}`}
                className="text-xs font-semibold text-slate-300"
              >
                Reminder Type
              </label>
              <select
                id={`reminder-type-${job.id}`}
                value={newReminderType}
                onChange={(e) =>
                  setNewReminderType(
                    e.target.value as
                      | "manual"
                      | "reminder-last-date"
                      | "reminder-admit-card"
                  )
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
              >
                <option value="reminder-last-date">⏳ Form Last Date</option>
                <option value="reminder-admit-card">🎫 Admit Card Date</option>
                <option value="manual">📅 Exam Date</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor={`exam-date-${job.id}`}
                className="text-xs font-semibold text-slate-300"
              >
                Target Date
              </label>
              <input
                id={`exam-date-${job.id}`}
                type="date"
                value={newExamDate}
                onChange={(e) => setNewExamDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor={`exam-note-${job.id}`}
                className="text-xs font-semibold text-slate-300"
              >
                Reminder Note (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  id={`exam-note-${job.id}`}
                  type="text"
                  value={newNotifMessage}
                  onChange={(e) => setNewNotifMessage(e.target.value)}
                  placeholder="e.g., Last date to pay fee / Download admit card"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={isSavingNotif}
                  className="btn-success"
                >
                  {isSavingNotif ? "Saving..." : "✓ Save Alert"}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="mt-3 space-y-2">
          {job.notifications.map((notif) => {
            const hasExamDate = Boolean(
              notif.exam_date && notif.exam_date.trim() !== ""
            );
            return (
              <div
                key={notif.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs transition ${
                  hasExamDate
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-100"
                    : "border-slate-800/90 bg-slate-900/70 text-slate-300"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="tag-row">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        hasExamDate
                          ? "bg-amber-400/20 text-amber-300"
                          : "bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      {sourceBadgeLabel(notif.source)}
                    </span>

                    {notif.exam_date && (
                      <span className="font-bold text-amber-200">
                        Exam Scheduled: {formatReadableDate(notif.exam_date)}
                      </span>
                    )}

                    <span className="text-[11px] text-slate-500">
                      • {notif.created_at}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">
                    {notif.message}
                  </p>
                </div>

                {job.notifications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteNotification(notif.id)}
                    className="btn-danger !px-2.5 !py-1 !text-[11px]"
                    aria-label="Dismiss notification"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            );
          })}
        </div>
          </section>
        </div>
      </div>

      {/* Native Modal Dialog for PDF Preview */}
      {pdfUrl && (
        <dialog
          ref={pdfDialogRef}
          aria-labelledby={dialogHeadingId}
          {...({ closedby: "any" } as React.DialogHTMLAttributes<HTMLDialogElement>)}
          className="m-auto h-[85vh] w-[92vw] max-w-5xl rounded-2xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl"
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div>
                <h2
                  id={dialogHeadingId}
                  className="text-sm font-semibold text-white"
                >
                  {job.title} — Official Notification PDF
                </h2>
                {job.pdf_original_name && (
                  <p className="text-xs text-slate-400">
                    {job.pdf_original_name}
                  </p>
                )}
              </div>
              <form method="dialog">
                <button type="submit" autoFocus className="btn-danger">
                  ✕ Close (Esc)
                </button>
              </form>
            </div>
            <div className="flex-1 bg-slate-950">
              <iframe
                src={pdfUrl}
                title={`Notification PDF for ${job.title}`}
                className="block h-full w-full border-0"
              />
            </div>
          </div>
        </dialog>
      )}

      {/* Native Confirmation Modal Dialog for Deleting Job Entry */}
      <dialog
        ref={confirmDeleteDialogRef}
        aria-labelledby={deleteDialogHeadingId}
        className="m-auto max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <h2
          id={deleteDialogHeadingId}
          className="text-base font-bold text-white"
        >
          Remove &ldquo;{job.title}&rdquo;?
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          This will permanently remove this job entry, its uploaded notification
          PDF, and its exam notifications.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <form method="dialog">
            <button
              type="submit"
              autoFocus
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Cancel
            </button>
          </form>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDeleteJob}
            className="btn-danger"
          >
            {isDeleting ? "Deleting..." : "Confirm Delete"}
          </button>
        </div>
      </dialog>
    </article>
  );
}
