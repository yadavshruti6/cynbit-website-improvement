import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateEstimate, validateEstimateInput, validateLead, makeLeadReference,
} from "../lib/estimator.js";

const base = { projectType: "custom-software", features: [], integrations: [], urgency: "standard" };

test("base estimate is a range around the base price", () => {
  const e = calculateEstimate(base);
  assert.equal(e.costRangeLakhs.mid, 5);
  assert.ok(e.costRangeLakhs.low < e.costRangeLakhs.mid);
  assert.ok(e.costRangeLakhs.high > e.costRangeLakhs.mid);
  assert.equal(e.currency, "INR");
});

test("features and integrations add cost, weeks and complexity", () => {
  const plain = calculateEstimate(base);
  const loaded = calculateEstimate({ ...base, features: ["auth", "ai-chat"], integrations: ["crm"] });
  assert.ok(loaded.costRangeLakhs.mid > plain.costRangeLakhs.mid);
  assert.ok(loaded.timelineWeeks.high > plain.timelineWeeks.high);
  assert.ok(loaded.complexityScore > plain.complexityScore);
  assert.equal(loaded.breakdown.length, 4); // base + 2 features + 1 integration
});

test("urgency raises price and shortens timeline", () => {
  const standard = calculateEstimate(base);
  const urgent = calculateEstimate({ ...base, urgency: "urgent" });
  assert.ok(urgent.costRangeLakhs.mid > standard.costRangeLakhs.mid);
  assert.ok(urgent.timelineWeeks.high < standard.timelineWeeks.high);
});

test("breakdown line items reconcile to the mid estimate", () => {
  const e = calculateEstimate({ ...base, features: ["dashboard"], urgency: "fast" });
  const sum = e.breakdown.reduce((s, b) => s + b.lakhs, 0);
  assert.ok(Math.abs(sum - e.costRangeLakhs.mid) < 0.15, `${sum} vs ${e.costRangeLakhs.mid}`);
});

test("complexity is capped at 100", () => {
  const e = calculateEstimate({
    projectType: "saas", urgency: "standard",
    features: ["auth", "dashboard", "payments", "ai-chat", "doc-ai", "notifications", "multi-tenant", "reporting"],
    integrations: ["crm", "erp", "whatsapp", "third-party-api", "cloud-migration"],
  });
  assert.equal(e.complexityScore, 100);
  assert.equal(e.complexityLabel, "Highly complex");
});

test("budget fit: within, above (phasing advice) and unsure", () => {
  assert.equal(calculateEstimate({ ...base, budgetRange: "5-10" }).budgetFit.status, "within");
  const above = calculateEstimate({ ...base, budgetRange: "under-2" });
  assert.equal(above.budgetFit.status, "above");
  assert.match(above.budgetFit.message, /phasing|MVP/i);
  assert.equal(calculateEstimate({ ...base, budgetRange: "unsure" }).budgetFit.status, "unknown");
});

test("every project type yields stack, team and next steps", () => {
  for (const projectType of ["ai-automation", "custom-software", "saas", "mobile-app", "ecommerce", "website-seo"]) {
    const e = calculateEstimate({ ...base, projectType });
    assert.ok(e.recommendedStack.length >= 3, projectType);
    assert.ok(e.recommendedTeam.length > 5, projectType);
    assert.equal(e.nextSteps.length, 3, projectType);
  }
});

test("invalid estimator input is rejected with field errors", () => {
  const bad = validateEstimateInput({ projectType: "spaceship", features: ["warp"], urgency: "whenever" });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.projectType && bad.errors.features && bad.errors.urgency);
  assert.equal(validateEstimateInput(null).ok, false);
  assert.equal(validateEstimateInput("nope").ok, false);
  assert.throws(() => calculateEstimate({}), /Invalid estimate input/);
});

test("duplicate features are de-duplicated, not double-charged", () => {
  const once = calculateEstimate({ ...base, features: ["auth"] });
  const twice = calculateEstimate({ ...base, features: ["auth", "auth"] });
  assert.equal(once.costRangeLakhs.mid, twice.costRangeLakhs.mid);
});

test("lead validation accepts a good lead and normalises email", () => {
  const { ok, value } = validateLead({
    name: "Asha Verma", email: " ASHA@Example.COM ", phone: "+91 98765 43210",
    company: "Acme", message: "Need an AI agent", estimate: base,
  });
  assert.equal(ok, true);
  assert.equal(value.email, "asha@example.com");
});

test("lead validation rejects bad email, short name, bad phone", () => {
  const { ok, errors } = validateLead({ name: "A", email: "not-an-email", phone: "abc" });
  assert.equal(ok, false);
  assert.ok(errors.name && errors.email && errors.phone);
});

test("phone is optional; honeypot flags spam", () => {
  assert.equal(validateLead({ name: "Asha Verma", email: "a@b.co" }).ok, true);
  const spam = validateLead({ name: "Bot", email: "a@b.co", website: "http://spam.example" });
  assert.equal(spam.ok, false);
  assert.equal(spam.spam, true);
});

test("lead reference format carries no PII", () => {
  const ref = makeLeadReference(new Date("2026-12-28T00:00:00Z"), () => 0.5);
  assert.match(ref, /^CYN-2026-[0-9A-Z]{4}$/);
});
