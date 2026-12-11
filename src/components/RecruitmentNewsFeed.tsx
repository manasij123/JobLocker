"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import type {
  RecruitmentNewsItem,
  TallyVerificationInfo,
  QualificationLevel,
  ExperienceRequirement,
  EligibilityProfile,
} from "@/app/api/recruitment-news/route";
import type { CandidateProfile } from "@/lib/userProfile";
import type { JobWithNotifications } from "@/lib/db";
import CategoryIcon from "./CategoryIcon";
import FileSearchLoader from "./FileSearchLoader";
import {
  INDIAN_GOV_EXAM_CATEGORIES,
  getExamCategoryById,
} from "@/lib/examCategories";

function formatNewsDate(rawDate: string): string {
  const parsed = new Date(rawDate);
  if (isNaN(parsed.getTime())) return rawDate || "Recent";

  const diffMs = Date.now() - parsed.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours >= 0 && diffHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `${mins}m ago`;
  }
  if (diffHours >= 1 && diffHours < 24) {
    return `${diffHours}h ago`;
  }

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getUpdateTypeBadgeClass(
  updateType: RecruitmentNewsItem["updateType"]
): string {
  switch (updateType) {
    case "New Notification":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Exam Date":
      return "border-amber-500/45 bg-amber-500/15 text-amber-300";
    case "Admit Card":
      return "border-purple-500/40 bg-purple-500/15 text-purple-300";
    case "Result":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
    default:
      return "border-slate-700 bg-slate-800/80 text-slate-300";
  }
}

function getCategoryAccentColor(categoryId: string): string {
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
    default:
      return "#0284c7";
  }
}

type ReservationCategory = "GEN" | "OBC" | "SC_ST" | "PWBD";

const CATEGORY_RELAXATION_YEARS: Record<
  ReservationCategory,
  { label: string; years: number }
> = {
  GEN: { label: "General / UR (+0 yrs)", years: 0 },
  OBC: { label: "OBC (+3 yrs)", years: 3 },
  SC_ST: { label: "SC / ST (+5 yrs)", years: 5 },
  PWBD: { label: "PwBD (+10 yrs)", years: 10 },
};

function computeExactAge(dobString: string): {
  years: number;
  months: number;
  days: number;
  decimalYears: number;
  display: string;
} {
  const dob = new Date(`${dobString}T00:00:00`);
  const now = new Date();
  if (isNaN(dob.getTime())) {
    return {
      years: 27,
      months: 0,
      days: 0,
      decimalYears: 27,
      display: "27 yrs",
    };
  }

  let years = now.getFullYear() - dob.getFullYear();
  let months = now.getMonth() - dob.getMonth();
  let days = now.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const decimalYears = Number((years + months / 12 + days / 365.25).toFixed(2));
  return {
    years,
    months,
    days,
    decimalYears,
    display: `${years} yrs ${months} mos`,
  };
}

function checkAgeEligibility(
  eligibility: EligibilityProfile | undefined,
  userAgeDecimal: number,
  userAgeYears: number,
  category: ReservationCategory
): {
  isEligible: boolean;
  effectiveMaxAge: number;
  minAge: number;
  reasonEn: string;
  reasonBn: string;
} {
  const minAge = eligibility?.minAge ?? 18;
  const baseMaxAge = eligibility?.maxAge ?? 30;
  const relaxation = CATEGORY_RELAXATION_YEARS[category].years;
  const effectiveMaxAge = baseMaxAge + relaxation;

  if (userAgeDecimal < minAge) {
    return {
      isEligible: false,
      effectiveMaxAge,
      minAge,
      reasonEn: `Underage: Minimum required age is ${minAge} yrs (Your age: ${userAgeYears} yrs)`,
      reasonBn: `বয়স কম: ন্যূনতম ${minAge} বছর প্রয়োজন (আপনার বয়স: ${userAgeYears} বছর)`,
    };
  }

  if (userAgeDecimal > effectiveMaxAge) {
    return {
      isEligible: false,
      effectiveMaxAge,
      minAge,
      reasonEn: `Overage: Max age limit is ${effectiveMaxAge} yrs (Your age: ${userAgeDecimal.toFixed(1)} yrs)`,
      reasonBn: `বয়স অতিক্রম: সর্বোচ্চ বয়সসীমা ${effectiveMaxAge} বছর (আপনার বয়স: ${userAgeDecimal.toFixed(1)} বছর)`,
    };
  }

  return {
    isEligible: true,
    effectiveMaxAge,
    minAge,
    reasonEn: `Eligible: Your age (${userAgeDecimal.toFixed(1)} yrs) is within ${minAge}–${effectiveMaxAge} yrs`,
    reasonBn: `আপনি আবেদনযোগ্য: আপনার বয়স (${userAgeDecimal.toFixed(1)} বছর) ${minAge}–${effectiveMaxAge} বছরের মধ্যে আছে`,
  };
}

/** Fetches news items; returns null on failure so callers keep existing items. */
async function loadRecruitmentNews(
  queryTopic?: string
): Promise<RecruitmentNewsItem[] | null> {
  try {
    const url = queryTopic?.trim()
      ? `/api/recruitment-news?q=${encodeURIComponent(queryTopic.trim())}`
      : "/api/recruitment-news";
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();
    return res.ok && Array.isArray(data.items) ? data.items : null;
  } catch {
    return null;
  }
}

export default function RecruitmentNewsFeed({
  globalSearchQuery = "",
  candidateProfile,
  savedJobTitles = [],
  onJobSaved,
}: {
  globalSearchQuery?: string;
  candidateProfile?: CandidateProfile | null;
  savedJobTitles?: string[];
  onJobSaved?: (jobs: JobWithNotifications[], toastMessage?: string) => void;
}) {
  const initialCategory: ReservationCategory = candidateProfile?.is_pwbd
    ? "PWBD"
    : candidateProfile?.reservation_category === "OBC"
      ? "OBC"
      : candidateProfile?.reservation_category === "SC" ||
          candidateProfile?.reservation_category === "ST"
        ? "SC_ST"
        : "GEN";

  const [items, setItems] = useState<RecruitmentNewsItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastFetched, setLastFetched] = useState<string | null>(null);

  // Separate Track Option: "FRESH_PRELIMS" (New Recruitment / Prelims / Single Exam) vs "MAINS_ADVANCED" (Mains & Next-Stage Updates)
  const [stageTrackFilter, setStageTrackFilter] = useState<
    "FRESH_PRELIMS" | "MAINS_ADVANCED" | "ALL"
  >("FRESH_PRELIMS");

  const [govFilter, setGovFilter] = useState<
    "ALL" | "Central Govt" | "State Govt"
  >("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [sectionFilter, setSectionFilter] = useState<string>("ALL");
  const [qualificationFilter, setQualificationFilter] = useState<
    "ALL" | QualificationLevel
  >("ALL");
  const [experienceFilter, setExperienceFilter] = useState<
    "ALL" | ExperienceRequirement
  >("ALL");
  const [eligibilityFilter, setEligibilityFilter] = useState<
    "ALL" | "ELIGIBLE" | "NOT_ELIGIBLE"
  >("ALL");
  const [dob, setDob] = useState<string>(candidateProfile?.dob || "1999-11-08");
  const [reservationCategory, setReservationCategory] =
    useState<ReservationCategory>(initialCategory);
  const [customTopic, setCustomTopic] = useState("");

  // Track which news cards are expanded downward (accordion: only one open at a time)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showStepsIds, setShowStepsIds] = useState<Record<string, boolean>>({});
  // Track per-card deep-tally verification loading & overrides
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [savingJobId, setSavingJobId] = useState<string | null>(null);
  const [locallySavedIds, setLocallySavedIds] = useState<Record<string, boolean>>({});
  const [deepVerifications, setDeepVerifications] = useState<
    Record<
      string,
      { verification: TallyVerificationInfo; extraBullets: string[] }
    >
  >({});

  const applyNews = useCallback((news: RecruitmentNewsItem[] | null) => {
    if (news) {
      setItems(news);
      setLastFetched(
        new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    }
    setIsLoading(false);
  }, []);

  const fetchNews = useCallback(
    async (queryTopic?: string) => {
      setIsLoading(true);
      applyNews(await loadRecruitmentNews(queryTopic));
    },
    [applyNews]
  );

  useEffect(() => {
    let cancelled = false;
    loadRecruitmentNews().then((news) => {
      if (!cancelled) applyNews(news);
    });
    return () => {
      cancelled = true;
    };
  }, [applyNews]);

  function toggleExpand(id: string) {
    // Accordion behavior: opening a notification automatically hides any previously expanded one
    setExpandedIds((prev) => (prev[id] ? {} : { [id]: true }));
  }

  async function handleDeepTallyVerify(item: RecruitmentNewsItem) {
    setVerifyingId(item.id);
    try {
      const res = await fetch("/api/recruitment-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          categoryId: item.categoryId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.verification) {
        setDeepVerifications((prev) => ({
          ...prev,
          [item.id]: {
            verification: data.verification,
            extraBullets: Array.isArray(data.extraBullets)
              ? data.extraBullets
              : [],
          },
        }));
      }
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleSaveToJobCards(item: RecruitmentNewsItem) {
    setSavingJobId(item.id);
    try {
      const formData = new FormData();
      formData.append("title", item.title);
      formData.append("exam_category", item.categoryId || "AUTO");
      formData.append("applied_date", new Date().toISOString().split("T")[0]);
      formData.append(
        "website_url",
        item.primaryDetails.officialWebsite || item.link || ""
      );

      const res = await fetch("/api/jobs", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.jobs)) {
        setLocallySavedIds((prev) => ({ ...prev, [item.id]: true }));
        onJobSaved?.(
          data.jobs,
          `Saved "${item.title.slice(0, 48)}..." to Stored Job Cards!`
        );
      }
    } finally {
      setSavingJobId(null);
    }
  }

  const freshPrelimsCount = useMemo(
    () => items.filter((i) => i.examStageTrack === "FRESH_PRELIMS").length,
    [items]
  );

  const mainsAdvancedCount = useMemo(
    () => items.filter((i) => i.examStageTrack === "MAINS_ADVANCED").length,
    [items]
  );

  const userAge = useMemo(() => computeExactAge(dob), [dob]);

  const eligibilityCounts = useMemo(() => {
    let eligible = 0;
    let notEligible = 0;
    for (const item of items) {
      if (
        stageTrackFilter !== "ALL" &&
        item.examStageTrack !== stageTrackFilter
      ) {
        continue;
      }
      const check = checkAgeEligibility(
        item.eligibility,
        userAge.decimalYears,
        userAge.years,
        reservationCategory
      );
      if (check.isEligible) eligible++;
      else notEligible++;
    }
    return { eligible, notEligible };
  }, [items, stageTrackFilter, userAge, reservationCategory]);

  const filteredItems = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (
        stageTrackFilter !== "ALL" &&
        item.examStageTrack !== stageTrackFilter
      ) {
        return false;
      }
      if (govFilter !== "ALL" && item.govLevel !== govFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && item.updateType !== typeFilter) {
        return false;
      }
      if (sectionFilter !== "ALL" && item.categoryId !== sectionFilter) {
        return false;
      }
      if (qualificationFilter !== "ALL") {
        const levels = item.eligibility?.qualificationLevels ?? ["GRADUATE"];
        if (!levels.includes(qualificationFilter)) {
          return false;
        }
      }
      if (experienceFilter !== "ALL") {
        const expReq = item.eligibility?.experienceRequired ?? "FRESHER";
        if (expReq !== experienceFilter) {
          return false;
        }
      }
      if (eligibilityFilter !== "ALL") {
        const check = checkAgeEligibility(
          item.eligibility,
          userAge.decimalYears,
          userAge.years,
          reservationCategory
        );
        if (eligibilityFilter === "ELIGIBLE" && !check.isEligible) {
          return false;
        }
        if (eligibilityFilter === "NOT_ELIGIBLE" && check.isEligible) {
          return false;
        }
      }
      if (q) {
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q) ||
          item.stateTag.toLowerCase().includes(q) ||
          item.source.toLowerCase().includes(q) ||
          (item.eligibility?.qualificationLabel || "").toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    items,
    stageTrackFilter,
    govFilter,
    typeFilter,
    sectionFilter,
    qualificationFilter,
    experienceFilter,
    eligibilityFilter,
    userAge,
    reservationCategory,
    globalSearchQuery,
  ]);

  const sectionCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (
        stageTrackFilter === "ALL" ||
        item.examStageTrack === stageTrackFilter
      ) {
        map.set(item.categoryId, (map.get(item.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [items, stageTrackFilter]);

  return (
    <section
      aria-label="Live Google Recruitment News & Verified Notifications"
      className="space-y-5"
    >
      {(isLoading || verifyingId !== null) && (
        <FileSearchLoader
          fullScreen
          message={
            verifyingId
              ? "Tallying Recruitment Data Across News & Official Portals..."
              : "Searching Google for New Recruitment Notifications..."
          }
          subMessage={
            verifyingId
              ? "Cross-checking multiple sources and official commission website to verify authenticity"
              : "Collecting Central & State Govt Prelims, Single-Exam & Mains updates and tallying sources"
          }
        />
      )}

      {/* ================================================================= */}
      {/* PRIMARY STAGE SWITCHER: NEW RECRUITMENT / PRELIMS vs MAINS        */}
      {/* ================================================================= */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/85 p-4 sm:p-5 space-y-4 shadow-lg">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Option 1: New Recruitment, Prelims & Single-Stage Exams */}
          <button
            type="button"
            onClick={() => setStageTrackFilter("FRESH_PRELIMS")}
            className={`text-left rounded-2xl border p-4 transition cursor-pointer flex items-center justify-between gap-3 ${
              stageTrackFilter === "FRESH_PRELIMS"
                ? "border-emerald-500/60 bg-emerald-500/15 shadow-md"
                : "border-slate-800 bg-slate-950/75 hover:border-slate-700"
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-white">
                🆕 New Recruitment &amp; Prelims / Single Exam
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Fresh notifications, online forms, Prelims (Tier-1 / CBT-1) &amp;
                single-stage exams
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-600 px-3 py-1 font-mono text-xs font-black text-[#ffffff]">
              {freshPrelimsCount}
            </span>
          </button>

          {/* Option 2: Mains, Tier-2 & Next-Stage Updates */}
          <button
            type="button"
            onClick={() => setStageTrackFilter("MAINS_ADVANCED")}
            className={`text-left rounded-2xl border p-4 transition cursor-pointer flex items-center justify-between gap-3 ${
              stageTrackFilter === "MAINS_ADVANCED"
                ? "border-purple-500/60 bg-purple-500/15 shadow-md"
                : "border-slate-800 bg-slate-950/75 hover:border-slate-700"
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-white">
                🎯 Mains &amp; Next-Stage Updates
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Mains exams, Tier-2 / CBT-2, Skill Test, PET/PMT, Interview &amp;
                DV updates
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-purple-600 px-3 py-1 font-mono text-xs font-black text-[#ffffff]">
              {mainsAdvancedCount}
            </span>
          </button>

          {/* Option 3: All Combined */}
          <button
            type="button"
            onClick={() => setStageTrackFilter("ALL")}
            className={`text-left rounded-2xl border p-4 transition cursor-pointer flex items-center justify-between gap-3 ${
              stageTrackFilter === "ALL"
                ? "border-sky-500/60 bg-sky-500/15 shadow-md"
                : "border-slate-800 bg-slate-950/75 hover:border-slate-700"
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-white">
                📋 All Recruitment &amp; Exam Stages
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Combined view of all Prelims, Single-Exam, and Mains updates
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-sky-600 px-3 py-1 font-mono text-xs font-black text-[#ffffff]">
              {items.length}
            </span>
          </button>
        </div>

        {/* Secondary Filters: Central/State + Search + Exam Section */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGovFilter("ALL")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                govFilter === "ALL"
                  ? "bg-sky-600 text-[#ffffff] shadow-sm"
                  : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
              }`}
            >
              All India
            </button>
            <button
              type="button"
              onClick={() => setGovFilter("Central Govt")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                govFilter === "Central Govt"
                  ? "bg-blue-600 text-[#ffffff] shadow-sm"
                  : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
              }`}
            >
              🇮🇳 Central Govt
            </button>
            <button
              type="button"
              onClick={() => setGovFilter("State Govt")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                govFilter === "State Govt"
                  ? "bg-purple-600 text-[#ffffff] shadow-sm"
                  : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
              }`}
            >
              🏛️ State Govt / WB
            </button>

            <select
              aria-label="Filter by Government Exam Section"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-100"
            >
              <option value="ALL">All Exam Sections</option>
              {INDIAN_GOV_EXAM_CATEGORIES.map((cat) => {
                const count = sectionCounts.get(cat.id) ?? 0;
                return (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.shortLabel} ({count})
                  </option>
                );
              })}
            </select>

            <select
              aria-label="Filter by Update Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-100"
            >
              <option value="ALL">All Update Types</option>
              <option value="New Notification">🆕 New Notifications</option>
              <option value="Exam Date">📅 Exam Dates</option>
              <option value="Admit Card">🎫 Admit Cards</option>
              <option value="Result">📊 Results</option>
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchNews(customTopic);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <label htmlFor="google-news-topic" className="visually-hidden">
              Search Google for specific exam or state recruitment news
            </label>
            <input
              id="google-news-topic"
              type="search"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Search Google (e.g. WBPSC, SSC CGL, Railway)..."
              className="w-56 sm:w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="btn-success !px-3.5 !py-1.5 !text-xs"
            >
              🔄 Collect &amp; Tally Latest News
            </button>
            {lastFetched && (
              <span className="text-[11px] font-mono text-slate-400">
                {lastFetched}
              </span>
            )}
          </form>
        </div>

        {/* Qualification (10th / 12th / Graduate / PG) & Experience Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Qualification:
            </span>
            {(
              [
                { id: "ALL", label: "All" },
                { id: "10TH", label: "📗 10th Pass" },
                { id: "12TH", label: "📘 12th Pass" },
                { id: "GRADUATE", label: "🎓 Graduate Pass" },
                { id: "PG", label: "🏅 PG / Master's" },
              ] as const
            ).map((qOpt) => (
              <button
                key={qOpt.id}
                type="button"
                onClick={() => setQualificationFilter(qOpt.id)}
                className={`rounded-xl px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  qualificationFilter === qOpt.id
                    ? "bg-indigo-600 text-[#ffffff] shadow-sm"
                    : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {qOpt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Experience:
            </span>
            {(
              [
                { id: "ALL", label: "All" },
                { id: "FRESHER", label: "✨ No Experience" },
                { id: "EXPERIENCED", label: "💼 Experience Required" },
              ] as const
            ).map((expOpt) => (
              <button
                key={expOpt.id}
                type="button"
                onClick={() => setExperienceFilter(expOpt.id)}
                className={`rounded-xl px-3 py-1 text-xs font-bold transition cursor-pointer ${
                  experienceFilter === expOpt.id
                    ? "bg-teal-600 text-[#ffffff] shadow-sm"
                    : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {expOpt.label}
              </button>
            ))}
          </div>
        </div>

        {/* DOB-Based Personal Age Eligibility Bar (Default DOB: 08/11/1999) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="user-dob-input"
                className="text-[11px] font-bold uppercase tracking-wider text-slate-400"
              >
                🎂 Your DOB:
              </label>
              <input
                id="user-dob-input"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value || "1999-11-08")}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white"
              />
            </div>

            <select
              aria-label="Reservation Category for Age Relaxation"
              value={reservationCategory}
              onChange={(e) =>
                setReservationCategory(e.target.value as ReservationCategory)
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-100"
            >
              {(Object.keys(CATEGORY_RELAXATION_YEARS) as ReservationCategory[]).map(
                (catKey) => (
                  <option key={catKey} value={catKey}>
                    {CATEGORY_RELAXATION_YEARS[catKey].label}
                  </option>
                )
              )}
            </select>

            <span className="rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-extrabold text-sky-300">
              Current Age: {userAge.display}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEligibilityFilter("ALL")}
              className={`rounded-xl px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                eligibilityFilter === "ALL"
                  ? "bg-sky-600 text-[#ffffff]"
                  : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              All ({eligibilityCounts.eligible + eligibilityCounts.notEligible})
            </button>
            <button
              type="button"
              onClick={() => setEligibilityFilter("ELIGIBLE")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                eligibilityFilter === "ELIGIBLE"
                  ? "bg-emerald-600 text-[#ffffff]"
                  : "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/70" />
              Eligible ({eligibilityCounts.eligible})
            </button>
            <button
              type="button"
              onClick={() => setEligibilityFilter("NOT_ELIGIBLE")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                eligibilityFilter === "NOT_ELIGIBLE"
                  ? "bg-rose-600 text-[#ffffff]"
                  : "border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/70" />
              Not Eligible ({eligibilityCounts.notEligible})
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* FULL-WIDTH VERTICAL STACK OF RECRUITMENT CARDS (ONE BELOW ANOTHER)*/}
      {/* ================================================================= */}
      {filteredItems.length === 0 && !isLoading ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/60 p-10 text-center">
          <p className="text-sm font-bold text-slate-200">
            No updates found in this stage/filter right now.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Switch between &ldquo;New Recruitment &amp; Prelims&rdquo;, &ldquo;Mains
            Updates&rdquo;, or &ldquo;All Stages&rdquo;, or click{" "}
            <strong>🔄 Collect &amp; Tally Latest News</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredItems.map((item, idx) => {
            const cat = getExamCategoryById(item.categoryId);
            const accentColor = getCategoryAccentColor(cat.id);
            const isExpanded = Boolean(expandedIds[item.id]);
            const deepOverride = deepVerifications[item.id];
            const activeVerification =
              deepOverride?.verification || item.verification;
            const allBullets = [
              ...item.primaryDetails.summaryBullets,
              ...(deepOverride?.extraBullets || []),
            ];

            const isAuthentic = activeVerification.verdict === "AUTHENTIC";
            const isUnconfirmed = activeVerification.verdict === "UNCONFIRMED";
            const ageCheck = checkAgeEligibility(
              item.eligibility,
              userAge.decimalYears,
              userAge.years,
              reservationCategory
            );
            const qualLabel =
              item.eligibility?.qualificationLabel || "Graduate Pass";
            const expLabel =
              item.eligibility?.experienceLabel || "No Experience (Fresher)";
            const isFresher =
              (item.eligibility?.experienceRequired ?? "FRESHER") === "FRESHER";

            return (
              <article
                key={item.id}
                style={{ borderLeftColor: accentColor }}
                className="job-card-frame card-clip rounded-2xl transition w-full"
              >
                {/* Top Strip: Serial, Eligibility Dot, Qualification, Experience, Exam Section, Tally Verdict, and Pinned Right Expand Button */}
                <div className="job-card-header flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5 text-xs">
                  <div className="tag-row min-w-0 flex-1">
                    <span
                      style={{ backgroundColor: accentColor }}
                      className="rounded-lg px-2.5 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-[#ffffff]"
                    >
                      #{String(idx + 1).padStart(2, "0")}
                    </span>

                    {/* Green / Red Eligibility Dot & Status Badge */}
                    <span
                      title={ageCheck.reasonEn}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-extrabold ${
                        ageCheck.isEligible
                          ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                          : "border-rose-500/50 bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          ageCheck.isEligible
                            ? "bg-emerald-400 shadow-sm shadow-emerald-400/80"
                            : "bg-rose-500 shadow-sm shadow-rose-500/80"
                        }`}
                      />
                      <span>
                        {ageCheck.isEligible
                          ? "Eligible (Age OK)"
                          : `Not Eligible (Max ${ageCheck.effectiveMaxAge}y)`}
                      </span>
                    </span>

                    <span className="rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                      🎓 {qualLabel}
                    </span>

                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        isFresher
                          ? "border-teal-500/40 bg-teal-500/15 text-teal-300"
                          : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {isFresher ? "✨ No Experience" : "💼 Exp Required"}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${cat.badgeClass}`}
                    >
                      <CategoryIcon
                        categoryId={cat.id}
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{cat.shortLabel}</span>
                    </span>

                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        item.govLevel === "State Govt"
                          ? "border-purple-500/40 bg-purple-500/15 text-purple-300"
                          : "border-blue-500/40 bg-blue-500/15 text-blue-300"
                      }`}
                    >
                      {item.govLevel === "State Govt"
                        ? `🏛️ ${item.stateTag}`
                        : "🇮🇳 Central Govt"}
                    </span>

                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        item.examStageTrack === "MAINS_ADVANCED"
                          ? "border-purple-500/40 bg-purple-500/15 text-purple-300"
                          : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      {item.examStageBadge}
                    </span>

                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getUpdateTypeBadgeClass(
                        item.updateType
                      )}`}
                    >
                      {item.updateType}
                    </span>

                    {/* Multi-Source Tally Authenticity Badge */}
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isUnconfirmed
                          ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                          : isAuthentic
                            ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                            : "border-sky-500/45 bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      <span>{activeVerification.verdictLabelEn}</span>
                      <span className="font-mono text-[10px] opacity-85">
                        ({activeVerification.confidenceScore}%)
                      </span>
                    </span>

                    <span className="font-mono text-[11px] text-slate-400">
                      • {formatNewsDate(item.pubDate)}
                    </span>
                  </div>

                  {/* Pinned Right 1-Click Save + Expand / Hide Buttons */}
                  <div className="shrink-0 flex items-center gap-2">
                    {(() => {
                      const alreadySaved =
                        Boolean(locallySavedIds[item.id]) ||
                        savedJobTitles.some(
                          (t) =>
                            t.trim().toLowerCase() ===
                            item.title.trim().toLowerCase()
                        );
                      const isSavingThis = savingJobId === item.id;
                      return (
                        <button
                          type="button"
                          disabled={alreadySaved || isSavingThis}
                          onClick={() => handleSaveToJobCards(item)}
                          className={`rounded-lg border px-3 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                            alreadySaved
                              ? "border-emerald-500/45 bg-emerald-500/20 text-emerald-300 cursor-default"
                              : "border-sky-500/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30 cursor-pointer disabled:opacity-60"
                          }`}
                        >
                          {isSavingThis
                            ? "Saving..."
                            : alreadySaved
                              ? "✓ Saved in Job Cards"
                              : "📌 Add to My Job Cards"}
                        </button>
                      );
                    })()}

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpand(item.id)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-800 transition cursor-pointer whitespace-nowrap"
                    >
                      {isExpanded ? "Hide Details ▲" : "Expand Details ▼"}
                    </button>
                  </div>
                </div>

                {/* Always-Visible Headline + Quick Primary Summary Row */}
                <div
                  onClick={() => toggleExpand(item.id)}
                  className="px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      style={{ borderColor: accentColor }}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 bg-slate-950 p-1.5 shadow-sm"
                    >
                      <CategoryIcon
                        categoryId={cat.id}
                        className="h-7 w-7 shrink-0"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="text-sm sm:text-base font-extrabold leading-snug text-white">
                        {item.title}
                      </h4>
                      <p className="text-xs text-slate-400">
                        <strong className="text-slate-200">
                          {item.primaryDetails.agencyName}
                        </strong>{" "}
                        • {item.primaryDetails.vacancyInfo} •{" "}
                        <span className="text-sky-400">
                          Tallied from{" "}
                          {activeVerification.sourcesTallied.join(", ")}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Smooth Downward Expandable Primary Details & Multi-Source Tally Verification */}
                <div
                  aria-hidden={!isExpanded}
                  className={`job-card-expandable ${isExpanded ? "is-open" : ""}`}
                >
                  <div className="job-card-expandable-inner">
                    <div className="border-t border-slate-800/90 px-4 py-4 sm:px-5 sm:py-5 space-y-4">
                      {/* 1. MULTI-SOURCE TALLY & AUTHENTICITY VERIFICATION BOX */}
                      <div
                        className={`rounded-2xl border p-4 space-y-2.5 ${
                          isUnconfirmed
                            ? "border-amber-500/45 bg-amber-500/10"
                            : "border-emerald-500/45 bg-emerald-500/10"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-lg px-2.5 py-1 text-xs font-black ${
                                isUnconfirmed
                                  ? "bg-amber-500 text-[#ffffff]"
                                  : "bg-emerald-600 text-[#ffffff]"
                              }`}
                            >
                              {activeVerification.verdictLabelEn} •{" "}
                              {activeVerification.confidenceScore}% Tally Score
                            </span>
                            <span className="text-xs font-bold text-white">
                              {activeVerification.verdictLabelBn}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={verifyingId === item.id}
                            onClick={() => handleDeepTallyVerify(item)}
                            className="btn-success !px-3 !py-1 !text-[11px]"
                          >
                            🔍 Deep Tally &amp; Verify Across Sources
                          </button>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-200">
                          {activeVerification.tallySummaryEn}
                        </p>
                        <p className="text-xs leading-relaxed text-emerald-300 font-medium">
                          {activeVerification.tallySummaryBn}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-slate-400">
                            Sources Tallied:
                          </span>
                          {activeVerification.sourcesTallied.map((src) => (
                            <span
                              key={src}
                              className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-semibold text-sky-300"
                            >
                              ✓ {src}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* 2. PERSONAL ELIGIBILITY CHECK (DOB + QUALIFICATION + EXPERIENCE) */}
                      <div
                        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                          ageCheck.isEligible
                            ? "border-emerald-500/45 bg-emerald-500/10"
                            : "border-rose-500/45 bg-rose-500/10"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full ${
                              ageCheck.isEligible
                                ? "bg-emerald-400 shadow-md shadow-emerald-400/80"
                                : "bg-rose-500 shadow-md shadow-rose-500/80"
                            }`}
                          />
                          <div className="space-y-1 text-xs">
                            <p className="font-extrabold text-white">
                              {ageCheck.reasonEn}
                            </p>
                            <p
                              className={`font-medium ${
                                ageCheck.isEligible
                                  ? "text-emerald-300"
                                  : "text-rose-300"
                              }`}
                            >
                              {ageCheck.reasonBn}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-bold text-indigo-300">
                            🎓 {qualLabel}
                          </span>
                          <span className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-bold text-teal-300">
                            {expLabel}
                          </span>
                          <span className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono font-bold text-slate-200">
                            Limit: {item.eligibility?.ageLimitNote || "18–30 yrs"}
                          </span>
                        </div>
                      </div>

                      {/* 3. PRIMARY RECRUITMENT DETAILS (IN-APP DOSSIER GRID) */}
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-4">
                        <h5 className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                          📋 Primary Recruitment &amp; Exam Details (প্রাথমিক তথ্য — In-App Summary)
                        </h5>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                          <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3 space-y-1">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Recruiting Board / Commission
                            </span>
                            <p className="font-bold text-white">
                              {item.primaryDetails.agencyName}
                            </p>
                          </div>

                          <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3 space-y-1">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Exam Stage &amp; Track
                            </span>
                            <p className="font-bold text-emerald-300">
                              {item.primaryDetails.stageDescription}
                            </p>
                          </div>

                          <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3 space-y-1">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Vacancies / Posts
                            </span>
                            <p className="font-bold text-amber-300">
                              {item.primaryDetails.vacancyInfo}
                            </p>
                          </div>

                          <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-3 space-y-1">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Timeline &amp; Dates
                            </span>
                            <p className="font-bold text-sky-300">
                              {item.primaryDetails.datesAndTimeline}
                            </p>
                          </div>
                        </div>

                        {/* Selection Process & Bullet Highlights */}
                        <div className="space-y-2 border-t border-slate-800/80 pt-3 text-xs">
                          <p className="text-slate-300">
                            <strong className="text-white">
                              Selection Process:{" "}
                            </strong>
                            {item.primaryDetails.selectionProcess}
                          </p>

                          <ul className="space-y-1.5 pt-1">
                            {allBullets.map((b, bIdx) => (
                              <li
                                key={bIdx}
                                className="flex items-start gap-2 text-slate-200"
                              >
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Official Commission Portal + Direct Apply / Registration Link + Follow Steps to Apply + Source Link */}
                        <div className="space-y-3 border-t border-slate-800/80 pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={item.primaryDetails.officialWebsite}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition"
                              >
                                🏛️ Official Website (
                                {item.primaryDetails.officialWebsite}) ↗
                              </a>

                              <a
                                href={
                                  item.primaryDetails.applyRegistrationUrl ||
                                  item.primaryDetails.officialWebsite
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/20 px-3.5 py-1.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/30 transition"
                              >
                                📝 Apply / Registration Link ↗
                              </a>

                              <button
                                type="button"
                                aria-expanded={Boolean(showStepsIds[item.id])}
                                onClick={() =>
                                  setShowStepsIds((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                                  showStepsIds[item.id]
                                    ? "border-purple-500/60 bg-purple-600 text-white"
                                    : "border-purple-500/45 bg-purple-500/15 text-purple-200 hover:bg-purple-500/25"
                                }`}
                              >
                                📋{" "}
                                {showStepsIds[item.id]
                                  ? "Hide Apply Steps ▲"
                                  : "Follow Steps to Apply ▼"}
                              </button>
                            </div>

                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-500/25 transition"
                            >
                              📰 Open Source Report ({item.source}) ↗
                            </a>
                          </div>

                          {showStepsIds[item.id] && (
                            <div className="rounded-2xl border border-purple-500/40 bg-purple-500/10 p-4 space-y-2.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h6 className="font-extrabold uppercase tracking-wider text-purple-200">
                                  📝 Step-by-Step Guide to Apply Online
                                </h6>
                                <a
                                  href={
                                    item.primaryDetails.applyRegistrationUrl ||
                                    item.primaryDetails.officialWebsite
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-400 transition"
                                >
                                  Open Registration Portal ↗
                                </a>
                              </div>
                              <ol className="space-y-1.5 text-slate-200 leading-relaxed">
                                {(item.primaryDetails.applySteps || []).map(
                                  (step, sIdx) => (
                                    <li
                                      key={sIdx}
                                      className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2"
                                    >
                                      {step}
                                    </li>
                                  )
                                )}
                              </ol>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
