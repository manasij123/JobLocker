import { NextResponse } from "next/server";
import {
  db,
  JobEntry,
  ExamBulletCategory,
  getAllJobsWithNotifications,
} from "@/lib/db";
import {
  scanJobForExamDate,
  translateBulletsToBengali,
} from "@/lib/scanner";
import {
  getSupabaseAuthContext,
  getJobsForCurrentUser,
  decodeCloudPdfSummary,
  encodeCloudPdfSummary,
} from "@/lib/jobsService";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, job_id, message, exam_date, source } = body;
    const allowedSource =
      source === "reminder-last-date" || source === "reminder-admit-card"
        ? source
        : "manual";

    const { supabase, user } = await getSupabaseAuthContext();
    if (supabase && !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (supabase && user) {
      if (action === "translate-bn" && job_id) {
        const { data: row } = await supabase
          .from("jobs")
          .select("*")
          .eq("id", Number(job_id))
          .eq("user_id", user.id)
          .maybeSingle();

        if (!row) {
          return NextResponse.json({ error: "Job not found" }, { status: 404 });
        }

        const decoded = decodeCloudPdfSummary(row.pdf_summary);
        let bulletsEn = decoded.bulletsEn;
        let bulletsBn = decoded.bulletsBn;
        let wordCount = decoded.wordCount;

        if (bulletsEn.length === 0) {
          const scanResult = await scanJobForExamDate({
            title: row.title,
            pdf_filename: row.pdf_filename || null,
            website_url: row.website_url || "",
            applied_date: row.applied_date,
          });
          bulletsEn = scanResult.bulletsEn;
          bulletsBn = scanResult.bulletsBn;
          wordCount = scanResult.wordCount;
        } else {
          bulletsBn = await translateBulletsToBengali(bulletsEn);
        }

        await supabase
          .from("jobs")
          .update({
            pdf_summary: encodeCloudPdfSummary({
              originalName: decoded.originalName,
              bulletsEn,
              bulletsBn,
              wordCount,
            }),
          })
          .eq("id", Number(job_id))
          .eq("user_id", user.id);

        const jobs = await getJobsForCurrentUser();
        return NextResponse.json({ jobs });
      }

      if (action === "scan" && job_id) {
        const { data: row } = await supabase
          .from("jobs")
          .select("*")
          .eq("id", Number(job_id))
          .eq("user_id", user.id)
          .maybeSingle();

        if (!row) {
          return NextResponse.json({ error: "Job not found" }, { status: 404 });
        }

        const decoded = decodeCloudPdfSummary(row.pdf_summary);
        const scanResult = await scanJobForExamDate({
          title: row.title,
          pdf_filename: row.pdf_filename || null,
          website_url: row.website_url || "",
          applied_date: row.applied_date,
        });

        await supabase
          .from("jobs")
          .update({
            pdf_summary: encodeCloudPdfSummary({
              originalName: decoded.originalName,
              bulletsEn: scanResult.bulletsEn,
              bulletsBn: scanResult.bulletsBn,
              wordCount: scanResult.wordCount,
            }),
          })
          .eq("id", Number(job_id))
          .eq("user_id", user.id);

        await supabase.from("notifications").insert({
          user_id: user.id,
          job_id: Number(job_id),
          message: scanResult.message,
          exam_date: scanResult.examDate,
          source: scanResult.source,
          is_read: false,
        });

        const jobs = await getJobsForCurrentUser();
        return NextResponse.json({ jobs, scanResult });
      }

      if (action === "scan-all") {
        const { data: allRows } = await supabase
          .from("jobs")
          .select("*")
          .eq("user_id", user.id);

        const newlyAnnounced: Array<{ jobTitle: string; examDate: string }> =
          [];

        for (const row of allRows ?? []) {
          const decoded = decodeCloudPdfSummary(row.pdf_summary);
          const scanResult = await scanJobForExamDate({
            title: row.title,
            pdf_filename: row.pdf_filename || null,
            website_url: row.website_url || "",
            applied_date: row.applied_date,
          });

          await supabase
            .from("jobs")
            .update({
              pdf_summary: encodeCloudPdfSummary({
                originalName: decoded.originalName,
                bulletsEn: scanResult.bulletsEn,
                bulletsBn: scanResult.bulletsBn,
                wordCount: scanResult.wordCount,
              }),
            })
            .eq("id", row.id)
            .eq("user_id", user.id);

          if (scanResult.examDate) {
            const { data: existingDate } = await supabase
              .from("notifications")
              .select("id")
              .eq("job_id", row.id)
              .eq("exam_date", scanResult.examDate)
              .limit(1)
              .maybeSingle();

            if (!existingDate) {
              await supabase.from("notifications").insert({
                user_id: user.id,
                job_id: row.id,
                message: scanResult.message,
                exam_date: scanResult.examDate,
                source: scanResult.source,
                is_read: false,
              });
              newlyAnnounced.push({
                jobTitle: row.title,
                examDate: scanResult.examDate,
              });
            }
          }
        }

        const jobs = await getJobsForCurrentUser();
        return NextResponse.json({ jobs, newlyAnnounced });
      }

      if (!job_id || (!message && !exam_date)) {
        return NextResponse.json(
          { error: "job_id and either exam_date or message are required" },
          { status: 400 }
        );
      }

      const finalMessage =
        message?.trim() ||
        (allowedSource === "reminder-last-date"
          ? `⏳ Application Form Last Date: ${exam_date}. Submit your form before deadline!`
          : allowedSource === "reminder-admit-card"
            ? `🎫 Admit Card Release Date: ${exam_date}. Download & verify exam centre!`
            : `Exam scheduled on ${exam_date}. Prepare admit card and required documents.`);

      await supabase.from("notifications").insert({
        user_id: user.id,
        job_id: Number(job_id),
        message: finalMessage,
        exam_date: exam_date || null,
        source: allowedSource,
        is_read: false,
      });

      const jobs = await getJobsForCurrentUser();
      return NextResponse.json({ jobs }, { status: 201 });
    }

    // Local SQLite fallback
    if (action === "translate-bn" && job_id) {
      const job = db
        .prepare(`SELECT * FROM jobs WHERE id = ?`)
        .get(Number(job_id)) as JobEntry | undefined;

      if (!job) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }

      let bulletsEn: ExamBulletCategory[] = [];
      try {
        bulletsEn = JSON.parse(job.pdf_summary_en || "[]");
      } catch {
        bulletsEn = [];
      }

      if (bulletsEn.length === 0) {
        const scanResult = await scanJobForExamDate(job);
        bulletsEn = scanResult.bulletsEn;
        db.prepare(
          `UPDATE jobs
           SET pdf_summary_en = ?, pdf_summary_bn = ?, pdf_word_count = ?, updated_at = datetime('now', 'localtime')
           WHERE id = ?`
        ).run(
          JSON.stringify(scanResult.bulletsEn),
          JSON.stringify(scanResult.bulletsBn),
          scanResult.wordCount,
          job.id
        );
      } else {
        const bulletsBn = await translateBulletsToBengali(bulletsEn);
        db.prepare(
          `UPDATE jobs
           SET pdf_summary_bn = ?, updated_at = datetime('now', 'localtime')
           WHERE id = ?`
        ).run(JSON.stringify(bulletsBn), job.id);
      }

      const jobs = getAllJobsWithNotifications();
      return NextResponse.json({ jobs });
    }

    if (action === "scan" && job_id) {
      const job = db
        .prepare(`SELECT * FROM jobs WHERE id = ?`)
        .get(Number(job_id)) as JobEntry | undefined;

      if (!job) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }

      const scanResult = await scanJobForExamDate(job);

      db.prepare(
        `UPDATE jobs
         SET pdf_summary_en = ?, pdf_summary_bn = ?, pdf_word_count = ?, updated_at = datetime('now', 'localtime')
         WHERE id = ?`
      ).run(
        JSON.stringify(scanResult.bulletsEn),
        JSON.stringify(scanResult.bulletsBn),
        scanResult.wordCount,
        job.id
      );

      db.prepare(
        `INSERT INTO notifications (job_id, message, exam_date, source, type)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        job.id,
        scanResult.message,
        scanResult.examDate,
        scanResult.source,
        scanResult.type
      );

      const jobs = getAllJobsWithNotifications();
      return NextResponse.json({ jobs, scanResult });
    }

    if (action === "scan-all") {
      const allJobs = db.prepare(`SELECT * FROM jobs`).all() as JobEntry[];
      const newlyAnnounced: Array<{ jobTitle: string; examDate: string }> = [];

      for (const job of allJobs) {
        const scanResult = await scanJobForExamDate(job);

        db.prepare(
          `UPDATE jobs
           SET pdf_summary_en = ?, pdf_summary_bn = ?, pdf_word_count = ?, updated_at = datetime('now', 'localtime')
           WHERE id = ?`
        ).run(
          JSON.stringify(scanResult.bulletsEn),
          JSON.stringify(scanResult.bulletsBn),
          scanResult.wordCount,
          job.id
        );

        const countRow = db
          .prepare(
            `SELECT COUNT(*) as cnt FROM notifications WHERE job_id = ?`
          )
          .get(job.id) as { cnt: number };

        if (scanResult.examDate) {
          const existingDateRow = db
            .prepare(
              `SELECT id FROM notifications WHERE job_id = ? AND exam_date = ? LIMIT 1`
            )
            .get(job.id, scanResult.examDate) as { id: number } | undefined;

          if (!existingDateRow) {
            db.prepare(
              `INSERT INTO notifications (job_id, message, exam_date, source, type)
               VALUES (?, ?, ?, ?, ?)`
            ).run(
              job.id,
              scanResult.message,
              scanResult.examDate,
              scanResult.source,
              scanResult.type
            );
            newlyAnnounced.push({
              jobTitle: job.title,
              examDate: scanResult.examDate,
            });
          }
        } else if (countRow.cnt === 0) {
          db.prepare(
            `INSERT INTO notifications (job_id, message, exam_date, source, type)
             VALUES (?, ?, ?, ?, ?)`
          ).run(
            job.id,
            scanResult.message,
            null,
            scanResult.source,
            scanResult.type
          );
        }
      }

      const jobs = getAllJobsWithNotifications();
      return NextResponse.json({ jobs, newlyAnnounced });
    }

    if (!job_id || (!message && !exam_date)) {
      return NextResponse.json(
        { error: "job_id and either exam_date or message are required" },
        { status: 400 }
      );
    }

    const finalMessage =
      message?.trim() ||
      (allowedSource === "reminder-last-date"
        ? `⏳ Application Form Last Date: ${exam_date}. Submit your form before deadline!`
        : allowedSource === "reminder-admit-card"
          ? `🎫 Admit Card Release Date: ${exam_date}. Download & verify exam centre!`
          : `Exam scheduled on ${exam_date}. Prepare admit card and required documents.`);

    db.prepare(
      `INSERT INTO notifications (job_id, message, exam_date, source, type)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      Number(job_id),
      finalMessage,
      exam_date || null,
      allowedSource,
      exam_date ? "exam_scheduled" : "info"
    );

    const jobs = getAllJobsWithNotifications();
    return NextResponse.json({ jobs }, { status: 201 });
  } catch (error) {
    console.error("Notification API error:", error);
    return NextResponse.json(
      { error: "Failed to process notification action" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isInteger(id)) {
      return NextResponse.json(
        { error: "Valid notification id is required" },
        { status: 400 }
      );
    }

    const { supabase, user } = await getSupabaseAuthContext();
    if (supabase) {
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      await supabase
        .from("notifications")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      const jobs = await getJobsForCurrentUser();
      return NextResponse.json({ jobs });
    }

    db.prepare(`DELETE FROM notifications WHERE id = ?`).run(id);
    const jobs = getAllJobsWithNotifications();
    return NextResponse.json({ jobs });
  } catch (error) {
    console.error("Failed to delete notification:", error);
    return NextResponse.json(
      { error: "Failed to delete notification" },
      { status: 500 }
    );
  }
}
