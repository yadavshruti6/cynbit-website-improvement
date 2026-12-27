import test from "node:test";
import assert from "node:assert/strict";
import estimateHandler, { handleEstimate } from "../api/estimate.js";
import leadsHandler, { handleLead } from "../api/leads.js";

const goodEstimate = {
  projectType: "ai-automation", features: ["ai-chat"], integrations: ["whatsapp"],
  urgency: "standard", companySize: "11-50", budgetRange: "5-10",
};

// Minimal Vercel-style req/res double.
function mockRes() {
  return {
    statusCode: null, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

test("handleEstimate returns 200 with a full estimate", () => {
  const { status, json } = handleEstimate(goodEstimate);
  assert.equal(status, 200);
  assert.equal(json.ok, true);
  assert.ok(json.estimate.costRangeLakhs.mid > 0);
});

test("handleEstimate returns 400 with field errors for bad input", () => {
  const { status, json } = handleEstimate({ projectType: "nope" });
  assert.equal(status, 400);
  assert.equal(json.ok, false);
  assert.ok(json.errors.projectType);
});

test("estimate handler rejects non-POST with 405", () => {
  const res = mockRes();
  estimateHandler({ method: "GET" }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "POST");
});

test("handleLead returns 201, reference ID and qualification", () => {
  const { status, json } = handleLead({
    name: "Asha Verma", email: "asha@example.com", company: "Acme", estimate: goodEstimate,
  });
  assert.equal(status, 201);
  assert.match(json.referenceId, /^CYN-\d{4}-[0-9A-Z]{4}$/);
  assert.equal(json.qualification, "budget-fit");
  assert.ok(json.estimate);
  // Demo honesty: response must state the lead was not persisted.
  assert.match(json.storage, /not persisted/);
});

test("handleLead qualifies over-budget leads as needs-phasing", () => {
  const { json } = handleLead({
    name: "Asha Verma", email: "asha@example.com",
    estimate: { ...goodEstimate, budgetRange: "under-2" },
  });
  assert.equal(json.qualification, "needs-phasing");
});

test("handleLead without estimate is unscoped; bad lead is 400", () => {
  assert.equal(handleLead({ name: "Asha Verma", email: "asha@example.com" }).json.qualification, "unscoped");
  const bad = handleLead({ name: "", email: "nope" });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.errors.name && bad.json.errors.email);
});

test("leads handler rejects non-POST and accepts POST", () => {
  const res405 = mockRes();
  leadsHandler({ method: "GET" }, res405);
  assert.equal(res405.statusCode, 405);

  const res = mockRes();
  leadsHandler({ method: "POST", body: { name: "Asha Verma", email: "asha@example.com" } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.ok, true);
});
