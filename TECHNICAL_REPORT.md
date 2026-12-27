# Technical Report — Cynbit Website Improvement

**Candidate:** Shruti Yadav · **Role:** Full Stack Developer Intern ·
**Assignment:** Analyse [cynbit.in](https://cynbit.in) and implement one meaningful improvement ·
**Deadline:** 28 Dec, 9:00 AM IST ·
**Repo:** https://github.com/yadavshruti6/cynbit-website-improvement · **Live URL:** _to be added after deployment_

## 1. Problem statement (from site analysis)

Cynbit is a Jaipur-based company offering AI automation, custom software, SaaS,
cloud services and marketing/SEO, with the BitElevate internship programme,
testimonials for social proof, and contact CTAs.

**Gap found:** the site is entirely *descriptive*. A prospective client can read what
Cynbit does and that past clients were happy, but cannot answer the two questions every
buyer has first — **"roughly what will this cost?"** and **"how long will it take?"** —
without contacting the team blindly. Consequences:

- **Visitor friction:** budget-conscious buyers bounce rather than risk an awkward
  sales conversation with no anchor price.
- **Unqualified leads:** the contact form captures intent but no scope, budget or
  timeline signal, so sales triage is manual and slow.
- **Wasted first calls:** discovery time goes to basic budget alignment instead of
  solution design.

## 2. Solution implemented

**Project Estimator & Smart Lead Qualifier**, embedded in a faithful Cynbit-style
landing section (dark premium AI theme, their service lines in hero/cards):

- 4-step estimator (project type → features → integrations/company size →
  urgency/budget) with per-step validation and a progress indicator.
- Instant result: transparent **cost range in ₹ lakh with line-item breakdown**,
  timeline weeks, complexity score, recommended stack/team, budget-fit verdict
  (with MVP-phasing advice when the estimate exceeds the stated budget), next steps.
- Lead form (name, email, optional phone, company, message) that submits the estimate
  with the lead and returns a **reference ID** plus a sales **qualification tag**
  (`budget-fit` / `needs-phasing` / `budget-unknown` / `unscoped`).
- Serverless APIs mirroring the UI logic for CRM/bot reuse.

## 3. Stack choices (and why)

| Choice | Reason |
|---|---|
| Vanilla HTML/CSS/JS, no build step | Zero-dependency, instant deploy, works offline, nothing to break; right-sized for a landing-section prototype |
| ES modules | One shared logic module imported by browser **and** server |
| Vercel serverless `api/` functions | Free tier, zero server ops, same platform as the static site |
| `node:test` | Built into Node ≥18 — tests with no test-framework dependency |
| No CDN / external assets | No third-party failure or tracking; fast on slow connections |

A framework (React/Next.js) was deliberately not used: the interaction is a bounded
form + result panel, and vanilla keeps the prototype auditable end-to-end. The shared
`lib/estimator.js` would port unchanged into a Next.js app later.

## 4. Implementation highlights

- **Single source of truth:** `lib/estimator.js` holds the pricing model
  (6 project types, 8 features, 5 integrations, 4 urgency multipliers), complexity
  scoring, budget-fit logic and all validation. `app.js` (browser) and
  `api/estimate.js` / `api/leads.js` (server) import it verbatim — client and server
  estimates cannot drift, and the server re-validates everything (never trust client).
- **Transparent pricing:** every rupee traces to a breakdown line; a ±15% range is
  shown instead of false-precision single numbers; urgency appears as its own
  adjustment line. A unit test asserts breakdown lines reconcile to the mid estimate.
- **Validation & abuse resistance:** field-level errors (`400` with `errors` map),
  non-POST `405`, email/phone format checks, length caps, unknown-option rejection,
  duplicate-feature de-duplication, and a honeypot field for bots.
- **Honest demo behaviour:** `/api/leads` validates, qualifies and returns a reference
  ID but **does not persist PII** — and says so in the response. The UI never fakes a
  reference ID if the API is unreachable.
- **Accessibility:** semantic landmarks, labels, fieldsets/legends, `aria-live`
  result/status, visible focus, skip link, keyboard-friendly native inputs,
  responsive single-column mobile layout, `prefers-reduced-motion`.

## 5. Results

- **Tests: 20/20 passing** (`npm test`, `node --test`), covering estimator maths
  (ranges, urgency, reconciliation, complexity cap, budget fit, de-duplication),
  validation (including honeypot), and both API handlers (200/201/400/405).
- Example: AI automation + AI chatbot + WhatsApp integration, standard timeline →
  **₹5.9–7.9 lakh, 8–11 weeks, complexity 47/100**, budget-fit against ₹5–10 lakh.
- Fully static + 2 serverless functions: deployable to Vercel free tier with no
  build configuration.

## 6. Before / after (conversion rationale)

| | Before (cynbit.in today) | After (this prototype) |
|---|---|---|
| Visitor | Reads services/testimonials → blind contact or bounce | Gets cost/timeline clarity in <1 minute, no email required |
| Lead quality | Name + message only | Scope, features, integrations, budget fit, complexity attached |
| Sales triage | Manual read of every enquiry | Qualification tag enables instant prioritisation |
| First call | Budget discovery | Solution/proposal discussion, anchored by shared range |
| Trust signal | Testimonials | Testimonials **plus** transparent itemised pricing logic |

This is a rationale, not a measured claim — real lift would be proven by the A/B test
in the roadmap below.

## 7. Production roadmap

1. **Persistence:** insert leads into Postgres (e.g. Neon/Supabase) in `api/leads.js`;
   keep the reference ID as the primary key shown to the user.
2. **CRM webhook:** POST qualified leads to HubSpot/Zoho with the estimate payload;
   route `needs-phasing` leads to an MVP-proposal template.
3. **Confirmation email** to the lead (reference ID + estimate summary) and Slack/
   WhatsApp alert to sales for `budget-fit` leads.
4. **Analytics:** funnel events (estimator start, step completion, result view, lead
   submit) to find drop-off steps; track estimate→call conversion.
5. **A/B test:** estimator section vs. current contact CTA on the homepage;
   primary metric = qualified leads per 1,000 sessions.
6. **Pricing calibration:** replace indicative rates with Cynbit's actual rate card
   and historical project data; review quarterly.
7. **Hardening:** rate limiting / Turnstile on `/api/leads`, CORS policy, error
   monitoring, privacy notice + consent checkbox before storing PII.

## 8. Limitations (honest)

- Pricing figures are **indicative planning ranges** modelled on typical India agency
  delivery, not Cynbit's real rate card — they must be calibrated before production use.
- Leads are **not stored** in this prototype (by design, to avoid holding PII in a
  demo); persistence/CRM/email are roadmap items above.
- No authentication, admin dashboard, or analytics yet.
- Estimator covers common project shapes; unusual scope (hardware, compliance-heavy
  domains) still needs human discovery — the UI disclaimer states this.
- Screenshots in the README are described, to be captured from the live deployment.

## 9. How to run / deploy

See [`README.md`](./README.md): `npx vercel dev` locally (static-only via
`npx serve .`), `npm test` for tests, import the GitHub repo into Vercel
(framework: Other, no build command) to deploy.
