// Browser wiring only. All pricing/validation rules live in lib/estimator.js,
// shared verbatim with the serverless API.
import {
  PROJECT_TYPES, FEATURES, INTEGRATIONS, URGENCY,
  calculateEstimate, validateEstimateInput, validateLead,
} from "./lib/estimator.js";

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function optionCard(name, value, label, hint, type = "checkbox") {
  return `<label class="option">
    <input type="${type}" name="${name}" value="${esc(value)}">
    <span>${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ""}</span>
  </label>`;
}

$("#project-types").innerHTML = Object.entries(PROJECT_TYPES)
  .map(([k, v]) => optionCard("projectType", k, v.label, `from ₹${v.baseLakhs} lakh · ~${v.baseWeeks} weeks base`, "radio")).join("");
$("#features").innerHTML = Object.entries(FEATURES)
  .map(([k, v]) => optionCard("features", k, v.label, `+₹${v.lakhs} lakh`)).join("");
$("#integrations").innerHTML = Object.entries(INTEGRATIONS)
  .map(([k, v]) => optionCard("integrations", k, v.label, `+₹${v.lakhs} lakh`)).join("");
$("#urgency").innerHTML = Object.entries(URGENCY)
  .map(([k, v]) => optionCard("urgency", k, v.label, v.multiplier === 1 ? "standard pricing" : `×${v.multiplier} pricing`, "radio")).join("");

// --- Multi-step navigation -------------------------------------------------
let step = 1;
const LAST = 4;
let lastEstimateInput = null;

function showStep(next) {
  step = Math.min(LAST, Math.max(1, next));
  document.querySelectorAll("[data-step]").forEach((el) => { el.hidden = Number(el.dataset.step) !== step; });
  document.querySelectorAll("[data-step-dot]").forEach((el) => {
    if (Number(el.dataset.stepDot) === step) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
  });
  $("#back-btn").hidden = step === 1;
  $("#next-btn").hidden = step === LAST;
  $("#estimate-btn").hidden = step !== LAST;
  document.querySelector(`[data-step="${step}"] legend`)?.focus?.();
}

function readEstimator() {
  const form = $("#estimator-form");
  const data = new FormData(form);
  return {
    projectType: data.get("projectType") || "",
    features: data.getAll("features"),
    integrations: data.getAll("integrations"),
    urgency: data.get("urgency") || "",
    companySize: $("#companySize").value,
    budgetRange: $("#budgetRange").value,
  };
}

// Gate each step on its own required choice so errors are local and fixable.
function stepIsValid() {
  const input = readEstimator();
  if (step === 1 && !input.projectType) {
    $("#err-projectType").textContent = "Please choose a project type to continue.";
    return false;
  }
  $("#err-projectType").textContent = "";
  return true;
}

$("#next-btn").addEventListener("click", () => { if (stepIsValid()) showStep(step + 1); });
$("#back-btn").addEventListener("click", () => showStep(step - 1));

$("#estimator-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = readEstimator();
  const { ok, errors } = validateEstimateInput(input);
  $("#err-projectType").textContent = errors.projectType ?? "";
  $("#err-urgency").textContent = errors.urgency ?? "";
  if (!ok) { showStep(errors.projectType ? 1 : LAST); return; }
  lastEstimateInput = input;
  renderEstimate(calculateEstimate(input));
  // Cross-check with the server when deployed; silently keep the local
  // result offline / under a plain static server (api/ needs `vercel dev`).
  fetch("/api/estimate", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input),
  }).then(async (res) => { if (res.ok) renderEstimate((await res.json()).estimate); }).catch(() => {});
});

function renderEstimate(e) {
  $("#result-body").innerHTML = `
    <p class="muted">${esc(e.projectLabel)}</p>
    <p class="price">₹${e.costRangeLakhs.low}–${e.costRangeLakhs.high} <span>lakh</span></p>
    <p>Timeline: <strong>${e.timelineWeeks.low}–${e.timelineWeeks.high} weeks</strong></p>
    <p>Complexity: <strong>${e.complexityScore}/100 (${esc(e.complexityLabel)})</strong></p>
    <div class="meter" role="img" aria-label="Complexity ${e.complexityScore} out of 100">
      <div style="width:${e.complexityScore}%"></div>
    </div>
    <p class="fit-${esc(e.budgetFit.status)}">${esc(e.budgetFit.message)}</p>
    <h4>Transparent breakdown</h4>
    <table class="breakdown"><tbody>
      ${e.breakdown.map((b) => `<tr><td>${esc(b.label)}</td><td>₹${b.lakhs} lakh</td></tr>`).join("")}
      <tr><td><strong>Mid estimate</strong></td><td>₹${e.costRangeLakhs.mid} lakh</td></tr>
    </tbody></table>
    <h4>Recommended stack</h4>
    <ul>${e.recommendedStack.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
    <p><strong>Team:</strong> ${esc(e.recommendedTeam)}</p>
    <h4>Next steps</h4>
    <ol>${e.nextSteps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <p class="disclaimer">${esc(e.disclaimer)}</p>
    <p><a class="btn btn-primary" href="#lead">Send this estimate to Cynbit</a></p>`;
}

// --- Lead form -------------------------------------------------------------
$("#lead-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  const payload = { ...data, estimate: lastEstimateInput };
  const status = $("#lead-status");
  document.querySelectorAll("[data-error-for]").forEach((el) => { el.textContent = ""; });

  const local = validateLead(payload); // instant feedback; server re-validates
  if (!local.ok) {
    for (const [field, msg] of Object.entries(local.errors)) {
      const el = document.querySelector(`[data-error-for="${field}"]`);
      if (el) el.textContent = msg;
    }
    status.textContent = "Please fix the highlighted fields.";
    status.className = "error";
    return;
  }

  status.textContent = "Sending…";
  status.className = "";
  try {
    const res = await fetch("/api/leads", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(Object.values(json.errors ?? {}).join(" ") || "Submission failed.");
    status.textContent = `Thank you! Reference ${json.referenceId}. ${json.nextStep}`;
    status.className = "success";
    event.target.reset();
  } catch (err) {
    // Honest offline fallback: never fake a reference ID the server didn't issue.
    status.textContent = `Could not reach the server (${err.message}). If you are viewing this via a plain static server, run "npx vercel dev" so /api works.`;
    status.className = "error";
  }
});

showStep(1);
