# The Agent Trio — AI Event Planner

> **Live Demo**: https://agent-trio-event-planner-eta.vercel.app  
> **GitHub Repo**: https://github.com/PRAVIN-952006/agent-trio-event-planner  
> **Hackathon**: PromptWars × Syntax Squad (Hack2skill × Google for Developers)  
> **Problem Statement**: *The Agent Trio (AI Event Planner)*

An interactive, self-correcting multi-agent AI Event Planner where **Mastermind**, **Workhorse**, and **Devil's Advocate** collaborate—with a visible **rejection and rework loop**—to turn an event type, date, ₹ budget, and guest count into a verified **Schedule**, **Budget Split**, and **Checklist**.

---

## Why a Single AI Isn't Enough (How The Agent Trio Works)

1. **Mastermind** (*Task Decomposition Lead*): Breaks the event brief into 5 constrained, ordered work packages tailored to guest scale, budget cap, and venue format (indoor/outdoor/hybrid).
2. **Workhorse** (*Execution & Rework Specialist*): Builds **Draft v1** covering the full 24-hour run-of-show, itemized ₹ budget split, and 4-phase checklist.
3. **Devil's Advocate** (*Adversarial Risk Auditor*): Stress-tests Draft v1 using both **Google Gemini API** and a deterministic rule engine (`src/agents/auditor.ts`) to catch real defects—budget overruns, missing 10% contingency reserve, overlapping schedule intervals, missing AV soundcheck, underfunded per-guest catering, and missing safety/weather permits—and **rejects Draft v1** with exact revision tickets.
4. **Workhorse (Revision v2)**: Applies 100% of Devil's Advocate's tickets to ship **Verified Plan v2**.
5. **Devil's Advocate (Final Sign-Off)**: Re-audits v2, verifies zero blocking defects remain, and awards a transparent **Plan Readiness Score (0–100)** with an interactive **Caught & Fixed Diff** comparison.

---

## Key Features

- **1-Click Judge Scenarios**: Instant demos for **College Tech Fest (₹1,50,000 / 300 guests)**, **AI Workshop (₹25,000 / 60 guests)**, and **Birthday Party (₹40,000 / 45 guests)**, plus full custom event briefs.
- **Google Gemini API (`@google/genai`) + Zero-Setup Instant Demo Mode**: Works immediately in 1 click without requiring an API key, AND supports live `gemini-2.5-flash` structured JSON orchestration via `VITE_GEMINI_API_KEY` or the in-app memory-only **Connect Gemini Key (BYOK)** modal.
- **Interactive Budget Sliders with Live Devil's Advocate Guardrails**: Drag any category slider past your cap to trigger a real-time **Devil's Advocate Live Warning**—and click **Auto-Rebalance to Cap** to restore a 10%-contingency-protected budget in 1 click.
- **Interactive Schedule + Google Calendar Sync**: Edit session times with live overlap detection, add any session to **Google Calendar** in 1 click, or export the entire schedule as an RFC 5545 `.ics` file.
- **Phased Operational Checklist & Plan Exports**: Filter tasks across `Pre-Event`, `Day-Before`, `Event-Day`, and `Post-Event`, add custom tasks, and export the verified plan as **`.ics`**, **Markdown (`.md`)**, **JSON**, or **Print/PDF**.
- **Built-In Prompt Inspector**: Inspect the exact structured prompts (Role, Context, Constraints, JSON Schema) inside the app or in [`PROMPTS.md`](./PROMPTS.md).

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Vite 6, Tailwind CSS, Lucide Icons |
| Google Services | Google Gemini API (`@google/genai`), Google Calendar deep links + `.ics`, Google Cloud Run (`Dockerfile` + `nginx.conf` + `cloudbuild.yaml`) |
| Security & Validation | Zod schema validation + XSS sanitizer, memory-only BYOK key handling, CSP / `X-Frame-Options` / `X-Content-Type-Options` / `Referrer-Policy` headers (`vercel.json` & `nginx.conf`) |
| Accessibility (WCAG AA) | Semantic HTML5 landmarks, skip-to-content link, `aria-live="polite"` War Room announcements, full keyboard focus rings, ARIA tablist & modal dialogs |
| Testing | Vitest + React Testing Library + jsdom (15 automated tests across validation, auditor, 3-agent rework loop, calendar export, and UI accessibility) |

---

## Local Setup & Verification

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure Google Gemini API key — leave blank for Instant Demo Mode
cp .env.example .env

# 3. Run the development server
npm run dev

# 4. Run full verification suite (tests, lint, production build)
npm test
npm run lint
npm run build
```

---

## Cloud Deployment (Vercel & Google Cloud Run)

- **Vercel**: Pre-configured via `vercel.json` with SPA routing and strict security headers.
- **Google Cloud Run**: Pre-configured via multi-stage `Dockerfile`, `nginx.conf` (port `8080`, gzip + CSP headers), and `cloudbuild.yaml`.
