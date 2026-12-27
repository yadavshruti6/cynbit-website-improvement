// POST /api/estimate — server-side mirror of the browser estimator.
// Same lib/estimator.js logic, so the API can be used by a CRM, a
// WhatsApp bot, or a future mobile app and always agree with the website.
import { calculateEstimate, validateEstimateInput } from "../lib/estimator.js";

export function handleEstimate(body) {
  const { ok, errors, value } = validateEstimateInput(body ?? {});
  if (!ok) return { status: 400, json: { ok: false, errors } };
  return { status: 200, json: { ok: true, estimate: calculateEstimate(value) } };
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, errors: { method: "Use POST." } });
  }
  const { status, json } = handleEstimate(req.body);
  return res.status(status).json(json);
}
