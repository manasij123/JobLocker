import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "joblocker.db");
const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export interface ExamBulletCategory {
  category: "for_exam" | "to_pass" | "after_exam";
  title: string;
  points: string[];
}

export interface JobNotification {
  id: number;
  job_id: number;
  message: string;
  exam_date: string | null;
  source: string;
  type: string;
  is_read: number;
  created_at: string;
}

export interface JobEntry {
  id: number;
  title: string;
  exam_category: string;
  pdf_filename: string | null;
  pdf_original_name: string | null;
  login_id: string;
  login_password: string;
  applied_date: string;
  website_url: string;
  pdf_summary_en: string;
  pdf_summary_bn: string;
  pdf_word_count: number;
  created_at: string;
  updated_at: string;
}

export interface JobWithNotifications extends JobEntry {
  notifications: JobNotification[];
  bullets_en: ExamBulletCategory[];
  bullets_bn: ExamBulletCategory[];
}

// Ensure directories exist
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function getDb(): Database.Database {
  const globalAny = globalThis as unknown as {
    __joblocker_db?: Database.Database;
  };

  if (!globalAny.__joblocker_db) {
    const db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");
    db.pragma("foreign_keys = ON");

    db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        exam_category TEXT DEFAULT 'OTHER_GOVT',
        pdf_filename TEXT,
        pdf_original_name TEXT,
        login_id TEXT DEFAULT '',
        login_password TEXT DEFAULT '',
        applied_date TEXT NOT NULL,
        website_url TEXT DEFAULT '',
        pdf_summary_en TEXT DEFAULT '[]',
        pdf_summary_bn TEXT DEFAULT '[]',
        pdf_word_count INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id INTEGER NOT NULL,
        message TEXT NOT NULL,
        exam_date TEXT,
        source TEXT DEFAULT 'manual',
        type TEXT DEFAULT 'info',
        is_read INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
      );
    `);

    // Safely migrate existing databases if columns were added after initial creation
    const cols = db.prepare(`PRAGMA table_info(jobs)`).all() as Array<{
      name: string;
    }>;
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has("exam_category")) {
      db.exec(
        `ALTER TABLE jobs ADD COLUMN exam_category TEXT DEFAULT 'OTHER_GOVT'`
      );
    }
    if (!colNames.has("pdf_summary_en")) {
      db.exec(`ALTER TABLE jobs ADD COLUMN pdf_summary_en TEXT DEFAULT '[]'`);
    }
    if (!colNames.has("pdf_summary_bn")) {
      db.exec(`ALTER TABLE jobs ADD COLUMN pdf_summary_bn TEXT DEFAULT '[]'`);
    }
    if (!colNames.has("pdf_word_count")) {
      db.exec(
        `ALTER TABLE jobs ADD COLUMN pdf_word_count INTEGER DEFAULT 0`
      );
    }

    globalAny.__joblocker_db = db;
  }

  return globalAny.__joblocker_db;
}

export const db = getDb();
export { UPLOADS_DIR };

function parseBulletsJson(raw: string | null | undefined): ExamBulletCategory[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getAllJobsWithNotifications(): JobWithNotifications[] {
  const jobs = db
    .prepare(`SELECT * FROM jobs ORDER BY applied_date DESC, id DESC`)
    .all() as JobEntry[];

  const notifications = db
    .prepare(
      `SELECT * FROM notifications ORDER BY CASE WHEN exam_date IS NOT NULL AND exam_date != '' THEN 0 ELSE 1 END, exam_date ASC, created_at DESC`
    )
    .all() as JobNotification[];

  const notifByJob = new Map<number, JobNotification[]>();
  for (const n of notifications) {
    const list = notifByJob.get(n.job_id) ?? [];
    list.push(n);
    notifByJob.set(n.job_id, list);
  }

  return jobs.map((job) => ({
    ...job,
    exam_category: job.exam_category || "OTHER_GOVT",
    notifications: notifByJob.get(job.id) ?? [],
    bullets_en: parseBulletsJson(job.pdf_summary_en),
    bullets_bn: parseBulletsJson(job.pdf_summary_bn),
  }));
}
