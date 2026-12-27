# Cynbit Website Improvement — Project Estimator & Smart Lead Qualifier

Prototype by **Shruti Yadav** (Full Stack Developer Intern assignment).
Repo: https://github.com/yadavshruti6/cynbit-website-improvement · Live URL: _to be added after deployment_ · Technical report: [`TECHNICAL_REPORT.md`](./TECHNICAL_REPORT.md)

## Problem

[cynbit.in](https://cynbit.in) presents Cynbit (Jaipur) well — AI automation, custom
software, SaaS, cloud, marketing/SEO, the BitElevate internship, testimonials and a
contact CTA. But there is **no interactive way to learn what a project might cost or how
long it might take**. A visitor must contact the team blindly, which (a) deters
budget-conscious buyers, (b) gives sales unqualified leads with no scope/budget signal,
and (c) wastes the first call on basic budget discovery.

## Solution

A faithful Cynbit-style landing section (dark premium AI theme) with an embedded
**multi-step Project Estimator & Smart Lead Qualifier**:

1. **Project type** — AI automation, custom software, SaaS MVP, mobile app, e-commerce, website + SEO
2. **Features** — auth/roles, dashboard, payments, AI chatbot, document AI, notifications, multi-tenant, reporting
3. **Integrations & company size** — CRM, ERP, WhatsApp, third-party APIs, cloud migration
4. **Timeline urgency & budget range**

It instantly returns a **transparent cost range (₹ lakh) with line-item breakdown**,
timeline in weeks, complexity score (0–100), recommended stack and team, budget-fit
guidance (including MVP-phasing advice when over budget), and next steps. The visitor can
then send the estimate with a short lead form and receives a **reference ID** immediately;
the lead arrives pre-qualified (`budget-fit` / `needs-phasing` / `budget-unknown` / `unscoped`).

## Screenshots (description)

_Add real screenshots here after deployment (`docs/screenshot-*.png`)._

- **Hero** — dark navy gradient, headline "Know your project's cost & timeline *before*
  the first call", service eyebrow line, two CTAs, three trust points.
- **Estimator, step 1** — pill progress indicator (1–4), selectable project-type cards
  with "from ₹X lakh · ~Y weeks base" hints, result panel on the right.
- **Result panel** — large ₹ range, timeline, complexity meter, green/amber budget-fit
  message, itemised breakdown table, stack, team and next steps.
- **Lead form** — two-column accessible form with inline errors and instant reference ID.
- **Mobile** — single column, result stacks below the form, large tap targets.

## Run locally

No build step, no dependencies, no CDN — works offline.

```bash
# Static site only (estimator works; /api calls need Vercel, see below)
npx serve .
# or
python3 -m http.server 8000
```

```bash
# Full stack incl. serverless API (recommended)
npx vercel dev
```

> Under a plain static server the estimator still computes locally (shared logic);
> only the lead submission needs `vercel dev`, and the UI says so honestly instead of
> faking a reference ID.

## Tests

```bash
npm test        # node --test — 20 tests, all passing
```

Covers estimator maths (ranges, urgency, breakdown reconciliation, complexity cap,
budget fit, de-duplication), validation (estimate + lead, honeypot), and both API
handlers (200/201/400/405) via importable handler functions.

## Deploy (Vercel)

1. Push this folder to a GitHub repository.
2. In [vercel.com/new](https://vercel.com/new), import the repo. Framework preset:
   **Other**; no build command; output directory: root (default).
3. Deploy. `api/*.js` are picked up automatically as serverless functions.
4. Add the live URL at the top of this README and in `TECHNICAL_REPORT.md`.

CLI alternative: `npx vercel --prod` from this folder.

## Architecture

```
index.html          Landing + estimator + lead form (semantic, accessible)
styles.css          Dark premium theme, responsive, focus-visible, reduced-motion
app.js              Browser wiring only (steps, rendering, fetch)
lib/estimator.js    SHARED pure logic: pricing, complexity, validation
api/estimate.js     POST /api/estimate  (mirrors browser logic exactly)
api/leads.js        POST /api/leads     (validate → qualify → reference ID)
tests/              node:test suites for logic + API handlers
vercel.json         clean URLs + security headers
```

The key design choice: **one shared module** (`lib/estimator.js`) imported by both the
browser and the serverless functions, so client and server estimates can never drift,
and the whole pricing model is unit-testable without a browser or a server.

## API examples

```bash
curl -X POST https://<your-deployment>/api/estimate \
  -H 'content-type: application/json' \
  -d '{"projectType":"ai-automation","features":["ai-chat"],
       "integrations":["whatsapp"],"urgency":"standard",
       "companySize":"11-50","budgetRange":"5-10"}'
```

```json
{
  "ok": true,
  "estimate": {
    "projectLabel": "AI Automation / Agent",
    "currency": "INR",
    "costRangeLakhs": { "low": 5.9, "mid": 6.9, "high": 7.9 },
    "timelineWeeks": { "low": 8, "high": 11 },
    "complexityScore": 47,
    "budgetFit": { "status": "within", "message": "Your stated budget covers the mid estimate." }
  }
}
```

```bash
curl -X POST https://<your-deployment>/api/leads \
  -H 'content-type: application/json' \
  -d '{"name":"Asha Verma","email":"asha@example.com","company":"Acme",
       "estimate":{"projectType":"ai-automation","features":["ai-chat"],
                   "integrations":["whatsapp"],"urgency":"standard","budgetRange":"5-10"}}'
# → 201 { "ok": true, "referenceId": "CYN-2026-XXXX", "qualification": "budget-fit", … }
```

Invalid input returns `400` with per-field `errors`; non-POST returns `405`.

**Demo honesty:** `/api/leads` validates and qualifies but does **not persist PII**
(the response says so). Production swap: insert into Postgres and/or POST to the CRM
webhook in `api/leads.js`, then send a confirmation email — see the roadmap in
[`TECHNICAL_REPORT.md`](./TECHNICAL_REPORT.md).

## Accessibility

Labels on every control, fieldsets/legends per step, `aria-live` result and lead status,
visible focus states, skip link, keyboard-friendly native inputs, responsive layout,
`prefers-reduced-motion` support.

## Author

Shruti Yadav — B.Tech ECE, IIIT Kota (2027) ·
GitHub: <https://github.com/yadavshruti6> ·
Portfolio: <https://yadavshruti6.github.io/shruti-yadav-portfolio-site/>

_Prototype for assignment purposes; not affiliated with or endorsed by Cynbit.
Estimates are indicative planning ranges, not quotes._
