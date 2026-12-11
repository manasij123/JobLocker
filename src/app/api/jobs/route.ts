import { NextResponse, connection } from "next/server";
import crypto from "crypto";
import path from "path";
import { db, getAllJobsWithNotifications } from "@/lib/db";
import { scanJobForExamDate, inferPortalFromTitle } from "@/lib/scanner";
import {
  detectExamCategoryFromText,
  getExamCategoryById,
} from "@/lib/examCategories";
import {
  getSupabaseAuthContext,
  getJobsForCurrentUser,
  savePdfBufferForUser,
  encodeCloudPdfSummary,
} from "@/lib/jobsService";

export async function GET() {
  await connection();
  try {
    const jobs = await getJobsForCurrentUser();
    return NextResponse.json({ jobs });
  } catch (error) {
    console.error("Failed to fetch jobs:", error);
    return NextResponse.json(
      { error: "Failed to fetch job entries" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await getSupabaseAuthContext();
    if (supabase && !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();

    const title = (formData.get("title") as string | null)?.trim();
    const rawExamCategory = (
      formData.get("exam_category") as string | null
    )?.trim();
    const appliedDate =
      (formData.get("applied_date") as string | null)?.trim() ||
      new Date().toISOString().split("T")[0];
    const loginId = (formData.get("login_id") as string | null)?.trim() || "";
    const loginPassword =
      (formData.get("login_password") as string | null)?.trim() || "";
    const rawWebsiteUrl =
      (formData.get("website_url") as string | null)?.trim() || "";
    const manualExamDate =
      (formData.get("exam_date") as string | null)?.trim() || "";
    const pdfFile = formData.get("pdf") as File | null;

    if (!title) {
      return NextResponse.json(
        { error: "Job title is required." },
        { status: 400 }
      );
    }

    const autoDetectedCat = detectExamCategoryFromText(
      `${title} ${pdfFile?.name || ""}`
    );
    const examCategory =
      rawExamCategory && rawExamCategory !== "AUTO" && rawExamCategory !== ""
        ? rawExamCategory
        : autoDetectedCat.id;

    const categoryMeta = getExamCategoryById(examCategory);
    const inferredPortal = inferPortalFromTitle(title);
    const websiteUrl =
      rawWebsiteUrl ||
      inferredPortal?.url ||
      categoryMeta.defaultPortalUrl ||
      "";

    let storedFilename: string | null = null;
    let originalPdfName: string | null = null;
    let storagePath = "";

    if (pdfFile && pdfFile.size > 0) {
      if (
        pdfFile.type !== "application/pdf" &&
        !pdfFile.name.toLowerCase().endsWith(".pdf")
      ) {
        return NextResponse.json(
          { error: "Only PDF files are allowed for the notification upload." },
          { status: 400 }
        );
      }

      originalPdfName = pdfFile.name;
      const safeBase = path
        .basename(pdfFile.name, path.extname(pdfFile.name))
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 50);
      const uniqueSuffix = crypto.randomBytes(6).toString("hex");
      storedFilename = `${Date.now()}_${uniqueSuffix}_${safeBase}.pdf`;

      const arrayBuffer = await pdfFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      storagePath = await savePdfBufferForUser(
        user?.id ?? null,
        storedFilename,
        buffer
      );
    }

    const scanResult = await scanJobForExamDate({
      title,
      pdf_filename: storedFilename,
      website_url: websiteUrl,
      applied_date: appliedDate,
    });

    const notifMessage = manualExamDate
      ? `[${categoryMeta.shortLabel}] Scheduled exam date recorded for "${title}"${scanResult.wordCount > 0 ? ` (${scanResult.wordCount.toLocaleString()} words scanned from PDF)` : ""}.`
      : scanResult.message;
    const notifExamDate = manualExamDate || scanResult.examDate;
    const notifSource = manualExamDate ? "manual" : scanResult.source;

    if (supabase && user) {
      const { data: insertedJob, error: insertError } = await supabase
        .from("jobs")
        .insert({
          user_id: user.id,
          title,
          applied_date: appliedDate,
          exam_category: examCategory,
          website_url: websiteUrl,
          login_id: loginId,
          login_password: loginPassword,
          pdf_filename: storedFilename || "",
          pdf_storage_path: storagePath,
          pdf_summary: encodeCloudPdfSummary({
            originalName: originalPdfName,
            bulletsEn: scanResult.bulletsEn,
            bulletsBn: scanResult.bulletsBn,
            wordCount: scanResult.wordCount,
          }),
        })
        .select("id")
        .single();

      if (insertError || !insertedJob) {
        return NextResponse.json(
          { error: insertError?.message || "Failed to save job to Supabase." },
          { status: 500 }
        );
      }

      const { error: notifError } = await supabase.from("notifications").insert({
        user_id: user.id,
        job_id: insertedJob.id,
        exam_date: notifExamDate,
        message: notifMessage,
        source: notifSource,
        is_read: false,
      });
      if (notifError) {
        console.error("Failed to create exam notification:", notifError);
      }

      const jobs = await getJobsForCurrentUser();
      return NextResponse.json(
        { jobs, createdJobId: Number(insertedJob.id) },
        { status: 201 }
      );
    }

    // Local SQLite fallback
    const insertResult = db
      .prepare(
        `INSERT INTO jobs (
          title,
          exam_category,
          pdf_filename,
          pdf_original_name,
          login_id,
          login_password,
          applied_date,
          website_url,
          pdf_summary_en,
          pdf_summary_bn,
          pdf_word_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title,
        examCategory,
        storedFilename,
        originalPdfName,
        loginId,
        loginPassword,
        appliedDate,
        websiteUrl,
        JSON.stringify(scanResult.bulletsEn),
        JSON.stringify(scanResult.bulletsBn),
        scanResult.wordCount
      );

    const jobId = Number(insertResult.lastInsertRowid);

    db.prepare(
      `INSERT INTO notifications (job_id, message, exam_date, source, type)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      jobId,
      notifMessage,
      notifExamDate,
      notifSource,
      manualExamDate ? "exam_scheduled" : scanResult.type
    );

    const jobs = getAllJobsWithNotifications();
    return NextResponse.json({ jobs, createdJobId: jobId }, { status: 201 });
  } catch (error) {
    console.error("Failed to create job entry:", error);
    return NextResponse.json(
      { error: "Failed to save job application." },
      { status: 500 }
    );
  }
}
