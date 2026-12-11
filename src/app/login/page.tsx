"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const supabase = createSupabaseBrowserClient();

  async function handleGoogleLogin() {
    if (!supabase) {
      setErrorMsg(
        "Supabase keys are not configured in .env.local yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY first."
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) setErrorMsg(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setErrorMsg(
        "Supabase keys are not configured in .env.local yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY first."
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          router.push("/profile");
          router.refresh();
        } else {
          setInfoMsg(
            "Verification link sent to your email! Confirm it and then sign in to complete your Candidate Profile."
          );
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("onboarding_completed")
            .eq("id", data.user.id)
            .maybeSingle();

          router.push(profile?.onboarding_completed ? "/" : "/profile");
          router.refresh();
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh flex items-center justify-center bg-slate-950 px-4 py-10 text-slate-100">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <img
            src="/JOBLOCKERLOGO.png"
            alt="JOBLOCKER"
            className="h-12 w-12 object-contain"
          />
          <div>
            <h1 className="text-xl font-black tracking-tight text-white">
              JOBLOCKER
            </h1>
            <p className="text-xs font-medium text-slate-400">
              Govt Exam Tracker • Cloud Portal
            </p>
          </div>
        </div>

        {!supabase && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-1">
            <p className="font-bold text-amber-300">
              ⚠️ Supabase Cloud Keys Pending
            </p>
            <p>
              Add{" "}
              <code className="font-mono text-amber-100">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              and{" "}
              <code className="font-mono text-amber-100">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{" "}
              in <code className="font-mono">.env.local</code> (or Vercel) to
              activate Cloud Login.
            </p>
            <Link
              href="/"
              className="inline-block pt-1 font-bold text-sky-300 underline"
            >
              ← Back to Local Workspace
            </Link>
          </div>
        )}

        <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMsg(null);
            }}
            className={`flex-1 rounded-lg py-2 transition cursor-pointer ${
              mode === "signin"
                ? "bg-sky-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
            }}
            className={`flex-1 rounded-lg py-2 transition cursor-pointer ${
              mode === "signup"
                ? "bg-sky-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleLogin}
          className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-700 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-slate-100 disabled:opacity-60 transition cursor-pointer"
        >
          <span>G</span>
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-3.5">
          {mode === "signup" && (
            <div className="space-y-1">
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-bold text-slate-300"
              >
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Manas Jana"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
              />
            </div>
          )}

          <div className="space-y-1">
            <label
              htmlFor="auth-email"
              className="block text-xs font-bold text-slate-300"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="auth-password"
              className="block text-xs font-bold text-slate-300"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
              {errorMsg}
            </p>
          )}
          {infoMsg && (
            <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
              {infoMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-sky-500 disabled:opacity-60 transition cursor-pointer"
          >
            {loading
              ? "Please wait..."
              : mode === "signin"
                ? "Sign In to JOBLOCKER"
                : "Create Account & Setup Profile"}
          </button>
        </form>
      </div>
    </main>
  );
}
