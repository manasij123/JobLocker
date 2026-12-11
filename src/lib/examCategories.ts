export interface IndianGovExamCategory {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  badgeClass: string;
  defaultPortalUrl: string;
  agencyName: string;
  keywords: RegExp;
}

export const INDIAN_GOV_EXAM_CATEGORIES: IndianGovExamCategory[] = [
  {
    id: "SSC",
    label: "SSC — Staff Selection Commission (CGL, CHSL, MTS, CPO, GD, JE, Steno)",
    shortLabel: "SSC",
    icon: "[SSC]",
    badgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    defaultPortalUrl: "https://ssc.gov.in",
    agencyName: "Staff Selection Commission (SSC)",
    keywords:
      /\b(ssc|cgl|chsl|mts|cpo|steno|stenographer|gd\s*constable|selection\s*post|ssc\s*je|jht)\b/i,
  },
  {
    id: "BANKING",
    label:
      "Banking & Insurance — IBPS (PO, Clerk, SO, RRB), SBI, RBI, NABARD, LIC, NIACL",
    shortLabel: "Banking & Insurance",
    icon: "[BANK]",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    defaultPortalUrl: "https://www.ibps.in",
    agencyName: "Banking & Financial Institutions (IBPS / SBI / RBI / LIC)",
    keywords:
      /\b(bank|banking|ibps|sbi|rbi|nabard|sebi|sidbi|lic|niacl|uiic|gic|po|probationary\s*officer|clerk|specialist\s*officer|rrb\s*po|rrb\s*office\s*assistant|jaib|caiib)\b/i,
  },
  {
    id: "RAILWAY",
    label:
      "Railways (RRB) — NTPC, Group D (Level-1), ALP, Technician, RRB JE, RPF, Paramedical",
    shortLabel: "Railways (RRB)",
    icon: "[RRB]",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    defaultPortalUrl: "https://indianrailways.gov.in",
    agencyName: "Railway Recruitment Board (RRB / RRC)",
    keywords:
      /\b(rail|railway|rrb|rrc|ntpc|group\s*d|level[-\s]*1|alp|assistant\s*loco\s*pilot|rpf|metro\s*rail|dfccil|irctc)\b/i,
  },
  {
    id: "WBPSC",
    label:
      "WBPSC & West Bengal Govt — WBCS, Food SI, Clerkship, Miscellaneous, WBSSC, WBMSC",
    shortLabel: "WBPSC / WB Govt",
    icon: "[WBPSC]",
    badgeClass: "border-purple-500/40 bg-purple-500/15 text-purple-300",
    defaultPortalUrl: "https://psc.wb.gov.in",
    agencyName: "West Bengal Public Service Commission (WBPSC)",
    keywords:
      /\b(wbpsc|wbcs|food\s*si|clerkship|miscellaneous|west\s*bengal|wbssc|wbmsc|wbsetcl|wbpdcl|wbsedcl|kmc|krishi\s*prayukti|icds\s*supervisor)\b/i,
  },
  {
    id: "WB_POLICE",
    label:
      "WB Police (WBPRB) — WBP Constable, Lady Constable, SI, Kolkata Police (KP), Excise, Warder",
    shortLabel: "WB Police (WBPRB)",
    icon: "[WBPRB]",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    defaultPortalUrl: "https://prb.wb.gov.in",
    agencyName: "West Bengal Police Recruitment Board (WBPRB)",
    keywords:
      /\b(wbp|wbprb|kolkata\s*police|kp\s*constable|kp\s*si|wb\s*police|lady\s*constable|wireless\s*operator|agrani|excise\s*constable|jail\s*warder)\b/i,
  },
  {
    id: "UPSC",
    label:
      "UPSC — Civil Services (IAS/IPS/IFS), CDS, NDA, CAPF AC, EPFO, ESE/IES, CMS, Geoscientist",
    shortLabel: "UPSC",
    icon: "[UPSC]",
    badgeClass: "border-orange-500/40 bg-orange-500/15 text-orange-300",
    defaultPortalUrl: "https://upsc.gov.in",
    agencyName: "Union Public Service Commission (UPSC)",
    keywords:
      /\b(upsc|ias|ips|ifs|civil\s*services|cds|nda|capf|epfo|eo\/ao|apfc|ese|engineering\s*services|cms|combined\s*medical|ifs\s*forest)\b/i,
  },
  {
    id: "DEFENCE",
    label:
      "Defence & Paramilitary — Army, Navy, Air Force (AFCAT/Agniveer), Coast Guard, BSF, CRPF, CISF, ITBP, IB",
    shortLabel: "Defence & CAPF",
    icon: "[DEFENCE]",
    badgeClass: "border-teal-500/40 bg-teal-500/15 text-teal-300",
    defaultPortalUrl: "https://joinindianarmy.nic.in",
    agencyName: "Indian Armed Forces & CAPF Recruitment",
    keywords:
      /\b(defence|army|navy|air\s*force|afcat|agniveer|agnipath|coast\s*guard|icg|bsf|crpf|cisf|itbp|ssb|assam\s*rifles|territorial\s*army|intelligence\s*bureau|acio)\b/i,
  },
  {
    id: "TEACHING",
    label:
      "Teaching & Education — CTET, WB Primary/Upper Primary TET, SLST, UGC NET, CSIR NET, KVS, NVS, EMRS",
    shortLabel: "Teaching (TET/NET)",
    icon: "[TEACHING]",
    badgeClass: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
    defaultPortalUrl: "https://ctet.nic.in",
    agencyName: "Teaching & Academic Recruitment Boards (CTET / NET / TET)",
    keywords:
      /\b(ctet|tet|wb\s*tet|primary\s*tet|slst|ugc\s*net|csir\s*net|set|wb\s*set|kvs|nvs|emrs|tgt|pgt|prt|assistant\s*professor|teacher)\b/i,
  },
  {
    id: "PSU_TECH",
    label:
      "PSU, Engineering & Scientific — GATE, ISRO, DRDO, BARC, BHEL, NTPC, ONGC, IOCL, SAIL, Coal India",
    shortLabel: "PSU / DRDO / ISRO",
    icon: "[PSU/TECH]",
    badgeClass: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
    defaultPortalUrl: "https://www.drdo.gov.in/drdo/careers",
    agencyName: "PSU & Scientific Research Organizations",
    keywords:
      /\b(gate|psu|isro|drdo|ceptam|barc|npcil|bhel|ntpc\s*ltd|ongc|iocl|hpcl|bpcl|gail|sail|coal\s*india|cil|nalco|hal|bel|aai|airports\s*authority|junior\s*engineer|scientific\s*assistant)\b/i,
  },
  {
    id: "STATE_PSC",
    label:
      "Other State PSC & State Exams — BPSC, UPPSC, UPSSSC, MPSC, RPSC, OPSC, APPSC, TSPSC, HSSC, JPSC",
    shortLabel: "Other State PSC",
    icon: "[STATE PSC]",
    badgeClass: "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-300",
    defaultPortalUrl: "https://bpsc.bih.nic.in",
    agencyName: "State Public Service Commission",
    keywords:
      /\b(bpsc|uppsc|upsssc|mpsc|rpsc|opsc|appsc|tspsc|hssc|hpsc|jpsc|cgpsc|ukpsc|mppsc|kpsc|tnpsc|gpsc|assam\s*psc|apsc)\b/i,
  },
  {
    id: "JUDICIARY_LAW",
    label:
      "Judiciary & Courts — Supreme Court, Calcutta High Court, District Courts, Judicial Service (WBJS/PCS-J)",
    shortLabel: "Judiciary & Courts",
    icon: "[JUDICIARY]",
    badgeClass: "border-yellow-500/40 bg-yellow-500/15 text-yellow-300",
    defaultPortalUrl: "https://www.calcuttahighcourt.gov.in",
    agencyName: "High Court & Judicial Recruitment",
    keywords:
      /\b(high\s*court|supreme\s*court|district\s*court|judiciary|judicial|pcs[-\s]*j|wbjs|law\s*officer|legal|bailiff|process\s*server|lower\s*division\s*assistant)\b/i,
  },
  {
    id: "MEDICAL_HEALTH",
    label:
      "Medical, Nursing & Health — AIIMS (NORCET/CRE), ESIC, WBHRB, CHO, Pharmacist, Lab Technician",
    shortLabel: "Medical & Health",
    icon: "[MEDICAL]",
    badgeClass: "border-lime-500/40 bg-lime-500/15 text-lime-300",
    defaultPortalUrl: "https://www.aiimsexams.ac.in",
    agencyName: "Medical & Health Recruitment Board",
    keywords:
      /\b(aiims|norcet|esic|wbhrb|nhm|cho|nursing|staff\s*nurse|pharmacist|paramedical|medical\s*officer|lab\s*technician|health\s*department)\b/i,
  },
  {
    id: "POSTAL_CENTRAL",
    label:
      "India Post & Central Bodies — GDS, Postal Assistant, FCI, CWC, DDA,FSSAI, NBE,bis, Niti Aayog",
    shortLabel: "India Post / Central",
    icon: "[CENTRAL]",
    badgeClass: "border-pink-500/40 bg-pink-500/15 text-pink-300",
    defaultPortalUrl: "https://indiapostgdsonline.gov.in",
    agencyName: "India Post & Central Autonomous Bodies",
    keywords:
      /\b(india\s*post|gds|gramin\s*dak\s*sevak|postal|fci|food\s*corporation|cwc|dda|fssai|bis|kendra|kendriya|census|nbe|niti|autonomous)\b/i,
  },
  {
    id: "OTHER_GOVT",
    label: "Other Central / State Government Exam",
    shortLabel: "Other Govt Exam",
    icon: "[GOVT]",
    badgeClass: "border-slate-600 bg-slate-800/80 text-slate-300",
    defaultPortalUrl: "",
    agencyName: "Government Recruitment Portal",
    keywords: /^$/,
  },
];

export function detectExamCategoryFromText(
  input: string
): IndianGovExamCategory {
  if (!input || !input.trim()) {
    return INDIAN_GOV_EXAM_CATEGORIES[INDIAN_GOV_EXAM_CATEGORIES.length - 1];
  }

  for (const cat of INDIAN_GOV_EXAM_CATEGORIES) {
    if (cat.id !== "OTHER_GOVT" && cat.keywords.test(input)) {
      return cat;
    }
  }

  return INDIAN_GOV_EXAM_CATEGORIES[INDIAN_GOV_EXAM_CATEGORIES.length - 1];
}

export function getExamCategoryById(id: string | null | undefined): IndianGovExamCategory {
  const found = INDIAN_GOV_EXAM_CATEGORIES.find((c) => c.id === id);
  return (
    found || INDIAN_GOV_EXAM_CATEGORIES[INDIAN_GOV_EXAM_CATEGORIES.length - 1]
  );
}
