import type { CampusId } from "@/types/contracts";

export interface CampusMeta {
  id: CampusId;
  shortName: string;
  fullName: string;
  city: string;
  code: string;
  accent: string;
  accentSoft: string;
  timezone: string;
  helpdeskEmail: string;
  helpdeskPhone: string;
  portalBase: string;
}

export const CAMPUSES: CampusMeta[] = [
  {
    id: "hyd_main",
    shortName: "Hyderabad",
    fullName: "Hyderabad Campus",
    city: "Hyderabad, TS",
    code: "HYD",
    accent: "#cf8a55",
    accentSoft: "rgba(207, 138, 85, 0.16)",
    timezone: "IST",
    helpdeskEmail: "helpdesk.hyd@campus.edu",
    helpdeskPhone: "+91 40 2300 4100",
    portalBase: "https://portal.campus.edu/hyd_main",
  },
  {
    id: "vizag_main",
    shortName: "Visakhapatnam",
    fullName: "Visakhapatnam Campus",
    city: "Visakhapatnam, AP",
    code: "VTZ",
    accent: "#6ea8c9",
    accentSoft: "rgba(110, 168, 201, 0.16)",
    timezone: "IST",
    helpdeskEmail: "helpdesk.vizag@campus.edu",
    helpdeskPhone: "+91 891 275 3200",
    portalBase: "https://portal.campus.edu/vizag_main",
  },
  {
    id: "blr_main",
    shortName: "Bengaluru",
    fullName: "Bengaluru Campus",
    city: "Bengaluru, KA",
    code: "BLR",
    accent: "#8fb87a",
    accentSoft: "rgba(143, 184, 122, 0.16)",
    timezone: "IST",
    helpdeskEmail: "helpdesk.blr@campus.edu",
    helpdeskPhone: "+91 80 4122 5900",
    portalBase: "https://portal.campus.edu/blr_main",
  },
];

export function getCampusMeta(campusId: string, list: CampusMeta[] = CAMPUSES): CampusMeta {
  return list.find((c) => c.id === campusId) ?? list[0] ?? CAMPUSES[0];
}

const CUSTOM_CAMPUSES_STORAGE_KEY = "campusassist_custom_campuses_v1";

export function loadCampuses(): CampusMeta[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CAMPUSES_STORAGE_KEY);
    if (!raw) return [...CAMPUSES];
    const parsed = JSON.parse(raw) as CampusMeta[];
    if (!Array.isArray(parsed)) return [...CAMPUSES];
    const existingIds = new Set(CAMPUSES.map((c) => c.id));
    const uniqueCustom = parsed.filter((c) => c && c.id && !existingIds.has(c.id));
    return [...CAMPUSES, ...uniqueCustom];
  } catch {
    return [...CAMPUSES];
  }
}

export function saveCustomCampuses(allCampuses: CampusMeta[]): void {
  try {
    const builtInIds = new Set(CAMPUSES.map((c) => c.id));
    const customOnly = allCampuses.filter((c) => !builtInIds.has(c.id));
    window.localStorage.setItem(CUSTOM_CAMPUSES_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore storage errors
  }
}

export function slugifyCampusId(name: string): string {
  return name
    .toLowerCase()
    .replace(/\bcampus\b/g, "")
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "new_campus";
}

export function createCampusMeta(input: {
  id: string;
  fullName: string;
  shortName: string;
  city: string;
  accent: string;
}): CampusMeta {
  const cleanId = input.id.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
  const tag = cleanId.split("_")[0] || "campus";
  const code = input.shortName.trim().slice(0, 3).toUpperCase() || "CMP";
  return {
    id: cleanId,
    shortName: input.shortName.trim(),
    fullName: input.fullName.trim(),
    city: input.city.trim() || input.shortName.trim(),
    code,
    accent: input.accent,
    accentSoft: `${input.accent}29`,
    timezone: "IST",
    helpdeskEmail: `helpdesk.${tag}@campus.edu`,
    helpdeskPhone: "Contact campus office",
    portalBase: `https://portal.campus.edu/${cleanId}`,
  };
}

export interface DepartmentContact {
  key: "financial_aid" | "academic" | "finance" | "disciplinary" | "helpdesk";
  label: string;
  handles: string;
  email: string;
  url: string;
  hours: string;
}

/**
 * Illustrative department contact fixtures for `refused_policy` and
 * ticket-escalation prompts. These details are not verified campus contacts.
 */
export function getDepartmentContacts(campusId: CampusId): DepartmentContact[] {
  const campus = getCampusMeta(campusId);
  const tag = campusId.split("_")[0];
  return [
    {
      key: "financial_aid",
      label: "Financial Aid & Scholarships Office",
      handles: "Merit scholarship eligibility, grant awards, waivers",
      email: `finaid.${tag}@campus.edu`,
      url: `${campus.portalBase}/financial-aid`,
      hours: "Mon–Fri · 09:30–17:00 IST",
    },
    {
      key: "academic",
      label: "Registrar & Academic Affairs",
      handles: "Grade changes, course credits, academic standing",
      email: `registrar.${tag}@campus.edu`,
      url: `${campus.portalBase}/registrar`,
      hours: "Mon–Fri · 09:00–16:30 IST",
    },
    {
      key: "finance",
      label: "Finance & Accounts Desk",
      handles: "Late fee waivers, installment requests, refunds",
      email: `finance.${tag}@campus.edu`,
      url: `${campus.portalBase}/finance`,
      hours: "Mon–Fri · 09:30–17:00 IST",
    },
    {
      key: "disciplinary",
      label: "Student Conduct & Appeals Board",
      handles: "Disciplinary appeals, policy exceptions, hearings",
      email: `conduct.${tag}@campus.edu`,
      url: `${campus.portalBase}/conduct-appeals`,
      hours: "Mon–Fri · 10:00–16:30 IST",
    },
    {
      key: "helpdesk",
      label: `${campus.shortName} Student Services Helpdesk`,
      handles: "Support tickets, missing circulars, escalations",
      email: campus.helpdeskEmail,
      url: `${campus.portalBase}/helpdesk`,
      hours: "Mon–Sat · 08:30–18:00 IST",
    },
  ];
}

export function pickPrimaryContact(query: string, campusId: CampusId): DepartmentContact {
  const contacts = getDepartmentContacts(campusId);
  const q = query.toLowerCase();
  if (q.includes("scholarship") || q.includes("merit") || q.includes("aid") || q.includes("grant")) {
    return contacts[0];
  }
  if (q.includes("grade") || q.includes("gpa") || q.includes("academic") || q.includes("credit")) {
    return contacts[1];
  }
  if (q.includes("waive") || q.includes("fee") || q.includes("refund")) {
    return contacts[2];
  }
  if (q.includes("disciplinary") || q.includes("appeal") || q.includes("suspend")) {
    return contacts[3];
  }
  return contacts[4];
}

export const FALLBACK_EXACT_MESSAGE =
  "Demo mode: service unavailable — showing sample campus links.";
