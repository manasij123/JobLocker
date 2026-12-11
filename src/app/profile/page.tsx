"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { INDIAN_GOV_EXAM_CATEGORIES } from "@/lib/examCategories";

const QUALIFICATION_OPTIONS = [
  { id: "10TH", label: "📗 10th Pass (Madhyamik / Matric)" },
  { id: "12TH", label: "📘 12th Pass (HS / 10+2)" },
  { id: "DIPLOMA_ITI", label: "🛠️ ITI / Polytechnic Diploma" },
  { id: "GRADUATE", label: "🎓 Graduate (B.A / B.Sc / B.Com / B.Tech)" },
  { id: "PG", label: "🏅 Post Graduate (M.A / M.Sc / M.Com / M.Tech / MBA)" },
  { id: "BED_TEACHING", label: "🏫 B.Ed / D.El.Ed / TET / CTET" },
  { id: "COMPUTER_TYPING", label: "💻 Computer Certificate / Typing" },
  { id: "LAW_MEDICAL", label: "⚖️ Law (LLB) / Medical / Pharmacy" },
] as const;

const INDIAN_STATES = [
  "West Bengal",
  "All India (Central Govt Only)",
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Delhi / NCR",
  "Gujarat",
  "Haryana",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
];

export default function ProfilePage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("Prefer not to say");
  const [reservationCategory, setReservationCategory] = useState("GEN");
  const [isPwbd, setIsPwbd] = useState(false);
  const [isExServiceman, setIsExServiceman] = useState(false);
  const [qualifications, setQualifications] = useState<string[]>(["GRADUATE"]);
  const [degreeStream, setDegreeStream] = useState("");
  const [experienceStatus, setExperienceStatus] = useState<
    "FRESHER" | "EXPERIENCED"
  >("FRESHER");
  const [experienceYears, setExperienceYears] = useState(0);
  const [homeState, setHomeState] = useState("West Bengal");
  const [targetExamSections, setTargetExamSections] = useState<string[]>([
    "SSC",
    "WBPSC",
    "BANKING",
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);
      setEmail(user.email || "");
      setAvatarUrl(
        (user.user_metadata?.avatar_url as string | undefined) || ""
      );
      setFullName(
        (user.user_metadata?.full_name as string | undefined) || ""
      );

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        if (profile.full_name) setFullName(profile.full_name);
        if (profile.avatar_url) setAvatarUrl(profile.avatar_url);
        if (profile.dob) setDob(profile.dob);
        if (profile.gender) setGender(profile.gender);
        if (profile.reservation_category)
          setReservationCategory(profile.reservation_category);
        setIsPwbd(Boolean(profile.is_pwbd));
        setIsExServiceman(Boolean(profile.is_ex_serviceman));
        if (
          Array.isArray(profile.qualifications) &&
          profile.qualifications.length > 0
        ) {
          setQualifications(profile.qualifications);
        }
        if (profile.degree_stream) setDegreeStream(profile.degree_stream);
        if (profile.experience_status === "EXPERIENCED") {
          setExperienceStatus("EXPERIENCED");
        }
        if (typeof profile.experience_years === "number") {
          setExperienceYears(profile.experience_years);
        }
        if (profile.home_state) setHomeState(profile.home_state);
        if (
          Array.isArray(profile.target_exam_sections) &&
          profile.target_exam_sections.length > 0
        ) {
          setTargetExamSections(profile.target_exam_sections);
        }
      }

      setLoading(false);
    }

    loadProfile();
  }, [router, supabase]);

  function toggleQualification(id: string) {
    setQualifications((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleExamSection(id: string) {
    setTargetExamSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase || !userId) return;

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please select a valid image file (PNG, JPG, or WebP).");
      return;
    }

    setUploadingPhoto(true);
    setErrorMsg(null);

    try {
      // Resize/compress to 256x256 JPEG so it's fast and lightweight
      const compressed = await new Promise<{ blob: Blob; dataUrl: string }>(
        (resolve, reject) => {
          const img = new Image();
          const objectUrl = URL.createObjectURL(file);
          img.onload = () => {
            const size = 256;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              URL.revokeObjectURL(objectUrl);
              reject(new Error("Canvas not supported"));
              return;
            }
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
            canvas.toBlob(
              (blob) => {
                URL.revokeObjectURL(objectUrl);
                if (!blob) reject(new Error("Failed to compress image"));
                else resolve({ blob, dataUrl });
              },
              "image/jpeg",
              0.85
            );
          };
          img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Failed to read image"));
          };
          img.src = objectUrl;
        }
      );

      let finalUrl = compressed.dataUrl;
      let isStorageUrl = false;
      const storagePath = `${userId}/avatar_${Date.now()}.jpg`;
      const { error: uploadErr } = await supabase.storage
        .from("avatars")
        .upload(storagePath, compressed.blob, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (!uploadErr) {
        const { data: pubData } = supabase.storage
          .from("avatars")
          .getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          finalUrl = pubData.publicUrl;
          isStorageUrl = true;
        }
      }

      setAvatarUrl(finalUrl);
      // NEVER store base64 data URLs inside Supabase Auth user_metadata (it bloats the JWT cookie and causes HTTP 431).
      // Only store short https:// URLs in user_metadata; base64 fallback stays in profiles.avatar_url only.
      if (isStorageUrl) {
        await supabase.auth.updateUser({
          data: { avatar_url: finalUrl },
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to upload profile photo."
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) return;

    if (qualifications.length === 0) {
      setErrorMsg("Please select at least one educational qualification.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSavedMsg(null);

    const metadataAvatar =
      avatarUrl && !avatarUrl.startsWith("data:") ? avatarUrl : "";
    await supabase.auth.updateUser({
      data: { full_name: fullName.trim(), avatar_url: metadataAvatar },
    });

    const basePayload = {
      id: userId,
      email,
      full_name: fullName.trim(),
      dob: dob || null,
      gender,
      reservation_category: reservationCategory,
      is_pwbd: isPwbd,
      is_ex_serviceman: isExServiceman,
      qualifications,
      degree_stream: degreeStream.trim(),
      experience_status: experienceStatus,
      experience_years: experienceStatus === "EXPERIENCED" ? experienceYears : 0,
      home_state: homeState,
      target_exam_sections: targetExamSections,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    };

    let { error } = await supabase.from("profiles").upsert({
      ...basePayload,
      avatar_url: avatarUrl,
    });

    // If profiles table was created before avatar_url column was added, retry without avatar_url column
    if (error && error.message?.toLowerCase().includes("avatar_url")) {
      const retry = await supabase.from("profiles").upsert(basePayload);
      error = retry.error;
    }

    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setSavedMsg("Candidate profile saved! Redirecting to your JOBLOCKER portal...");
    setTimeout(() => {
      router.push("/");
      router.refresh();
    }, 900);
  }

  if (loading) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        Loading your Candidate Profile...
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-slate-950 px-4 py-8 text-slate-100">
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/JOBLOCKERLOGO.png"
              alt="JOBLOCKER"
              className="h-11 w-11 object-contain"
            />
            <div>
              <h1 className="text-lg font-black text-white">
                Candidate Profile &amp; Auto-Eligibility Setup
              </h1>
              <p className="text-xs text-slate-400">
                Save once — JOBLOCKER automatically checks your age, multiple
                qualifications, and state eligibility across every recruitment.
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-800"
          >
            ← Dashboard
          </Link>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-6">
          {/* Section 0: Candidate Photo Upload */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-sky-500/60 bg-slate-900 flex items-center justify-center">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName || "Candidate Photo"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-black text-sky-400">
                  {(fullName || email || "J").charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-extrabold text-white">
                📸 Candidate Profile Photo
              </p>
              <p className="text-[11px] text-slate-400">
                Upload a passport-size or profile image (PNG / JPG / WebP).
                Auto-cropped and optimized.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-500/25 transition cursor-pointer">
                  <span>
                    {uploadingPhoto
                      ? "Uploading..."
                      : avatarUrl
                        ? "Change Photo"
                        : "Upload Photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingPhoto}
                    onChange={handleAvatarChange}
                    className="sr-only"
                  />
                </label>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={async () => {
                      setAvatarUrl("");
                      if (supabase) {
                        await supabase.auth.updateUser({
                          data: { avatar_url: "" },
                        });
                      }
                    }}
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section 1: Identity & DOB */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="prof-name"
                className="block text-xs font-bold text-slate-300"
              >
                Full Name *
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="prof-dob"
                className="block text-xs font-bold text-slate-300"
              >
                Date of Birth (DOB) *
              </label>
              <input
                id="prof-dob"
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="prof-gender"
                className="block text-xs font-bold text-slate-300"
              >
                Gender
              </label>
              <select
                id="prof-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="prof-cat"
                className="block text-xs font-bold text-slate-300"
              >
                Reservation Category (Age Relaxation)
              </label>
              <select
                id="prof-cat"
                value={reservationCategory}
                onChange={(e) => setReservationCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
              >
                <option value="GEN">General / UR (+0 yrs)</option>
                <option value="EWS">EWS (+0 yrs)</option>
                <option value="OBC">OBC-NCL (+3 yrs)</option>
                <option value="SC">SC (+5 yrs)</option>
                <option value="ST">ST (+5 yrs)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPwbd}
                onChange={(e) => setIsPwbd(e.target.checked)}
                className="rounded border-slate-600"
              />
              <span>PwBD / Divyang Candidate (+10 yrs relaxation)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isExServiceman}
                onChange={(e) => setIsExServiceman(e.target.checked)}
                className="rounded border-slate-600"
              />
              <span>Ex-Serviceman</span>
            </label>
          </div>

          {/* Section 2: Multi-Qualification Selector */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="text-xs font-extrabold text-sky-300">
              🎓 Educational Qualifications (Select all that you hold)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {QUALIFICATION_OPTIONS.map((opt) => {
                const selected = qualifications.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleQualification(opt.id)}
                    className={`text-left rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      selected
                        ? "border-indigo-500 bg-indigo-500/20 text-indigo-200"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 space-y-1">
              <label
                htmlFor="prof-stream"
                className="block text-xs font-bold text-slate-300"
              >
                Degree Stream / Subjects (Optional)
              </label>
              <input
                id="prof-stream"
                type="text"
                value={degreeStream}
                onChange={(e) => setDegreeStream(e.target.value)}
                placeholder="e.g. B.Sc Physics / B.Tech CSE / B.Com / Arts"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Section 3: Experience & State */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="prof-exp"
                className="block text-xs font-bold text-slate-300"
              >
                Work Experience
              </label>
              <select
                id="prof-exp"
                value={experienceStatus}
                onChange={(e) =>
                  setExperienceStatus(
                    e.target.value as "FRESHER" | "EXPERIENCED"
                  )
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
              >
                <option value="FRESHER">No Experience (Fresher)</option>
                <option value="EXPERIENCED">Experienced</option>
              </select>
            </div>

            {experienceStatus === "EXPERIENCED" && (
              <div className="space-y-1">
                <label
                  htmlFor="prof-exp-yrs"
                  className="block text-xs font-bold text-slate-300"
                >
                  Years of Experience
                </label>
                <input
                  id="prof-exp-yrs"
                  type="number"
                  min={0}
                  max={40}
                  value={experienceYears}
                  onChange={(e) =>
                    setExperienceYears(Number(e.target.value) || 0)
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
                />
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="prof-state"
                className="block text-xs font-bold text-slate-300"
              >
                Home State
              </label>
              <select
                id="prof-state"
                value={homeState}
                onChange={(e) => setHomeState(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Section 4: Target Exam Sections */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-slate-300">
              🎯 Target Exam Sections (Multi-Select)
            </p>
            <div className="flex flex-wrap gap-2">
              {INDIAN_GOV_EXAM_CATEGORIES.map((cat) => {
                const active = targetExamSections.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleExamSection(cat.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-200"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    {cat.icon} {cat.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
              {errorMsg}
            </p>
          )}
          {savedMsg && (
            <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
              ✓ {savedMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-60 transition cursor-pointer"
          >
            {saving ? "Saving Candidate Profile..." : "Save Profile & Continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
