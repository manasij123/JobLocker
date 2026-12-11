import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export interface CandidateProfile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string;
  dob: string | null;
  gender: string;
  reservation_category: "GEN" | "EWS" | "OBC" | "SC" | "ST";
  is_pwbd: boolean;
  is_ex_serviceman: boolean;
  qualifications: string[];
  degree_stream: string;
  experience_status: "FRESHER" | "EXPERIENCED";
  experience_years: number;
  home_state: string;
  target_exam_sections: string[];
  onboarding_completed: boolean;
}

export async function getCurrentCandidateContext(): Promise<{
  userId: string | null;
  email: string | null;
  profile: CandidateProfile | null;
}> {
  if (!isSupabaseConfigured()) {
    return { userId: null, email: null, profile: null };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { userId: null, email: null, profile: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, email: null, profile: null };
  }

  const { data: row } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!row) {
    return {
      userId: user.id,
      email: user.email ?? null,
      profile: {
        id: user.id,
        full_name:
          (user.user_metadata?.full_name as string | undefined) || "",
        email: user.email ?? "",
        avatar_url:
          (user.user_metadata?.avatar_url as string | undefined) || "",
        dob: null,
        gender: "Prefer not to say",
        reservation_category: "GEN",
        is_pwbd: false,
        is_ex_serviceman: false,
        qualifications: ["GRADUATE"],
        degree_stream: "",
        experience_status: "FRESHER",
        experience_years: 0,
        home_state: "West Bengal",
        target_exam_sections: [],
        onboarding_completed: false,
      },
    };
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: {
      id: row.id,
      full_name: row.full_name || "",
      email: row.email || user.email || "",
      avatar_url:
        row.avatar_url ||
        (user.user_metadata?.avatar_url as string | undefined) ||
        "",
      dob: row.dob || null,
      gender: row.gender || "Prefer not to say",
      reservation_category: (row.reservation_category || "GEN") as CandidateProfile["reservation_category"],
      is_pwbd: Boolean(row.is_pwbd),
      is_ex_serviceman: Boolean(row.is_ex_serviceman),
      qualifications: Array.isArray(row.qualifications)
        ? row.qualifications
        : ["GRADUATE"],
      degree_stream: row.degree_stream || "",
      experience_status:
        row.experience_status === "EXPERIENCED" ? "EXPERIENCED" : "FRESHER",
      experience_years: Number(row.experience_years) || 0,
      home_state: row.home_state || "West Bengal",
      target_exam_sections: Array.isArray(row.target_exam_sections)
        ? row.target_exam_sections
        : [],
      onboarding_completed: Boolean(row.onboarding_completed),
    },
  };
}
