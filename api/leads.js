// POST /api/leads — smart lead qualifier.
// Demo behaviour (honest by design): validates, enriches the lead with the
// computed estimate, and returns a reference ID. It deliberately does NOT
// persist PII. Production swap (see TECHNICAL_REPORT.md): insert into
// Postgres / POST to the CRM webhook here, then send a confirmation email.
import { calculateEstimate, makeLeadReference, validateLead } from "../lib/estimator.js";

export function handleLead(body, now = new Date()) {
  const { ok, errors, value } = validateLead(body ?? {});
  if (!ok) return { status: 400, json: { ok: false, errors } };

  const estimate = value.estimate ? calculateEstimate(value.estimate) : null;
  // Qualification signal sales can triage on, without reading free text first.
  const qualification = !estimate
    ? "unscoped"
    : estimate.budgetFit.status === "within"
      ? "budget-fit"
      : estimate.budgetFit.status === "above"
        ? "needs-phasing"
        : "budget-unknown";

  return {
    status: 201,
    json: {
      ok: true,
      referenceId: makeLeadReference(now),
      qualification,
      estimate,
      lead: { name: value.name, company: value.company || null },
      nextStep: "Cynbit will reply within 1 business day with discovery-call slots.",
      storage: "demo-only: lead was validated, not persisted",
    },
  };
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, errors: { method: "Use POST." } });
  }
  const { status, json } = handleLead(req.body);
  return res.status(status).json(json);
}
