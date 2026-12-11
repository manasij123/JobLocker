import {
  db,
  UPLOADS_DIR,
  getAllJobsWithNotifications,
  type JobWithNotifications,
  type JobNotification,
  type ExamBulletCategory,
} from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import fs from "fs";
import path from "path";

interface CloudPdfSummaryPayload {
  originalName: string | null;
  bulletsEn: ExamBulletCategory[];
  bulletsBn: ExamBulletCategory[];
  wordCount: number;
}

export function encodeCloudPdfSummary(payload: CloudPdfSummaryPayload): string {
  return JSON.stringify(payload);
}

export function decodeCloudPdfSummary(raw: string | null | undefined): CloudPdfSummaryPayload {
  if (!raw) {
    return { originalName: null, bulletsEn: [], bulletsBn: [], wordCount: 0 };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CloudPdfSummaryPayload>;
    return {
      originalName: parsed.originalName ?? null,
      bulletsEn: Array.isArray(parsed.bulletsEn) ? parsed.bulletsEn : [],
      bulletsBn: Array.isArray(parsed.bulletsBn) ? parsed.bulletsBn : [],
      wordCount: typeof parsed.wordCount === "number" ? parsed.wordCount : 0,
    };
  } catch {
    return { originalName: null, bulletsEn: [], bulletsBn: [], wordCount: 0 };
  }
}

export async function getSupabaseAuthContext() {
  if (!isSupabaseConfigured()) {
    return { supabase: null, user: null };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { supabase: null, user: null };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getJobsForCurrentUser(): Promise<JobWithNotifications[]> {
  const { supabase, user } = await getSupabaseAuthContext();

  if (!supabase) {
    return getAllJobsWithNotifications();
  }

  if (!user) {
    return [];
  }

  const { data: jobRows, error: jobsError } = await supabase
    .from("jobs")
    .select("*")
    .eq("user_id", user.id)
    .order("applied_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (jobsError || !jobRows) {
    return [];
  }

  const { data: notifRows } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const notifsByJob = new Map<number, JobNotification[]>();
  for (const n of notifRows ?? []) {
    const list = notifsByJob.get(Number(n.job_id)) ?? [];
    list.push({
      id: Number(n.id),
      job_id: Number(n.job_id),
      message: n.message,
      exam_date: n.exam_date || null,
      source: n.source || "manual",
      type: n.exam_date ? "exam_scheduled" : "info",
      is_read: n.is_read ? 1 : 0,
      created_at: n.created_at,
    });
    notifsByJob.set(Number(n.job_id), list);
  }

  return jobRows.map((row) => {
    const decoded = decodeCloudPdfSummary(row.pdf_summary);
    return {
      id: Number(row.id),
      title: row.title,
      exam_category: row.exam_category || "OTHER_GOVT",
      pdf_filename: row.pdf_filename || null,
      pdf_original_name: decoded.originalName || row.pdf_filename || null,
      login_id: row.login_id || "",
      login_password: row.login_password || "",
      applied_date: row.applied_date,
      website_url: row.website_url || "",
      pdf_summary_en: JSON.stringify(decoded.bulletsEn),
      pdf_summary_bn: JSON.stringify(decoded.bulletsBn),
      pdf_word_count: decoded.wordCount,
      created_at: row.created_at,
      updated_at: row.created_at,
      notifications: notifsByJob.get(Number(row.id)) ?? [],
      bullets_en: decoded.bulletsEn,
      bullets_bn: decoded.bulletsBn,
    };
  });
}

export async function savePdfBufferForUser(
  userId: string | null,
  storedFilename: string,
  buffer: Buffer
): Promise<string> {
  const { supabase } = await getSupabaseAuthContext();
  if (supabase && userId) {
    const storagePath = `${userId}/${storedFilename}`;
    const { error: uploadError } = await supabase.storage
      .from("job-pdfs")
      .upload(storagePath, buffer, {
        contentType: "application/pdf",
        upsert: false,
      });
    if (uploadError) {
      throw new Error(`PDF upload failed: ${uploadError.message}`);
    }
    // Also write to /tmp or UPLOADS_DIR if writable so unpdf scanner can read it if needed
    try {
      if (fs.existsSync(UPLOADS_DIR)) {
        fs.writeFileSync(path.join(UPLOADS_DIR, storedFilename), buffer);
      }
    } catch {
      // Ignore on read-only serverless filesystem (Vercel)
    }
    return storagePath;
  }

  fs.writeFileSync(path.join(UPLOADS_DIR, storedFilename), buffer);
  return storedFilename;
}

export async function removePdfForUser(
  userId: string | null,
  pdfFilename: string | null,
  storagePath?: string | null
) {
  if (!pdfFilename) return;
  const { supabase } = await getSupabaseAuthContext();
  if (supabase && userId) {
    const targetPath = storagePath || `${userId}/${pdfFilename}`;
    await supabase.storage.from("job-pdfs").remove([targetPath]);
  }
  const localPath = path.join(UPLOADS_DIR, pdfFilename);
  if (fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
    } catch {
      // Ignore
    }
  }
}

export { db };
