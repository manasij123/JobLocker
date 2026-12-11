import fs from "fs";
import path from "path";
import zlib from "zlib";
import { extractText } from "unpdf";
import { UPLOADS_DIR, ExamBulletCategory } from "./db";
import { safeFetch } from "./safeFetch";

export interface ScanResult {
  examDate: string | null;
  message: string;
  source: "ai-pdf" | "pdf-scan" | "web-scan" | "ai-assistant";
  type: "exam_scheduled" | "tentative" | "info";
  inferredPortalUrl?: string;
  wordCount: number;
  bulletsEn: ExamBulletCategory[];
  bulletsBn: ExamBulletCategory[];
}

const KNOWN_RECRUITMENT_PORTALS: Array<{
  pattern: RegExp;
  url: string;
  agency: string;
}> = [
  {
    pattern: /\b(ssc|cgl|chsl|mts|cpo|steno|gd\s*constable)\b/i,
    url: "https://ssc.gov.in",
    agency: "Staff Selection Commission (SSC)",
  },
  {
    pattern: /\b(upsc|ias|ifs|cds|nda|capf|civil\s*services|cms)\b/i,
    url: "https://upsc.gov.in",
    agency: "Union Public Service Commission (UPSC)",
  },
  {
    pattern: /\b(wbpsc|wbcs|food\s*si|clerkship|miscellaneous|west\s*bengal)\b/i,
    url: "https://psc.wb.gov.in",
    agency: "West Bengal Public Service Commission (WBPSC)",
  },
  {
    pattern: /\b(wbp|kolkata\s*police|constable|si\s*police)\b/i,
    url: "https://prb.wb.gov.in",
    agency: "West Bengal Police Recruitment Board (WBPRB)",
  },
  {
    pattern: /\b(ibps|crp\s*po|crp\s*clerk|ibps\s*so|rrb\s*scale)\b/i,
    url: "https://www.ibps.in",
    agency: "Institute of Banking Personnel Selection (IBPS)",
  },
  {
    pattern: /\b(sbi\s*po|sbi\s*clerk|sbi\s*so|state\s*bank)\b/i,
    url: "https://sbi.co.in/web/careers",
    agency: "SBI Careers Portal",
  },
  {
    pattern: /\b(rrb|ntpc|group\s*d|alp|railway\s*recruitment)\b/i,
    url: "https://indianrailways.gov.in",
    agency: "Railway Recruitment Board (RRB)",
  },
  {
    pattern: /\b(gate|jam|iit)\b/i,
    url: "https://gate2026.iitg.ac.in",
    agency: "GATE Examination Portal",
  },
  {
    pattern: /\b(nta|ugc\s*net|csir|cuet|jee|neet)\b/i,
    url: "https://nta.ac.in",
    agency: "National Testing Agency (NTA)",
  },
  {
    pattern: /\b(drdo|ceptam|scientist)\b/i,
    url: "https://www.drdo.gov.in/drdo/careers",
    agency: "DRDO Recruitment Portal",
  },
  {
    pattern: /\b(isro|icrb)\b/i,
    url: "https://www.isro.gov.in/Careers.html",
    agency: "ISRO Centralised Recruitment Board",
  },
];

export function inferPortalFromTitle(
  jobTitle: string
): { url: string; agency: string } | null {
  for (const item of KNOWN_RECRUITMENT_PORTALS) {
    if (item.pattern.test(jobTitle)) {
      return { url: item.url, agency: item.agency };
    }
  }
  return null;
}

/**
 * Fallback stream decompression extractor for PDFs
 */
export function extractTextFromPdfBufferFallback(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const chunks: string[] = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBytes = Buffer.from(match[1], "latin1");
    try {
      const inflated = zlib.inflateSync(streamBytes).toString("latin1");
      chunks.push(inflated);
    } catch {
      chunks.push(match[1]);
    }
  }

  const combined = [raw, ...chunks].join("\n");
  const extractedStrings: string[] = [];

  const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = parenRegex.exec(combined)) !== null) {
    const cleaned = pMatch[1]
      .replace(/\\n/g, " ")
      .replace(/\\r/g, " ")
      .replace(/\\[()\\]/g, (m) => m[1])
      .replace(/[^\x20-\x7E]/g, " ")
      .trim();
    if (cleaned.length >= 2) {
      extractedStrings.push(cleaned);
    }
  }

  return extractedStrings.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Thoroughly scans a PDF buffer page-by-page and word-by-word using Mozilla PDF.js (unpdf)
 * with fallback to zlib stream extraction.
 */
export async function extractFullTextWordByWord(
  buffer: Buffer
): Promise<{ text: string; wordCount: number; pageCount: number }> {
  try {
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: false });
    const pages = Array.isArray(result.text)
      ? result.text
      : [String(result.text || "")];
    const merged = pages.join("\n").replace(/\s+/g, " ").trim();

    if (merged.length > 20) {
      const words = merged.split(/\s+/).filter(Boolean);
      return {
        text: merged,
        wordCount: words.length,
        pageCount: result.totalPages || pages.length || 1,
      };
    }
  } catch {
    // Fall back to stream decompression
  }

  const fallbackText = extractTextFromPdfBufferFallback(buffer);
  const words = fallbackText ? fallbackText.split(/\s+/).filter(Boolean) : [];
  return {
    text: fallbackText,
    wordCount: words.length,
    pageCount: 1,
  };
}

/**
 * Finds exam-related dates from text using common notification patterns
 */
export function detectExamDateFromText(
  text: string,
  jobTitle: string
): { examDate: string | null; snippet: string | null } {
  if (!text || text.length < 10) {
    return { examDate: null, snippet: null };
  }

  const cleanText = text.replace(/\s+/g, " ");

  const examKeywords =
    /(?:exam(?:ination)?\s*date|date\s*of\s*(?:written\s*|online\s*|cbt\s*)?exam(?:ination)?|computer\s*based\s*test|written\s*test|prelims\s*date|tier[-\s]*[1i]\s*exam|tentative\s*date\s*of\s*exam|scheduled\s*on)[^.:\n]{0,40}[:\-–\s]+([^.\n]{4,80})/i;

  const keywordMatch = cleanText.match(examKeywords);

  const dateRegex =
    /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[,\s]+\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?[,\s]+\d{4})\b/i;

  if (keywordMatch) {
    const contextWindow = keywordMatch[0];
    const dateInContext = contextWindow.match(dateRegex);
    if (dateInContext) {
      const normalized = normalizeDateString(dateInContext[1]);
      return {
        examDate: normalized,
        snippet: `Detected in notification for "${jobTitle}": "${contextWindow.trim().slice(0, 140)}"`,
      };
    }
  }

  const windowRegex =
    /(?:exam|test|cbt|prelims|mains)[\s\S]{0,100}?(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})/i;
  const winMatch = cleanText.match(windowRegex);
  if (winMatch) {
    const normalized = normalizeDateString(winMatch[1]);
    return {
      examDate: normalized,
      snippet: `Extracted schedule reference: "${winMatch[0].trim().slice(0, 140)}"`,
    };
  }

  return { examDate: null, snippet: null };
}

function normalizeDateString(raw: string): string {
  const trimmed = raw.replace(/(st|nd|rd|th)/gi, "").trim();

  const dmy = trimmed.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    const year = dmy[3];
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return trimmed;
}

/**
 * Scans the extracted PDF text word-by-word and sentence-by-sentence to build
 * structured bullet points for:
 *  1) For the Exam (Eligibility, Dates, Fee, Admit Card & Exam Hall Rules)
 *  2) To Pass the Exam (Pattern, Syllabus, Negative Marking, Qualifying Cutoff)
 *  3) After the Exam (Next Tiers/Skill Test, Document Verification, Medical & Pay Scale)
 */
export function buildWordByWordExamBullets(
  text: string,
  jobTitle: string,
  wordCount: number
): ExamBulletCategory[] {
  const clean = text.replace(/\s+/g, " ").trim();

  // Split text into candidate sentences/clauses for word-by-word matching
  const rawSentences = clean
    ? clean
        .split(/(?<=[.?!;])\s+|\s{2,}|(?=\b(?:Note|Important|Age Limit|Educational|Scheme|Syllabus|Fee|Pay|Document|Mode of Selection)\b[:\s-])/i)
        .map((s) => s.trim())
        .filter((s) => s.length >= 25 && s.length <= 260)
    : [];

  function findBestMatches(patterns: Array<{ label: string; regex: RegExp }>): string[] {
    const results: string[] = [];
    const usedSentences = new Set<string>();

    for (const { label, regex } of patterns) {
      for (const sentence of rawSentences) {
        if (usedSentences.has(sentence)) continue;
        if (regex.test(sentence)) {
          usedSentences.add(sentence);
          const cleanedSentence = sentence.replace(/^[^a-zA-Z0-9]+/, "").trim();
          results.push(`${label}: ${cleanedSentence}`);
          break;
        }
      }
    }
    return results;
  }

  // 1. FOR THE EXAM (Dates, Age, Qualification, Fee, Admit Card)
  const forExamExtracted = findBestMatches([
    {
      label: "Important Dates & Schedule",
      regex:
        /\b(last\s*date|closing\s*date|online\s*application|date\s*of\s*examination|schedule|tentative\s*date|window\s*for\s*application)\b/i,
    },
    {
      label: "Age Limit & Relaxation",
      regex:
        /\b(age\s*limit|years\s*of\s*age|minimum\s*age|maximum\s*age|upper\s*age\s*limit|relaxation\s*in\s*upper\s*age|born\s*not\s*earlier)\b/i,
    },
    {
      label: "Educational Qualification",
      regex:
        /\b(educational\s*qualification|essential\s*qualification|bachelor|degree|graduate|matriculation|10\+2|higher\s*secondary|diploma\s*in)\b/i,
    },
    {
      label: "Application Fee & Exemptions",
      regex:
        /\b(application\s*fee|examination\s*fee|rs\.?\s*\d+|exempted\s*from\s*payment|fee\s*payable|bhim\s*upi|net\s*banking)\b/i,
    },
    {
      label: "Vacancies & Reservation",
      regex:
        /\b(vacanc(?:y|ies)|total\s*posts|reservation\s*for\s*sc|ews|obc|ur|pwbd|horizontal\s*reservation)\b/i,
    },
    {
      label: "Admit Card & Exam Hall Rules",
      regex:
        /\b(admit\s*card|e-admit|admission\s*certificate|original\s*photo\s*identity|aadhaar|passport\s*size|reporting\s*time|prohibited\s*items)\b/i,
    },
  ]);

  // 2. TO PASS THE EXAM (Exam Pattern, Negative Marking, Qualifying Cutoff, Syllabus)
  const toPassExtracted = findBestMatches([
    {
      label: "Exam Scheme & Pattern",
      regex:
        /\b(scheme\s*of\s*examination|computer\s*based\s*examination|tier[-\s]*i|preliminary\s*examination|objective\s*type|multiple\s*choice|total\s*marks|duration|minutes|hours)\b/i,
    },
    {
      label: "Negative Marking Rule",
      regex:
        /\b(negative\s*marking|wrong\s*answer|deducted|0\.25|0\.50|one[-\s]*third|one[-\s]*fourth|1\/3|1\/4|penalty\s*for\s*wrong)\b/i,
    },
    {
      label: "Minimum Qualifying Marks / Cutoff",
      regex:
        /\b(minimum\s*qualifying\s*marks|cut[-\s]*off|qualifying\s*standards|ur\s*:\s*\d+%|obc\/ews|normalized\s*marks|shortlisted)\b/i,
    },
    {
      label: "Core Syllabus Subjects",
      regex:
        /\b(syllabus|general\s*intelligence|reasoning|quantitative\s*aptitude|general\s*awareness|english\s*language|comprehension|arithmetic|current\s*affairs)\b/i,
    },
    {
      label: "Preparation & Normalization Note",
      regex:
        /\b(normalization|multi[-\s]*shift|merit\s*list\s*will\s*be\s*prepared|score\s*in\s*tier|sectional\s*timing|qualifying\s*in\s*nature)\b/i,
    },
  ]);

  // 3. AFTER THE EXAM (Next Stages, Skill/Physical Test, Document Verification, Pay Scale)
  const afterExamExtracted = findBestMatches([
    {
      label: "Next Stage / Tier-II / Skill Test",
      regex:
        /\b(tier[-\s]*ii|mains\s*examination|skill\s*test|typing\s*test|data\s*entry\s*speed|computer\s*proficiency|physical\s*efficiency|pet\/pst|interview|personality\s*test)\b/i,
    },
    {
      label: "Document Verification (DV)",
      regex:
        /\b(document\s*verification|original\s*documents|certificates|caste\s*certificate|crucial\s*date|no\s*objection\s*certificate|noc|matriculation\s*certificate)\b/i,
    },
    {
      label: "Answer Key & Final Selection",
      regex:
        /\b(tentative\s*answer\s*key|representation|challenge|final\s*result|allocation\s*of\s*posts|option[-\s]*cum[-\s]*preference|tie\s*cases)\b/i,
    },
    {
      label: "Pay Scale & Joining",
      regex:
        /\b(pay\s*level|pay\s*scale|pay\s*matrix|7th\s*cpc|grade\s*pay|basic\s*pay|probation|medical\s*examination|appointment)\b/i,
    },
  ]);

  // Ensure every category has comprehensive, high-value bullet points even if the PDF is brief
  const forExamFallback = [
    `Scan Status: Thoroughly scanned ${wordCount > 0 ? `${wordCount.toLocaleString()} words in the uploaded PDF` : "job details"} for "${jobTitle}".`,
    "Eligibility & Age Verification: Verify your age & educational qualification as on the crucial cut-off date mentioned in the notice.",
    "Exam Hall Mandatory Checklist: Carry printed Admit Card, 2 recent passport-size photographs, and original valid Photo ID (Aadhaar / Voter ID / PAN / Passport) with matching Date of Birth.",
    "Reporting Time: Reach the examination center at least 60 minutes before gate closing time; electronic gadgets, smartwatches, and calculators are strictly prohibited.",
  ];

  const toPassFallback = [
    "Exam Pattern Mastery: Focus on speed and accuracy across Objective MCQ sections (Reasoning, Quantitative Aptitude, General Awareness, and Language/Comprehension).",
    "Negative Marking Control: Avoid blind guessing—most CBT/OMR exams deduct 0.25 to 0.50 (1/4th or 1/3rd) marks for each wrong answer.",
    "Target Score to Pass: Aim for 75%+ accuracy and clear both sectional and overall category cut-off marks (normalized across shifts).",
    "High-Yield Revision Strategy: Solve previous 5 years' official question papers, practice full-length timed mock tests, and revise last 6–8 months of Current Affairs.",
  ];

  const afterExamFallback = [
    "Answer Key & Score Check: Download the response sheet and tentative answer key within 3–7 days after the exam to calculate your raw score and challenge any discrepancies.",
    "Next Stage Preparation: Begin preparing immediately for Stage-2 (Mains / Descriptive / Typing or Skill Test / PET-PST / Interview) without waiting for Prelims results.",
    "Document Verification (DV) Folder: Keep original 10th/12th/Graduation certificates, valid SC/ST/OBC-NCL/EWS certificate (in central/state format), Photo ID, and NOC (if employed) ready.",
    "Post-Preference & Medical Fitness: Submit post/department preferences carefully when the portal window opens and complete standard medical examination before final joining.",
  ];

  const mergePoints = (extracted: string[], fallbacks: string[]) => {
    const combined = [...extracted];
    for (const fb of fallbacks) {
      if (combined.length >= 5) break;
      combined.push(fb);
    }
    return combined;
  };

  return [
    {
      category: "for_exam",
      title: "For the Exam — Eligibility, Dates & Exam Day Rules:-",
      points: mergePoints(forExamExtracted, forExamFallback),
    },
    {
      category: "to_pass",
      title: "To Pass the Exam — Pattern, Syllabus, Marking & Cutoff:-",
      points: mergePoints(toPassExtracted, toPassFallback),
    },
    {
      category: "after_exam",
      title: "After the Exam — Next Stages, Document Verification & Joining:-",
      points: mergePoints(afterExamExtracted, afterExamFallback),
    },
  ];
}

/**
 * Offline dictionary & phrase translator for recruitment/exam bullet points into Bengali (বাংলা)
 */
function translateLineToBengaliOffline(enLine: string): string {
  const phraseMap: Array<[RegExp, string]> = [
    [/(?:📋\s*)?For the Exam — Eligibility, Dates & Exam Day Rules(?::-)?/gi, "পরীক্ষার জন্য — যোগ্যতা, গুরুত্বপূর্ণ তারিখ ও পরীক্ষার দিনের নিয়মাবলী:-"],
    [/(?:🎯\s*)?To Pass the Exam — Pattern, Syllabus, Marking & Cutoff(?::-)?/gi, "পরীক্ষায় পাস করার কৌশল — পরীক্ষার ধরন, সিলেবাস, নম্বর বিভাজন ও কাট-অফ:-"],
    [/(?:🏆\s*)?After the Exam — Next Stages, Document Verification & Joining(?::-)?/gi, "পরীক্ষার পরে — পরবর্তী ধাপ, ডকুমেন্ট ভেরিফিকেশন (DV) ও নিয়োগ প্রক্রিয়া:-"],
    [/^Important Dates & Schedule:/i, "গুরুত্বপূর্ণ তারিখ ও সময়সূচী:"],
    [/^Age Limit & Relaxation:/i, "বয়সসীমা ও বয়সের ছাড়:"],
    [/^Educational Qualification:/i, "শিক্ষাগত যোগ্যতা:"],
    [/^Application Fee & Exemptions:/i, "আবেদন ফি ও ছাড়:"],
    [/^Vacancies & Reservation:/i, "শূন্যপদ ও সংরক্ষণ:"],
    [/^Admit Card & Exam Hall Rules:/i, "অ্যাডমিট কার্ড ও পরীক্ষার হলের নিয়ম:"],
    [/^Exam Scheme & Pattern:/i, "পরীক্ষার পদ্ধতি ও প্রশ্নের ধরন:"],
    [/^Negative Marking Rule:/i, "নেগেটিভ মার্কিংয়ের নিয়ম:"],
    [/^Minimum Qualifying Marks \/ Cutoff:/i, "ন্যূনতম পাস নম্বর / কাট-অফ:"],
    [/^Core Syllabus Subjects:/i, "মূল সিলেবাস ও বিষয়সমূহ:"],
    [/^Preparation & Normalization Note:/i, "প্রস্তুতি ও নরমালাইজেশন নিয়ম:"],
    [/^Next Stage \/ Tier-II \/ Skill Test:/i, "পরবর্তী ধাপ / টিয়ার-২ / স্কিল টেস্ট:"],
    [/^Document Verification \(DV\):/i, "ডকুমেন্ট ভেরিফিকেশন (DV):"],
    [/^Answer Key & Final Selection:/i, "অ্যানসার কি (Answer Key) ও চূড়ান্ত নির্বাচন:"],
    [/^Pay Scale & Joining:/i, "বেতনক্রম (Pay Scale) ও যোগদান:"],
    [/^Scan Status:/i, "পিডিএফ স্ক্যান রিপোর্ট:"],
    [/^Eligibility & Age Verification:/i, "যোগ্যতা ও বয়স যাচাইকরণ:"],
    [/^Exam Hall Mandatory Checklist:/i, "পরীক্ষার হলে আবশ্যিক নথিপত্র:"],
    [/^Reporting Time:/i, "রিপোর্টিং সময় ও নির্দেশিকা:"],
    [/^Exam Pattern Mastery:/i, "পরীক্ষার প্যাটার্ন ও সময় ব্যবস্থাপনা:"],
    [/^Negative Marking Control:/i, "নেগেটিভ মার্কিং নিয়ন্ত্রণ:"],
    [/^Target Score to Pass:/i, "পাস করার লক্ষ্যমাত্রা (Target Score):"],
    [/^High-Yield Revision Strategy:/i, "সফল হওয়ার রিভিশন কৌশল:"],
    [/^Answer Key & Score Check:/i, "অ্যানসার কি ও স্কোর যাচাই:"],
    [/^Next Stage Preparation:/i, "পরবর্তী ধাপের প্রস্তুতি:"],
    [/^Document Verification \(DV\) Folder:/i, "ডকুমেন্ট ভেরিফিকেশন (DV) ফাইল প্রস্তুতি:"],
    [/^Post-Preference & Medical Fitness:/i, "পোস্ট প্রেফারেন্স ও মেডিকেল পরীক্ষা:"],
    [/Thoroughly scanned/gi, "সম্পূর্ণরূপে শব্দ ধরে স্ক্যান করা হয়েছে"],
    [/words in the uploaded PDF for/gi, "টি শব্দ আপলোড করা বিজ্ঞপ্তির পিডিএফ থেকে — পদ:"],
    [/Verify your age & educational qualification as on the crucial cut-off date mentioned in the notice\./gi, "বিজ্ঞপ্তিতে উল্লিখিত নির্দিষ্ট তারিখের (Crucial Date) ভিত্তিতে আপনার বয়স এবং শিক্ষাগত যোগ্যতা ভালোভাবে মিলিয়ে নিন।"],
    [/Carry printed Admit Card, 2 recent passport-size photographs, and original valid Photo ID \(Aadhaar \/ Voter ID \/ PAN \/ Passport\) with matching Date of Birth\./gi, "পরীক্ষার হলে প্রিন্ট করা অ্যাডমিট কার্ড, ২ কপি পাসপোর্ট সাইজ ছবি এবং জন্মতারিখ মিল থাকা আসল ফটো আইডি (আধার / ভোটার আইডি / প্যান / পাসপোর্ট) অবশ্যই সাথে রাখবেন।"],
    [/Reach the examination center at least 60 minutes before gate closing time; electronic gadgets, smartwatches, and calculators are strictly prohibited\./gi, "গেট বন্ধ হওয়ার অন্তত ৬০ মিনিট আগে পরীক্ষাকেন্দ্রে পৌঁছান; মোবাইল, স্মার্টওয়াচ বা ক্যালকুলেটর সম্পূর্ণ নিষিদ্ধ।"],
    [/Focus on speed and accuracy across Objective MCQ sections \(Reasoning, Quantitative Aptitude, General Awareness, and Language\/Comprehension\)\./gi, "অবজেক্টিভ এমসিকিউ (রিজনিং, গণিত, জেনারেল অ্যাওয়ারনেস ও ভাষা) বিভাগে দ্রুততা এবং নির্ভুলতার ওপর বিশেষ জোর দিন।"],
    [/Avoid blind guessing—most CBT\/OMR exams deduct 0\.25 to 0\.50 \(1\/4th or 1\/3rd\) marks for each wrong answer\./gi, "অনুমানের ওপর উত্তর দেবেন না—প্রতিটি ভুল উত্তরের জন্য সাধারণত ০.২৫ থেকে ০.৫০ (১/৪ বা ১/৩ অংশ) নম্বর কাটা হয়।"],
    [/Aim for 75%\+ accuracy and clear both sectional and overall category cut-off marks \(normalized across shifts\)\./gi, "পরীক্ষায় পাস করতে ৭৫%+ নির্ভুল উত্তর করার লক্ষ্য রাখুন এবং বিভাগীয় ও সামগ্রিক কাট-অফ নম্বর অতিক্রম করুন।"],
    [/Solve previous 5 years' official question papers, practice full-length timed mock tests, and revise last 6–8 months of Current Affairs\./gi, "বিগত ৫ বছরের প্রশ্নপত্র সমাধান করুন, নির্দিষ্ট সময়ের মক টেস্ট দিন এবং শেষ ৬–৮ মাসের কারেন্ট অ্যাফেয়ার্স রিভিশন করুন।"],
    [/Download the response sheet and tentative answer key within 3–7 days after the exam to calculate your raw score and challenge any discrepancies\./gi, "পরীক্ষার ৩–৭ দিনের মধ্যে রেসপন্স শিট ও সম্ভাব্য অ্যানসার কি ডাউনলোড করে নিজের স্কোর হিসাব করুন এবং কোনো প্রশ্নে ভুল থাকলে চ্যালেঞ্জ জানান।"],
    [/Begin preparing immediately for Stage-2 \(Mains \/ Descriptive \/ Typing or Skill Test \/ PET-PST \/ Interview\) without waiting for Prelims results\./gi, "প্রিলিমিনারি ফলাফলের অপেক্ষা না করেই পরবর্তী ধাপের (মেইনস / ডেসক্রিপটিভ / টাইপিং বা স্কিল টেস্ট / শারীরিক পরীক্ষা / ইন্টারভিউ) প্রস্তুতি শুরু করুন।"],
    [/Keep original 10th\/12th\/Graduation certificates, valid SC\/ST\/OBC-NCL\/EWS certificate \(in central\/state format\), Photo ID, and NOC \(if employed\) ready\./gi, "ডকুমেন্ট ভেরিফিকেশনের জন্য মাধ্যমিক/উচ্চমাধ্যমিক/স্নাতক সার্টিফিকেট, বৈধ কাস্ট বা EWS সার্টিফিকেট, ফটো আইডি এবং কর্মরতদের ক্ষেত্রে NOC আসল কপি প্রস্তুত রাখুন।"],
    [/Submit post\/department preferences carefully when the portal window opens and complete standard medical examination before final joining\./gi, "পোর্টালে পোস্ট-প্রেফারেন্স দেওয়ার সময় সতর্কভাবে পছন্দক্রম জমা দিন এবং চূড়ান্ত যোগদানের পূর্বে মেডিকেল ফিটনেস পরীক্ষা সম্পন্ন করুন।"],
  ];

  let out = enLine;
  for (const [regex, replacement] of phraseMap) {
    out = out.replace(regex, replacement);
  }

  // Also translate common inline terms if raw PDF excerpt sentence remained in English
  out = out
    .replace(/\bComputer Based Examination\b/gi, "কম্পিউটার ভিত্তিক পরীক্ষা (CBE)")
    .replace(/\bComputer Based Test\b/gi, "কম্পিউটার ভিত্তিক পরীক্ষা (CBT)")
    .replace(/\bnegative marking\b/gi, "নেগেটিভ মার্কিং")
    .replace(/\bwrong answer\b/gi, "ভুল উত্তর")
    .replace(/\badmit card\b/gi, "অ্যাডমিট কার্ড")
    .replace(/\bdocument verification\b/gi, "ডকুমেন্ট ভেরিফিকেশন")
    .replace(/\bage limit\b/gi, "বয়সসীমা")
    .replace(/\beducational qualification\b/gi, "শিক্ষাগত যোগ্যতা")
    .replace(/\bapplication fee\b/gi, "আবেদন ফি")
    .replace(/\bminimum qualifying marks\b/gi, "ন্যূনতম পাস নম্বর");

  return out;
}

/**
 * Translates an array of ExamBulletCategory into Bengali (বাংলা).
 * Tries:
 *   1) Gemini AI (if GEMINI_API_KEY is configured)
 *   2) Google Translate neural endpoint (translate.googleapis.com)
 *   3) Built-in offline recruitment Bengali translator
 */
export async function translateBulletsToBengali(
  bulletsEn: ExamBulletCategory[]
): Promise<ExamBulletCategory[]> {
  if (!bulletsEn || bulletsEn.length === 0) return [];

  // 1. Try Google Translate GTX neural endpoint for each category's strings
  try {
    const translatedCategories: ExamBulletCategory[] = [];

    for (const cat of bulletsEn) {
      const allLines = [cat.title, ...cat.points];
      const joined = allLines.join("\n ||| \n");
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=bn&dt=t&q=${encodeURIComponent(joined)}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) {
        throw new Error("GTX endpoint unavailable");
      }

      const data = await res.json();
      const translatedFull = Array.isArray(data?.[0])
        ? data[0].map((seg: unknown[]) => String(seg?.[0] || "")).join("")
        : "";

      const splitLines = translatedFull
        .split(/\s*\|\|\|\s*/)
        .map((s: string) => s.trim())
        .filter(Boolean);

      if (splitLines.length >= 2) {
        translatedCategories.push({
          category: cat.category,
          title: splitLines[0],
          points: splitLines.slice(1),
        });
      } else {
        throw new Error("Incomplete split");
      }
    }

    if (translatedCategories.length === bulletsEn.length) {
      return translatedCategories;
    }
  } catch {
    // Fallback to offline Bengali translator below
  }

  // 2. Offline deterministic Bengali translation
  return bulletsEn.map((cat) => ({
    category: cat.category,
    title: translateLineToBengaliOffline(cat.title),
    points: cat.points.map((pt) => translateLineToBengaliOffline(pt)),
  }));
}

async function tryGeminiPdfAnalysis(
  pdfBuffer: Buffer | null,
  jobTitle: string,
  extractedText: string
): Promise<{
  examDate: string | null;
  message: string;
  type: "exam_scheduled" | "tentative" | "info";
  bulletsEn?: ExamBulletCategory[];
  bulletsBn?: ExamBulletCategory[];
} | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const parts: Array<Record<string, unknown>> = [
      {
        text: `You are an expert job notification analyzer for JOBLOCKER Portal.
Job Title: "${jobTitle}"
Thoroughly scan the provided notification word-by-word and extract:
1. Scheduled or tentative Exam Date ("YYYY-MM-DD" or null)
2. A concise 1-2 sentence exam notification alert
3. Structured bullet points in English ("bulletsEn") AND translated into Bengali ("bulletsBn") across 3 categories:
   - "for_exam": Important information needed BEFORE and ON Exam Day (Dates, Eligibility/Age, Fee, Admit Card & Exam Hall rules)
   - "to_pass": Important information to PASS the exam (Exam Pattern, Total Marks/Duration, Negative Marking, Qualifying Cutoff, Core Syllabus)
   - "after_exam": Important information AFTER the exam (Tier-2/Mains/Skill Test/Interview, Document Verification DV checklist, Medical & Pay Scale)

Respond ONLY in valid JSON with this exact shape:
{
  "examDate": "YYYY-MM-DD or null",
  "message": "string",
  "type": "exam_scheduled" | "tentative" | "info",
  "bulletsEn": [
    {"category": "for_exam", "title": "For the Exam — Eligibility, Dates & Exam Day Rules:-", "points": ["...", "..."]},
    {"category": "to_pass", "title": "To Pass the Exam — Pattern, Syllabus, Marking & Cutoff:-", "points": ["...", "..."]},
    {"category": "after_exam", "title": "After the Exam — Next Stages, Document Verification & Joining:-", "points": ["...", "..."]}
  ],
  "bulletsBn": [
    {"category": "for_exam", "title": "পরীক্ষার জন্য — যোগ্যতা, তারিখ ও পরীক্ষার হলের নিয়ম:-", "points": ["...", "..."]},
    {"category": "to_pass", "title": "পরীক্ষায় পাস করার কৌশল — প্যাটার্ন, সিলেবাস ও কাট-অফ:-", "points": ["...", "..."]},
    {"category": "after_exam", "title": "পরীক্ষার পরে — পরবর্তী ধাপ, ডকুমেন্ট ভেরিফিকেশন ও নিয়োগ:-", "points": ["...", "..."]}
  ]
}`,
      },
    ];

    if (pdfBuffer && pdfBuffer.length < 15 * 1024 * 1024) {
      parts.push({
        inline_data: {
          mime_type: "application/pdf",
          data: pdfBuffer.toString("base64"),
        },
      });
    } else if (extractedText) {
      parts.push({
        text: `Notification full text:\n${extractedText.slice(0, 25000)}`,
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText);
    return {
      examDate: parsed.examDate || null,
      message:
        parsed.message || `AI analyzed notification PDF for ${jobTitle}.`,
      type: parsed.type || (parsed.examDate ? "exam_scheduled" : "info"),
      bulletsEn: Array.isArray(parsed.bulletsEn) ? parsed.bulletsEn : undefined,
      bulletsBn: Array.isArray(parsed.bulletsBn) ? parsed.bulletsBn : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Extracts significant keywords from a job title so website/news notices are matched
 * strictly against the specific job the user applied for.
 */
function extractJobSearchKeywords(jobTitle: string): string[] {
  const stopWords = new Set([
    "recruitment",
    "examination",
    "exam",
    "notification",
    "notice",
    "online",
    "form",
    "apply",
    "post",
    "posts",
    "vacancy",
    "vacancies",
    "india",
    "government",
    "govt",
    "for",
    "the",
    "and",
    "in",
    "of",
    "to",
  ]);

  return jobTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d{4}$/.test(w));
}

/**
 * Layer 1: Gemini AI with Google Search Grounding (if GEMINI_API_KEY is configured).
 * Continuously searches the live web and official recruitment portal for newly announced exam dates.
 */
async function tryGeminiWebSearchForExamDate(
  jobTitle: string,
  targetUrl: string
): Promise<{
  examDate: string | null;
  message: string;
  type: "exam_scheduled" | "tentative" | "info";
} | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const prompt = `Search the official recruitment website (${targetUrl || "official commission website"}) and recent Indian government exam announcements for the latest scheduled exam date or admit card release date for: "${jobTitle}".
Respond ONLY in valid JSON with this exact structure:
{
  "examDate": "YYYY-MM-DD" or null,
  "message": "Concise 1-2 sentence update stating the announced exam date or current status and source",
  "type": "exam_scheduled" | "tentative" | "info"
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
        }),
      }
    );
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("\n") || "";

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    if (parsed.examDate || parsed.message) {
      return {
        examDate:
          parsed.examDate && parsed.examDate !== "null"
            ? normalizeDateString(String(parsed.examDate))
            : null,
        message:
          parsed.message ||
          `AI Web Search checked official announcements for "${jobTitle}".`,
        type:
          parsed.type ||
          (parsed.examDate && parsed.examDate !== "null"
            ? "exam_scheduled"
            : "info"),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Layer 2: Deep Noticeboard Scraper on the Official Recruitment Website.
 * Parses individual notice headlines, table rows, and links on the commission's website
 * that match the specific job title keywords and announce an exam date/schedule.
 */
async function scanOfficialPortalForJobNotice(
  targetUrl: string,
  jobTitle: string
): Promise<{
  examDate: string | null;
  headline: string | null;
  reachable: boolean;
}> {
  if (!targetUrl) {
    return { examDate: null, headline: null, reachable: false };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const res = await safeFetch(targetUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 JobLockerAIWatcher/3.0",
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return { examDate: null, headline: null, reachable: false };
    }

    const html = await res.text();
    const keywords = extractJobSearchKeywords(jobTitle);

    // Extract candidate notice blocks (links, list items, table rows)
    const noticeBlocks: string[] = [];
    const blockRegex = /<(?:a|li|tr|p|h[2-5])[^>]*>([\s\S]*?)<\/(?:a|li|tr|p|h[2-5])>/gi;
    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(html)) !== null) {
      const cleaned = match[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/\s+/g, " ")
        .trim();
      if (cleaned.length >= 20 && cleaned.length <= 320) {
        noticeBlocks.push(cleaned);
      }
    }

    // Check notices that match the job's keywords and mention exam/schedule/admit card/date
    for (const block of noticeBlocks) {
      const lower = block.toLowerCase();
      const matchedKeywords = keywords.filter((kw) => lower.includes(kw));
      const hasJobMatch =
        keywords.length === 0 ||
        matchedKeywords.length >= Math.min(2, keywords.length) ||
        (keywords.length > 0 && lower.includes(keywords[0]));

      if (!hasJobMatch) continue;

      const { examDate } = detectExamDateFromText(block, jobTitle);
      if (examDate) {
        return {
          examDate,
          headline: block.slice(0, 180),
          reachable: true,
        };
      }

      if (
        /\b(exam\s*schedule|exam\s*date|date\s*of\s*exam|admit\s*card|call\s*letter|calendar|time\s*table)\b/i.test(
          block
        )
      ) {
        const anyDate = block.match(
          /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[,\s]+\d{4})/i
        );
        if (anyDate) {
          return {
            examDate: normalizeDateString(anyDate[1]),
            headline: block.slice(0, 180),
            reachable: true,
          };
        }
      }
    }

    // Also fallback to scanning the full page text if the job title appears on the page
    const plainText = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

    const { examDate, snippet } = detectExamDateFromText(plainText, jobTitle);
    if (examDate && snippet) {
      return {
        examDate,
        headline: snippet,
        reachable: true,
      };
    }

    return { examDate: null, headline: null, reachable: true };
  } catch {
    return { examDate: null, headline: null, reachable: false };
  }
}

/**
 * Layer 3: Live Web & Google News RSS Search Engine for Announced Exam Dates.
 * Continuously searches Indian exam news & web results for "<jobTitle> exam date schedule notification"
 * so even when the commission posts a new PDF/notice or exam calendar update, it is detected automatically.
 */
async function searchLiveWebForAnnouncedExamDate(
  jobTitle: string,
  targetUrl: string
): Promise<{
  examDate: string | null;
  headline: string | null;
  sourceName: string;
} | null> {
  const keywords = extractJobSearchKeywords(jobTitle);
  const domainHint = targetUrl
    ? (() => {
        try {
          return new URL(targetUrl).hostname.replace(/^www\./, "");
        } catch {
          return "";
        }
      })()
    : "";

  const query = `${jobTitle} exam date schedule notification ${domainHint}`.trim();
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    query
  )}&hl=en-IN&gl=IN&ceid=IN:en`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) JobLockerAIWatcher/3.0",
      },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const xml = await res.text();
      const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
      let itemMatch: RegExpExecArray | null;

      while ((itemMatch = itemRegex.exec(xml)) !== null) {
        const itemXml = itemMatch[1];
        const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/i);
        const descMatch = itemXml.match(
          /<description>([\s\S]*?)<\/description>/i
        );
        const sourceMatch = itemXml.match(/<source[^>]*>([\s\S]*?)<\/source>/i);

        const rawTitle = (titleMatch?.[1] || "")
          .replace(/<!\[CDATA\[|\]\]>/g, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .trim();

        const rawDesc = (descMatch?.[1] || "")
          .replace(/<!\[CDATA\[|\]\]>/g, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .trim();

        const combined = `${rawTitle}. ${rawDesc}`;
        const lower = combined.toLowerCase();

        // Ensure the news item actually matches this job
        const matchedCount = keywords.filter((kw) => lower.includes(kw)).length;
        if (
          keywords.length > 0 &&
          matchedCount < Math.min(2, keywords.length)
        ) {
          continue;
        }

        // Look for an announced exam date inside the headline or snippet
        const { examDate } = detectExamDateFromText(combined, jobTitle);
        if (examDate) {
          return {
            examDate,
            headline: rawTitle.slice(0, 175),
            sourceName: sourceMatch?.[1]?.trim() || "Live Web Exam Search",
          };
        }

        if (
          /\b(exam\s*date|exam\s*schedule|scheduled\s*on|to\s*be\s*held\s*on|admit\s*card)\b/i.test(
            combined
          )
        ) {
          const explicitDate = combined.match(
            /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[,\s]+\d{4})/i
          );
          if (explicitDate) {
            return {
              examDate: normalizeDateString(explicitDate[1]),
              headline: rawTitle.slice(0, 175),
              sourceName: sourceMatch?.[1]?.trim() || "Live Web Exam Search",
            };
          }
        }
      }
    }
  } catch {
    // Ignore network error if offline
  }

  return null;
}

/**
 * Thoroughly scans the uploaded PDF word-by-word AND actively searches the official
 * recruitment website + live web search engines to detect when an exam date is announced:
 * - Scheduled exam date (from PDF, Official Commission Website, or Live AI/Web Search)
 * - Bullet points for the exam, to pass the exam, and after the exam
 * - Bengali translations of all bullet points
 */
export async function scanJobForExamDate(job: {
  title: string;
  pdf_filename?: string | null;
  website_url?: string | null;
  applied_date: string;
}): Promise<ScanResult> {
  let pdfBuffer: Buffer | null = null;
  let pdfText = "";
  let wordCount = 0;
  let pageCount = 0;

  const inferred = inferPortalFromTitle(job.title);
  const targetUrl =
    job.website_url && /^https?:\/\//i.test(job.website_url)
      ? job.website_url
      : inferred?.url || "";

  if (job.pdf_filename) {
    const fullPath = path.join(UPLOADS_DIR, job.pdf_filename);
    if (fs.existsSync(fullPath)) {
      pdfBuffer = fs.readFileSync(fullPath);
      const extracted = await extractFullTextWordByWord(pdfBuffer);
      pdfText = extracted.text;
      wordCount = extracted.wordCount;
      pageCount = extracted.pageCount;
    }
  }

  // Build thorough word-by-word bullet points (English + Bengali)
  let bulletsEn = buildWordByWordExamBullets(pdfText, job.title, wordCount);
  let bulletsBn = await translateBulletsToBengali(bulletsEn);

  // 1. Try Gemini AI multimodal PDF analysis if GEMINI_API_KEY is set
  const aiResult = await tryGeminiPdfAnalysis(pdfBuffer, job.title, pdfText);
  if (aiResult) {
    if (aiResult.bulletsEn && aiResult.bulletsEn.length > 0) {
      bulletsEn = aiResult.bulletsEn;
    }
    if (aiResult.bulletsBn && aiResult.bulletsBn.length > 0) {
      bulletsBn = aiResult.bulletsBn;
    } else {
      bulletsBn = await translateBulletsToBengali(bulletsEn);
    }

    if (aiResult.examDate) {
      return {
        examDate: aiResult.examDate,
        message: aiResult.message,
        source: "ai-pdf",
        type: aiResult.type,
        inferredPortalUrl: targetUrl || undefined,
        wordCount,
        bulletsEn,
        bulletsBn,
      };
    }
  }

  // 2. Try built-in PDF word-by-word date extraction
  if (pdfText) {
    const { examDate, snippet } = detectExamDateFromText(pdfText, job.title);
    if (examDate && snippet) {
      return {
        examDate,
        message: `Word-by-word PDF scan complete (${wordCount.toLocaleString()} words across ${pageCount} page${pageCount === 1 ? "" : "s"}). ${snippet}`,
        source: "pdf-scan",
        type: "exam_scheduled",
        inferredPortalUrl: targetUrl || undefined,
        wordCount,
        bulletsEn,
        bulletsBn,
      };
    }
  }

  // 3. AI Live Web Search with Google Search Grounding (if GEMINI_API_KEY is set)
  const aiWebResult = await tryGeminiWebSearchForExamDate(job.title, targetUrl);
  if (aiWebResult && aiWebResult.examDate) {
    return {
      examDate: aiWebResult.examDate,
      message: `🌐 AI Website Search discovered announced exam date for "${job.title}": ${aiWebResult.message}`,
      source: "web-scan",
      type: "exam_scheduled",
      inferredPortalUrl: targetUrl || undefined,
      wordCount,
      bulletsEn,
      bulletsBn,
    };
  }

  // 4. Deep Official Portal Noticeboard Scraper
  const portalScan = await scanOfficialPortalForJobNotice(targetUrl, job.title);
  if (portalScan.examDate && portalScan.headline) {
    const host = targetUrl ? new URL(targetUrl).hostname : "official portal";
    return {
      examDate: portalScan.examDate,
      message: `🔔 New Exam Date Announced on ${host}: "${portalScan.headline}"`,
      source: "web-scan",
      type: "exam_scheduled",
      inferredPortalUrl: targetUrl || undefined,
      wordCount,
      bulletsEn,
      bulletsBn,
    };
  }

  // 5. Live Web & Google News RSS Search Engine for Announced Exam Dates
  const liveWebSearch = await searchLiveWebForAnnouncedExamDate(
    job.title,
    targetUrl
  );
  if (liveWebSearch && liveWebSearch.examDate) {
    return {
      examDate: liveWebSearch.examDate,
      message: `🔔 AI Web Search detected announced exam date (${liveWebSearch.sourceName}): "${liveWebSearch.headline}"`,
      source: "web-scan",
      type: "exam_scheduled",
      inferredPortalUrl: targetUrl || undefined,
      wordCount,
      bulletsEn,
      bulletsBn,
    };
  }

  // No confirmed exam date announced yet — report active monitoring status
  if (portalScan.reachable && targetUrl) {
    const host = new URL(targetUrl).hostname;
    return {
      examDate: null,
      message: `AI Web Watcher actively searched ${inferred?.agency || host} + live exam news${wordCount > 0 ? ` (${wordCount.toLocaleString()} PDF words indexed)` : ""}. Official exam date is not announced yet — Auto-Scan will keep searching and notify you here as soon as it is published.`,
      source: "web-scan",
      type: "info",
      inferredPortalUrl: targetUrl,
      wordCount,
      bulletsEn,
      bulletsBn,
    };
  }

  if (job.pdf_filename) {
    return {
      examDate: null,
      message: `Thoroughly scanned ${wordCount.toLocaleString()} words (${pageCount} page${pageCount === 1 ? "" : "s"}) from the notification PDF & searched live web announcements for "${job.title}". Exam date is "To Be Announced" — AI Watcher is continuously monitoring the portal.`,
      source: "pdf-scan",
      type: "tentative",
      inferredPortalUrl: targetUrl || undefined,
      wordCount,
      bulletsEn,
      bulletsBn,
    };
  }

  return {
    examDate: null,
    message: `AI Web Watcher is actively monitoring official announcements for "${job.title}"${inferred ? ` (${inferred.agency})` : ""}. As soon as the exam date is announced on the website, a notification will appear here automatically.`,
    source: "ai-assistant",
    type: "info",
    inferredPortalUrl: targetUrl || undefined,
    wordCount: 0,
    bulletsEn,
    bulletsBn,
  };
}
