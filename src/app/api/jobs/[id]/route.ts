import { NextResponse } from "next/server";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import {
  db,
  UPLOADS_DIR,
  JobEntry,
  getAllJobsWithNotifications,
} from "@/lib/db";
import { scanJobForExamDate } from "@/lib/scanner";
import { detectExamCategoryFromText } from "@/lib/examCategories";
import {
  getSupabaseAuthContext,
  getJobsForCurrentUser,
  savePdfBufferForUser,
  removePdfForUser,
  decodeCloudPdfSummary,
  encodeCloudPdfSummary,
} from "@/lib/jobsService";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const jobId = Number(id);
    if (!Number.isInteger(jobId)) {
      return NextResponse.json({ error: "Invalid job ID" }, { status: 400 });
    }

    const { supabase, user } = await getSupabaseAuthContext();
    if (supabase) {
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { data: existing } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!existing) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }

      await removePdfForUser(
        user.id,
        existing.pdf_filename || null,
        existing.pdf_storage_path || null
      );

      await supabase
        .from("jobs")
        .delete()
        .eq("id", jobId)
        .eq("user_id", user.id);

      const jobs = await getJobsForCurrentUser();
      return NextResponse.json({ jobs });
    }

    // Local SQLite fallback
    const existing = db
      .prepare(`SELECT * FROM jobs WHERE id = ?`)
      .get(jobId) as JobEntry | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existing.pdf_filename) {
      const pdfPath = path.join(UPLOADS_DIR, existing.pdf_filename);
      if (fs.existsSync(pdfPath)) {
        try {
          fs.unlinkSync(pdfPath);
        } catch {
          // Ignore file removal error if locked
        }
      }
    }

    db.prepare(`DELETE FROM jobs WHERE id = ?`).run(jobId);

    const jobs = getAllJobsWithNotifications();
    return NextResponse.json({ jobs });
  } catch (error) {
    console.error("Failed to delete job:", error);
    return NextResponse.json(
      { error: "Failed to delete job entry" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const jobId = Number(id);
    if (!Number.isInteger(jobId)) {
      return NextResponse.json({ error: "Invalid job ID" }, { status: 400 });
    }

    const { supabase, user } = await getSupabaseAuthContext();
    if (supabase && !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let existing: JobEntry | undefined;
    let existingStoragePath = "";

    if (supabase && user) {
      const { data: row } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (row) {
        const decoded = decodeCloudPdfSummary(row.pdf_summary);
        existingStoragePath = row.pdf_storage_path || "";
        existing = {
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
        };
      }
    } else {
      existing = db
        .prepare(`SELECT * FROM jobs WHERE id = ?`)
        .get(jobId) as JobEntry | undefined;
    }

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const contentType = request.headers.get("content-type") || "";

    let title: string | undefined;
    let exam_category: string | undefined;
    let login_id: string | undefined;
    let login_password: string | undefined;
    let website_url: string | undefined;
    let applied_date: string | undefined;
    let newPdfFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      if (formData.has("title")) {
        title = (formData.get("title") as string)?.trim();
      }
      if (formData.has("exam_category")) {
        exam_category = (formData.get("exam_category") as string)?.trim();
      }
      if (formData.has("login_id")) {
        login_id = (formData.get("login_id") as string)?.trim();
      }
      if (formData.has("login_password")) {
        login_password = (formData.get("login_password") as string)?.trim();
      }
      if (formData.has("website_url")) {
        website_url = (formData.get("website_url") as string)?.trim();
      }
      if (formData.has("applied_date")) {
        applied_date = (formData.get("applied_date") as string)?.trim();
      }
      const maybePdf = formData.get("pdf");
      if (maybePdf instanceof File && maybePdf.size > 0) {
        newPdfFile = maybePdf;
      }
    } else {
      const body = await request.json();
      title = body.title !== undefined ? String(body.title).trim() : undefined;
      exam_category =
        body.exam_category !== undefined
          ? String(body.exam_category).trim()
          : undefined;
      login_id =
        body.login_id !== undefined ? String(body.login_id).trim() : undefined;
      login_password =
        body.login_password !== undefined
          ? String(body.login_password).trim()
          : undefined;
      website_url =
        body.website_url !== undefined
          ? String(body.website_url).trim()
          : undefined;
      applied_date =
        body.applied_date !== undefined
          ? String(body.applied_date).trim()
          : undefined;
    }

    const finalTitle = title && title.length > 0 ? title : existing.title;
    const finalAppliedDate =
      applied_date && applied_date.length > 0
        ? applied_date
        : existing.applied_date;
    const finalWebsiteUrl =
      website_url !== undefined ? website_url : existing.website_url;
    const finalLoginId =
      login_id !== undefined ? login_id : existing.login_id;
    const finalLoginPassword =
      login_password !== undefined ? login_password : existing.login_password;

    let finalExamCategory =
      exam_category && exam_category.length > 0
        ? exam_category
        : existing.exam_category;

    if (finalExamCategory === "AUTO") {
      finalExamCategory = detectExamCategoryFromText(
        `${finalTitle} ${newPdfFile?.name || existing.pdf_original_name || ""}`
      ).id;
    }

    let finalPdfFilename = existing.pdf_filename;
    let finalPdfOriginalName = existing.pdf_original_name;
    let finalStoragePath = existingStoragePath;
    let finalSummaryEn = existing.pdf_summary_en;
    let finalSummaryBn = existing.pdf_summary_bn;
    let finalWordCount = existing.pdf_word_count;

    if (newPdfFile) {
      if (
        newPdfFile.type !== "application/pdf" &&
        !newPdfFile.name.toLowerCase().endsWith(".pdf")
      ) {
        return NextResponse.json(
          { error: "Only PDF files are allowed." },
          { status: 400 }
        );
      }

      finalPdfOriginalName = newPdfFile.name;
      const safeBase = path
        .basename(newPdfFile.name, path.extname(newPdfFile.name))
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 50);
      const uniqueSuffix = crypto.randomBytes(6).toString("hex");
      finalPdfFilename = `${Date.now()}_${uniqueSuffix}_${safeBase}.pdf`;

      const arrayBuffer = await newPdfFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      // Save the new PDF first; only remove the old one once the new one is stored.
      finalStoragePath = await savePdfBufferForUser(
        user?.id ?? null,
        finalPdfFilename,
        buffer
      );
      await removePdfForUser(
        user?.id ?? null,
        existing.pdf_filename,
        existingStoragePath
      );

      const scanResult = await scanJobForExamDate({
        title: finalTitle,
        pdf_filename: finalPdfFilename,
        website_url: finalWebsiteUrl,
        applied_date: finalAppliedDate,
      });

      finalSummaryEn = JSON.stringify(scanResult.bulletsEn);
      finalSummaryBn = JSON.stringify(scanResult.bulletsBn);
      finalWordCount = scanResult.wordCount;
    }

    if (supabase && user) {
      let bulletsEn = [];
      let bulletsBn = [];
      try {
        bulletsEn = JSON.parse(finalSummaryEn || "[]");
      } catch {
        bulletsEn = [];
      }
      try {
        bulletsBn = JSON.parse(finalSummaryBn || "[]");
      } catch {
        bulletsBn = [];
      }

      const { error: updateError } = await supabase
        .from("jobs")
        .update({
          title: finalTitle,
          exam_category: finalExamCategory,
          pdf_filename: finalPdfFilename || "",
          pdf_storage_path: finalStoragePath,
          login_id: finalLoginId,
          login_password: finalLoginPassword,
          website_url: finalWebsiteUrl,
          applied_date: finalAppliedDate,
          pdf_summary: encodeCloudPdfSummary({
            originalName: finalPdfOriginalName,
            bulletsEn,
            bulletsBn,
            wordCount: finalWordCount,
          }),
        })
        .eq("id", jobId)
        .eq("user_id", user.id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message || "Failed to update job in Supabase." },
          { status: 500 }
        );
      }

      const jobs = await getJobsForCurrentUser();
      return NextResponse.json({ jobs });
    }

    db.prepare(
      `UPDATE jobs
       SET title = ?,
           exam_category = ?,
           pdf_filename = ?,
           pdf_original_name = ?,
           login_id = ?,
           login_password = ?,
           website_url = ?,
           applied_date = ?,
           pdf_summary_en = ?,
           pdf_summary_bn = ?,
           pdf_word_count = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(
      finalTitle,
      finalExamCategory,
      finalPdfFilename,
      finalPdfOriginalName,
      finalLoginId,
      finalLoginPassword,
      finalWebsiteUrl,
      finalAppliedDate,
      finalSummaryEn,
      finalSummaryBn,
      finalWordCount,
      jobId
    );

    const jobs = getAllJobsWithNotifications();
    return NextResponse.json({ jobs });
  } catch (error) {
    console.error("Failed to update job:", error);
    return NextResponse.json(
      { error: "Failed to update job entry" },
      { status: 500 }
    );
  }
}
