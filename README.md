# JOBLOCKER — Job Application & Exam Date Notifier

A personal web application for tracking job applications organized by date, storing official notification PDFs and optional portal credentials, and proactively notifying you about scheduled exam dates directly below each entry.

## Features

1. **Application Entry & PDF Upload**
   - Enter the **Job Title / Post Name**, **Application Date**, and upload the **Official Notification PDF**.
   - Optional fields for **Login ID / Registration Number**, **Password** (with show/hide & one-click copy), and **Recruitment Portal Website URL**.
2. **Organized by Date**
   - All saved job applications are automatically grouped and sorted by application date (newest first).
3. **Proactive AI & Website Exam Date Scanning**
   - **Automatic PDF Scanning**: Immediately extracts scheduled or tentative exam dates from the uploaded notification PDF (supports both built-in PDF text/date parsing and multimodal Gemini AI via optional `GEMINI_API_KEY` in `.env.local`).
   - **Recruitment Website Scanning**: Scans the provided official portal URL for published exam schedule notices.
4. **Dedicated Notification Section Below Every Entry**
   - Directly beneath each job card, a dedicated **Notification Section** displays the scheduled exam date, a live day countdown badge, the source (`AI PDF Analysis`, `PDF Auto-Scanner`, `Portal Website Scan`, or `Scheduled Alert`), and buttons to trigger an on-demand **AI / Web Scan** or set/update the exam date.

## Running Locally

```bash
npm run dev
```

Open http://localhost:3000 in your browser.
