"use client";

import React, { useState, useRef, useMemo } from "react";
import type { JobWithNotifications } from "@/lib/db";
import CategoryIcon from "./CategoryIcon";
import FileSearchLoader from "./FileSearchLoader";
import {
  INDIAN_GOV_EXAM_CATEGORIES,
  detectExamCategoryFromText,
  getExamCategoryById,
} from "@/lib/examCategories";

interface JobFormProps {
  onJobCreated: (jobs: JobWithNotifications[], createdJobTitle: string) => void;
  compact?: boolean;
}

function cleanFilenameToJobTitle(filename: string): string {
  return filename
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b(notification|notice|advt|advertisement|official|final)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function JobForm({ onJobCreated }: JobFormProps) {
  const today = new Date().toISOString().split("T")[0];

  const [title, setTitle] = useState("");
  const [examCategory, setExamCategory] = useState("SSC");
  const [isCategoryManuallySet, setIsCategoryManuallySet] = useState(false);
  const [appliedDate, setAppliedDate] = useState(today);
  const [loginId, setLoginId] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [examDate, setExamDate] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justConfirmed, setJustConfirmed] = useState(false);
  const [autoDetectedNote, setAutoDetectedNote] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const activeCategoryMeta = useMemo(
    () => getExamCategoryById(examCategory),
    [examCategory]
  );

  function handleTitleChange(newTitle: string) {
    setTitle(newTitle);
    if (errorMessage) setErrorMessage(null);

    if (!isCategoryManuallySet && newTitle.trim()) {
      const detected = detectExamCategoryFromText(newTitle);
      if (detected.id !== "OTHER_GOVT") {
        setExamCategory(detected.id);
        if (!websiteUrl) {
          setWebsiteUrl(detected.defaultPortalUrl);
        }
      }
    }
  }

  function handleFileSelected(file: File | null) {
    setSelectedFile(file);
    setAutoDetectedNote(null);
    if (!file) return;

    let derivedTitle = title.trim();
    if (!derivedTitle) {
      const cleaned = cleanFilenameToJobTitle(file.name);
      if (cleaned.length >= 2) {
        derivedTitle = cleaned;
        setTitle(cleaned);
      }
    }

    const combinedText = `${derivedTitle} ${file.name}`;
    const detected = detectExamCategoryFromText(combinedText);
    if (!isCategoryManuallySet && detected.id !== "OTHER_GOVT") {
      setExamCategory(detected.id);
    }
    if (!websiteUrl && detected.defaultPortalUrl) {
      setWebsiteUrl(detected.defaultPortalUrl);
    }

    setAutoDetectedNote(
      `Auto-categorized under "${detected.shortLabel}" & ready to scan "${file.name}" (${(file.size / 1024).toFixed(1)} KB) word-by-word.`
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!title.trim()) {
      setErrorMessage("Please enter the job title before saving.");
      titleInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const savedTitle = title.trim();
      const formData = new FormData();
      formData.append("title", savedTitle);
      formData.append("exam_category", examCategory);
      formData.append("applied_date", appliedDate || today);
      formData.append("login_id", loginId.trim());
      formData.append("login_password", loginPassword);
      formData.append(
        "website_url",
        websiteUrl.trim() || activeCategoryMeta.defaultPortalUrl || ""
      );
      if (examDate) {
        formData.append("exam_date", examDate);
      }
      if (selectedFile) {
        formData.append("pdf", selectedFile);
      }

      const res = await fetch("/api/jobs", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save job entry.");
      }

      setTitle("");
      setIsCategoryManuallySet(false);
      setLoginId("");
      setLoginPassword("");
      setWebsiteUrl("");
      setExamDate("");
      setSelectedFile(null);
      setAutoDetectedNote(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setStatusMessage(
        `Saved "${savedTitle}" in section [${activeCategoryMeta.shortLabel}], scanned PDF word-by-word & generated exam notification section.`
      );
      setJustConfirmed(true);
      window.setTimeout(() => setJustConfirmed(false), 1800);
      onJobCreated(data.jobs, savedTitle);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="add-job-heading"
      className="card-clip rounded-2xl border border-slate-800/90 bg-gradient-to-b from-slate-900/95 to-slate-900/75 shadow-2xl"
    >
      {isSubmitting && (
        <FileSearchLoader
          fullScreen
          message="Searching & Scanning Notification PDF..."
          subMessage="Extracting word-by-word exam details and checking official portal on server"
        />
      )}

      {/* Portal Module Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-950/60 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 font-bold">
            +
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="add-job-heading"
                className="text-base font-bold tracking-tight text-white"
              >
                Application Registration &amp; Auto-Scanner Desk
              </h2>
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                AUTO-SECTION &amp; PDF SCANNER
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Select or auto-detect the Indian Government Exam section, upload
              the notification PDF, and store optional login credentials.
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold ${activeCategoryMeta.badgeClass}`}
        >
          <span>{activeCategoryMeta.icon}</span>
          <span>Section: {activeCategoryMeta.shortLabel}</span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        aria-labelledby="add-job-heading"
        className="p-6 space-y-5"
      >
        {/* Row 1: PDF Dropzone + Core Job Details */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 5 Cols: Smart PDF Dropzone */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <label
              htmlFor="notification-pdf"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300"
            >
              1. Upload Notification PDF{" "}
              <span className="text-sky-400 font-normal">
                (Word-by-Word Scan)
              </span>
            </label>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped && dropped.name.toLowerCase().endsWith(".pdf")) {
                  handleFileSelected(dropped);
                }
              }}
              className={`flex flex-1 flex-col justify-between rounded-xl border-2 border-dashed p-4 transition ${
                isDragging
                  ? "border-sky-400 bg-sky-500/10"
                  : selectedFile
                    ? "border-emerald-500/50 bg-emerald-500/5"
                    : "border-slate-700/80 bg-slate-950/60 hover:border-sky-500/50"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    selectedFile
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-sky-500/15 text-sky-400"
                  }`}
                >
                  <svg
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12l-3-3m0 0l-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                    />
                  </svg>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-100">
                    {selectedFile
                      ? selectedFile.name
                      : "Drop Official Notification PDF here"}
                  </p>
                  <p id="pdf-help" className="mt-0.5 text-xs text-slate-400">
                    {selectedFile
                      ? `${(selectedFile.size / 1024).toFixed(1)} KB • Ready for Word-by-Word Extraction`
                      : "Or choose a PDF file below • Auto-detects Exam Section & Title"}
                  </p>
                  {autoDetectedNote && (
                    <p className="mt-1.5 text-xs font-medium text-emerald-300">
                      ✓ {autoDetectedNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                <input
                  ref={fileInputRef}
                  id="notification-pdf"
                  name="pdf"
                  type="file"
                  accept="application/pdf,.pdf"
                  aria-describedby="pdf-help"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    handleFileSelected(file);
                  }}
                  className="min-w-0 text-xs text-slate-300 file:mr-2.5 file:min-h-[38px] file:cursor-pointer file:rounded-lg file:border-0 file:bg-sky-500/20 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-sky-300 hover:file:bg-sky-500/30"
                />
                {selectedFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setAutoDetectedNote(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="btn-danger shrink-0 !px-3 !py-1.5"
                  >
                    ✕ Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Job Title, Indian Govt Exam Section, Date Applied & Portal URL */}
          <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Job Title */}
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label
                htmlFor="job-title"
                className="text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                2. Job Title / Examination Name{" "}
                <span aria-hidden="true" className="text-rose-400">
                  *
                </span>
              </label>
              <input
                ref={titleInputRef}
                id="job-title"
                name="title"
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g., SSC CGL 2026 / WBPSC Clerkship / IBPS PO / RRB NTPC"
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-slate-100 placeholder:text-slate-500"
              />
            </div>

            {/* Indian Government Exam Section Selector */}
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="exam-category"
                  className="text-xs font-bold uppercase tracking-wider text-sky-300"
                >
                  3. Government Exam Section (All-India Exam Category){" "}
                  <span aria-hidden="true" className="text-rose-400">
                    *
                  </span>
                </label>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {isCategoryManuallySet
                    ? "Manual selection active"
                    : "⚡ Auto-detected from Job Title / PDF"}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-xl border border-sky-500/40 bg-slate-950">
                  <CategoryIcon
                    categoryId={examCategory}
                    className="h-7 w-7 shrink-0"
                  />
                </div>
                <select
                  id="exam-category"
                  name="exam_category"
                  value={examCategory}
                  onChange={(e) => {
                    const newCatId = e.target.value;
                    setExamCategory(newCatId);
                    setIsCategoryManuallySet(true);
                    const meta = getExamCategoryById(newCatId);
                    if (meta.defaultPortalUrl) {
                      setWebsiteUrl(meta.defaultPortalUrl);
                    }
                  }}
                  className="min-h-[48px] flex-1 rounded-xl border border-sky-500/40 bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-slate-100 cursor-pointer"
                >
                  {INDIAN_GOV_EXAM_CATEGORIES.map((cat) => (
                    <option
                      key={cat.id}
                      value={cat.id}
                      className="bg-slate-950 text-slate-100 py-1"
                    >
                      {cat.icon} {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="applied-date"
                className="text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                4. Application Date{" "}
                <span aria-hidden="true" className="text-rose-400">
                  *
                </span>
              </label>
              <input
                id="applied-date"
                name="applied_date"
                type="date"
                required
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-slate-100"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="website-url"
                className="text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                Official Portal Website{" "}
                <span className="font-normal text-slate-500">(Auto-filled)</span>
              </label>
              <input
                id="website-url"
                name="website_url"
                type="url"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder={
                  activeCategoryMeta.defaultPortalUrl || "https://ssc.gov.in"
                }
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Optional Login ID & Password Credentials Vault Fieldset */}
        <fieldset className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <legend className="px-2 text-xs font-bold uppercase tracking-wider text-amber-300/90">
            5. Optional Login Credentials &amp; Known Exam Date
          </legend>

          <div className="flex items-center justify-between mb-3">
            <p className="text-xs text-slate-400">
              Store your application Login ID and Password (protected by your
              master password once saved).
            </p>
            <button
              type="button"
              aria-expanded={showCredentials}
              onClick={() => setShowCredentials((prev) => !prev)}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              {showCredentials ? "Collapse Fields ▲" : "Expand Fields ▼"}
            </button>
          </div>

          {showCredentials && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Login ID */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="login-id"
                  className="text-xs font-semibold text-slate-300"
                >
                  Login ID / Registration No.{" "}
                  <span className="font-normal text-slate-500">(Optional)</span>
                </label>
                <input
                  id="login-id"
                  name="login_id"
                  type="text"
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="e.g., REG202699481"
                  className="min-h-[46px] w-full rounded-xl border border-slate-700/90 bg-slate-900/90 px-3.5 py-2 text-slate-100 placeholder:text-slate-500"
                />
              </div>

              {/* Password with accessible unmask toggle */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-slate-300"
                  >
                    Portal Password{" "}
                    <span className="font-normal text-slate-500">
                      (Optional)
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-describedby="toggle-pwd-warning"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                  <span id="toggle-pwd-warning" className="visually-hidden">
                    Warning: this will display your password on the screen.
                  </span>
                </div>
                <input
                  id="login-password"
                  name="login_password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[46px] w-full rounded-xl border border-slate-700/90 bg-slate-900/90 px-3.5 py-2 text-slate-100 placeholder:text-slate-500"
                />
              </div>

              {/* Optional Known Exam Date */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="known-exam-date"
                  className="text-xs font-semibold text-slate-300"
                >
                  Exam Date{" "}
                  <span className="font-normal text-slate-500">
                    (Blank = AI Auto-Detect)
                  </span>
                </label>
                <input
                  id="known-exam-date"
                  name="exam_date"
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-slate-700/90 bg-slate-900/90 px-3.5 py-2 text-slate-100"
                />
              </div>
            </div>
          )}
        </fieldset>

        {/* Status / Error live announcements */}
        <div aria-live="polite" role="status">
          {errorMessage && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
              {errorMessage}
            </div>
          )}
          {statusMessage && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
              ✓ {statusMessage}
            </div>
          )}
        </div>

        {/* Submit Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>
              Automatically stores in{" "}
              <strong className="text-slate-200">
                {activeCategoryMeta.shortLabel}
              </strong>
              , scans the PDF word-by-word, and attaches exam notifications
              below the entry.
            </span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`btn-success min-h-[48px] !px-6 !py-3 !text-sm shadow-lg ${
              justConfirmed ? "is-confirmed" : ""
            }`}
          >
            {justConfirmed ? (
              <>
                <span className="confirm-check text-base">✓</span> Confirmed &amp;
                Saved!
              </>
            ) : isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Saving &amp; Scanning PDF...
              </>
            ) : (
              <>✓ Save to {activeCategoryMeta.shortLabel} &amp; Auto-Scan</>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
