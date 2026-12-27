// Shared, pure estimator + validation logic.
// Used by the browser (app.js) and by the Vercel serverless functions
// (api/estimate.js, api/leads.js) so client and server can never drift.
// No DOM, no network, no dependencies -> directly unit-testable with node:test.

export const PROJECT_TYPES = {
  "ai-automation": {
    label: "AI Automation / Agent",
    baseLakhs: 4.5,
    baseWeeks: 6,
    complexity: 28,
    stack: ["Python / Node.js", "OpenAI / LLM APIs", "PostgreSQL", "Redis queues"],
    team: "1 AI engineer, 1 backend engineer, 1 PM (part-time)",
  },
  "custom-software": {
    label: "Custom Software / Web App",
    baseLakhs: 5,
    baseWeeks: 8,
    complexity: 24,
    stack: ["React / Next.js", "Node.js", "PostgreSQL", "Docker"],
    team: "1 frontend, 1 backend, 1 QA (part-time)",
  },
  saas: {
    label: "SaaS Product (MVP)",
    baseLakhs: 7,
    baseWeeks: 10,
    complexity: 34,
    stack: ["Next.js", "Node.js / PostgreSQL", "Stripe / Razorpay", "Vercel / AWS"],
    team: "1 full-stack lead, 1 frontend, 1 backend, 1 designer (part-time)",
  },
  "mobile-app": {
    label: "Mobile App",
    baseLakhs: 6,
    baseWeeks: 9,
    complexity: 30,
    stack: ["React Native", "Node.js API", "PostgreSQL", "Push notifications"],
    team: "1 mobile engineer, 1 backend engineer, 1 designer (part-time)",
  },
  ecommerce: {
    label: "E-commerce Platform",
    baseLakhs: 4,
    baseWeeks: 7,
    complexity: 22,
    stack: ["Next.js", "Headless commerce / custom cart", "Razorpay", "PostgreSQL"],
    team: "1 frontend, 1 backend, 1 QA (part-time)",
  },
  "website-seo": {
    label: "Business Website + SEO",
    baseLakhs: 1.2,
    baseWeeks: 3,
    complexity: 10,
    stack: ["Next.js / static site", "CMS", "Analytics + Search Console"],
    team: "1 frontend engineer, 1 designer / SEO specialist (part-time)",
  },
};

export const FEATURES = {
  auth: { label: "Login, roles & permissions", lakhs: 0.8, weeks: 1, complexity: 8 },
  dashboard: { label: "Admin dashboard & analytics", lakhs: 1.2, weeks: 1.5, complexity: 10 },
  payments: { label: "Payments / subscriptions", lakhs: 1.0, weeks: 1, complexity: 9 },
  "ai-chat": { label: "AI chatbot / copilot", lakhs: 1.8, weeks: 2, complexity: 14 },
  "doc-ai": { label: "Document / OCR AI processing", lakhs: 2.0, weeks: 2, complexity: 15 },
  notifications: { label: "Email / SMS / WhatsApp notifications", lakhs: 0.6, weeks: 0.5, complexity: 5 },
  "multi-tenant": { label: "Multi-tenant / multi-branch", lakhs: 1.6, weeks: 2, complexity: 13 },
  reporting: { label: "Reports, exports & audit logs", lakhs: 0.9, weeks: 1, complexity: 7 },
};

export const INTEGRATIONS = {
  crm: { label: "CRM (HubSpot / Zoho / Salesforce)", lakhs: 0.7, weeks: 0.5, complexity: 6 },
  erp: { label: "ERP / accounting (Tally, SAP, etc.)", lakhs: 1.2, weeks: 1.5, complexity: 11 },
  whatsapp: { label: "WhatsApp Business API", lakhs: 0.6, weeks: 0.5, complexity: 5 },
  "third-party-api": { label: "Other third-party APIs", lakhs: 0.5, weeks: 0.5, complexity: 4 },
  "cloud-migration": { label: "Cloud setup / migration (AWS/GCP/Azure)", lakhs: 1.0, weeks: 1, complexity: 8 },
};

export const URGENCY = {
  relaxed: { label: "Relaxed (3+ months)", multiplier: 0.95, weekFactor: 1.15 },
  standard: { label: "Standard (6-10 weeks)", multiplier: 1, weekFactor: 1 },
  fast: { label: "Fast (4-6 weeks)", multiplier: 1.2, weekFactor: 0.8 },
  urgent: { label: "Urgent (<4 weeks, parallel team)", multiplier: 1.45, weekFactor: 0.65 },
};

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "200+"];
export const BUDGET_RANGES = ["under-2", "2-5", "5-10", "10-25", "25-plus", "unsure"];
export const BUDGET_LABELS = {
  "under-2": "Under ₹2 lakh",
  "2-5": "₹2-5 lakh",
  "5-10": "₹5-10 lakh",
  "10-25": "₹10-25 lakh",
  "25-plus": "₹25 lakh+",
  unsure: "Not sure yet",
};

const round1 = (n) => Math.round(n * 10) / 10;

function pickKnown(map, values) {
  return Array.isArray(values) ? values.filter((v) => Object.hasOwn(map, v)) : [];
}

/** Validate raw estimator input. Returns { ok, errors, value } (value = normalised). */
export function validateEstimateInput(input = {}) {
  const errors = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: { body: "Request body must be a JSON object." }, value: null };
  }
  if (!Object.hasOwn(PROJECT_TYPES, input.projectType ?? "")) {
    errors.projectType = "Choose a valid project type.";
  }
  for (const [field, map] of [["features", FEATURES], ["integrations", INTEGRATIONS]]) {
    if (input[field] !== undefined && !Array.isArray(input[field])) {
      errors[field] = `${field} must be an array.`;
    } else if (Array.isArray(input[field]) && input[field].some((v) => !Object.hasOwn(map, v))) {
      errors[field] = `Unknown option in ${field}.`;
    }
  }
  if (!Object.hasOwn(URGENCY, input.urgency ?? "")) errors.urgency = "Choose a timeline urgency.";
  if (input.companySize !== undefined && !COMPANY_SIZES.includes(input.companySize)) {
    errors.companySize = "Choose a valid company size.";
  }
  if (input.budgetRange !== undefined && !BUDGET_RANGES.includes(input.budgetRange)) {
    errors.budgetRange = "Choose a valid budget range.";
  }
  if (Object.keys(errors).length) return { ok: false, errors, value: null };
  return {
    ok: true,
    errors: {},
    value: {
      projectType: input.projectType,
      features: [...new Set(pickKnown(FEATURES, input.features))],
      integrations: [...new Set(pickKnown(INTEGRATIONS, input.integrations))],
      urgency: input.urgency,
      companySize: input.companySize ?? "11-50",
      budgetRange: input.budgetRange ?? "unsure",
    },
  };
}

/**
 * Transparent estimate: every rupee/week is traceable to a line item.
 * Returns a range (±15%) rather than a false-precision single number.
 */
export function calculateEstimate(input) {
  const { ok, errors, value } = validateEstimateInput(input);
  if (!ok) {
    const err = new Error("Invalid estimate input");
    err.errors = errors;
    throw err;
  }
  const base = PROJECT_TYPES[value.projectType];
  const breakdown = [{ label: `${base.label} (base)`, lakhs: base.baseLakhs, weeks: base.baseWeeks }];
  let complexity = base.complexity;

  for (const key of value.features) {
    const f = FEATURES[key];
    breakdown.push({ label: f.label, lakhs: f.lakhs, weeks: f.weeks });
    complexity += f.complexity;
  }
  for (const key of value.integrations) {
    const i = INTEGRATIONS[key];
    breakdown.push({ label: `Integration: ${i.label}`, lakhs: i.lakhs, weeks: i.weeks });
    complexity += i.complexity;
  }

  const subtotal = breakdown.reduce((s, b) => s + b.lakhs, 0);
  const rawWeeks = breakdown.reduce((s, b) => s + b.weeks, 0);
  const urgency = URGENCY[value.urgency];
  const mid = subtotal * urgency.multiplier;
  if (urgency.multiplier !== 1) {
    breakdown.push({
      label: `Timeline adjustment (${urgency.label}, ×${urgency.multiplier})`,
      lakhs: round1(mid - subtotal),
      weeks: 0,
    });
  }

  complexity = Math.min(100, complexity);
  const weeksMid = Math.max(2, Math.round(rawWeeks * urgency.weekFactor));
  const budgetFit = assessBudgetFit(mid, value.budgetRange);

  return {
    projectType: value.projectType,
    projectLabel: base.label,
    currency: "INR",
    costRangeLakhs: { low: round1(mid * 0.85), mid: round1(mid), high: round1(mid * 1.15) },
    timelineWeeks: { low: Math.max(1, weeksMid - 1), high: weeksMid + 2 },
    complexityScore: complexity,
    complexityLabel: complexity < 35 ? "Straightforward" : complexity < 60 ? "Moderate" : complexity < 80 ? "Complex" : "Highly complex",
    recommendedStack: base.stack,
    recommendedTeam: base.team,
    breakdown: breakdown.map((b) => ({ ...b, lakhs: round1(b.lakhs) })),
    budgetFit,
    nextSteps: [
      "30-minute discovery call to confirm scope and integrations",
      "Fixed-scope proposal with milestones within 2 business days",
      "Prototype / first milestone demo before full build commitment",
    ],
    disclaimer:
      "Indicative range for planning only, based on typical Jaipur/India agency delivery. Final quote follows a discovery call and written scope.",
  };
}

function assessBudgetFit(midLakhs, budgetRange) {
  const caps = { "under-2": 2, "2-5": 5, "5-10": 10, "10-25": 25, "25-plus": Infinity };
  if (budgetRange === "unsure") return { status: "unknown", message: "No budget shared yet — the range above is a planning starting point." };
  if (midLakhs <= caps[budgetRange]) return { status: "within", message: "Your stated budget covers the mid estimate." };
  return {
    status: "above",
    message: "Mid estimate is above your stated budget — consider phasing features into an MVP first; Cynbit can propose a phased plan.",
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Indian mobile (optional +91) or generic international digits.
const PHONE_RE = /^\+?[0-9][0-9\s-]{7,14}$/;

/** Validate a lead. Honeypot: bots fill `website`; humans never see it. */
export function validateLead(input = {}) {
  const errors = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: { body: "Request body must be a JSON object." }, value: null };
  }
  if (typeof input.website === "string" && input.website.trim() !== "") {
    return { ok: false, errors: { website: "Spam check failed." }, value: null, spam: true };
  }
  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const phone = String(input.phone ?? "").trim();
  const company = String(input.company ?? "").trim();
  const message = String(input.message ?? "").trim();

  if (name.length < 2 || name.length > 80) errors.name = "Enter your name (2-80 characters).";
  if (!EMAIL_RE.test(email) || email.length > 254) errors.email = "Enter a valid work email.";
  if (phone && !PHONE_RE.test(phone)) errors.phone = "Enter a valid phone number, or leave it blank.";
  if (company.length > 120) errors.company = "Company name is too long.";
  if (message.length > 2000) errors.message = "Message must be under 2000 characters.";

  let estimate = null;
  if (input.estimate !== undefined && input.estimate !== null) {
    const checked = validateEstimateInput(input.estimate);
    if (!checked.ok) errors.estimate = "Estimate details are invalid.";
    else estimate = checked.value;
  }
  if (Object.keys(errors).length) return { ok: false, errors, value: null };
  return { ok: true, errors: {}, value: { name, email, phone, company, message, estimate } };
}

/** Human-readable, non-sequential reference (no PII encoded in it). */
export function makeLeadReference(now = new Date(), random = Math.random) {
  const suffix = Math.floor(random() * 36 ** 4).toString(36).toUpperCase().padStart(4, "0");
  return `CYN-${now.getFullYear()}-${suffix}`;
}
