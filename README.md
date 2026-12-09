# The Agent Trio — AI Event Planner

> **Live Demo**: https://agent-trio-event-planner-eta.vercel.app  
> **GitHub Repo**: https://github.com/PRAVIN-952006/agent-trio-event-planner  
> **Structured Prompt Engineering Log**: [`PROMPTS.md`](./PROMPTS.md)  
> **Hackathon**: PromptWars × Syntax Squad (Hack2skill × Google for Developers)  
> **Problem Statement**: *The Agent Trio (AI Event Planner)*

An interactive, **self-correcting multi-agent AI Event Planner** where **Mastermind**, **Workhorse**, and **Devil's Advocate** collaborate—through a real **rejection and rework loop**—to transform an event type, date, ₹ budget, and guest count into a verified **Schedule**, **Budget Split**, and **Checklist**.

## Live Product Showcase

### 1. Zod-Validated Event Brief & 1-Click Scenarios
![The Agent Trio — Event Brief & Instant Scenarios](docs/event-brief.jpg)

### 2. Live 3-Agent War Room (Draft v1 Rejected at 20/100 → Rework → Approved at 98/100)
![The Agent Trio — Live 3-Agent War Room & Rework Transcript](docs/war-room-rework.jpg)

### 3. Verified Event Plan Workspace (Zero-Clash Schedule, Budget Split, Checklist, Diff & Exports)
![The Agent Trio — Verified Event Plan Workspace](docs/verified-workspace.jpg)

---

## 60-Second Live Walkthrough (For Judges)

1. **Watch the Real Rejection → Rework Loop**: Open [the live app](https://agent-trio-event-planner-eta.vercel.app), pick any preset (or test an extreme brief like `₹5,000` for `500 guests`), and click **Run Agent Trio**. Watch **Mastermind** decompose 5 constrained steps, **Workhorse** produce Draft v1, **Devil's Advocate** reject Draft v1 with exact ₹ overruns and minute-level clashes, and **Workhorse** ship **Verified Plan v2 (Readiness: 98/100)**.
2. **Inspect the Caught & Fixed Diff**: Open the **Caught & Fixed Diff** tab to verify before-vs-after totals (100% cap compliance, 10% contingency reserve, zero overlaps, and full operational safeguards).
3. **Trigger Live Devil's Advocate Guardrails**: In **Budget Split**, drag any category slider over your budget cap—or overlap two blocks in **Schedule**—to watch Devil's Advocate catch the defect in real time with 1-click **Auto-Rebalance to Cap** and **Restore Verified v2**.
4. **Inspect Prompts, Live Gemini & Exports**: Click **Agent Prompts** in the header (or read [`PROMPTS.md`](./PROMPTS.md)) to review the structured system prompts for all three agents, optionally plug in a memory-only **Gemini API Key** (`gemini-2.5-flash`), and export via **Google Calendar**, RFC 5545 **`.ics`**, **Markdown**, **JSON**, or **Print / PDF**.

---

## Chosen Vertical

**Multi-Agent Event Operations & Budget Governance (College Fests, Workshops, Corporate Offsites, Weddings, Birthday Parties, and Community Drives).**

Single-shot AI planners routinely hallucinate overlapping timings, exceed hard budget caps, forget contingency reserves, or omit venue/crowd-safety permits. This vertical solves that reliability gap with adversarial self-correction before the organizer ever commits to vendors.

---

## System Architecture

```mermaid
flowchart LR
    U["User Brief (Type, Date, Budget, Guests)"] --> V["Zod Validation & XSS Sanitization"]
    V --> C{"LRU Plan Cache"}
    C -->|Hit| UI["Verified Plan Workspace"]
    C -->|Miss| M["1. Mastermind Agent (5 Steps)"]
    M --> W1["2. Workhorse Agent (Draft v1)"]
    W1 --> DA1["3. Devil's Advocate Audit (Hybrid LLM + Pure Math)"]
    DA1 -->|Rejects Flaws & Tickets| W2["4. Workhorse Rework (Verified v2)"]
    W2 --> DA2["5. Devil's Advocate Re-Verify (Readiness Score)"]
    DA2 --> UI
    UI --> GC["Google Calendar + RFC 5545 .ics"]
    UI --> EX["Markdown / JSON / Print PDF"]
    M -.->|"Lazy-loaded @google/genai (gemini-2.5-flash)"| G["Google Gemini API"]
    W1 -.-> G
    DA1 -.-> G
    W2 -.-> G
```

---

## Approach & Logic

Instead of trusting a single LLM pass, the application implements a **5-stage adversarial orchestration pipeline** (`src/agents/orchestrator.ts`) combining **Google Gemini API (`@google/genai`, `gemini-2.5-flash`)** with a **pure-function deterministic audit engine** (`src/agents/auditor.ts`):

1. **Strict Input & Output Guardrails (`src/lib/validation.ts`)**: All user inputs and external LLM JSON responses are validated with Zod schemas and stripped of HTML tags and control characters.
2. **Resilient Google Gemini Integration (`src/agents/geminiEngine.ts`)**: Uses `@google/genai` with agent-specific `systemInstruction`, strict JSON output (`responseMimeType: 'application/json'`), 25s request timeouts, and exponential-backoff retries on transient 429/5xx/network errors (with automatic fallback to the deterministic engine if offline or rate-limited).
3. **Modular Adaptive Domain Engine (`src/agents/demoEngine.ts` + `src/agents/demo/`)**: Cleanly decomposed into `archetypes.ts`, `templates.ts`, and `reworker.ts` supporting 6 event archetypes (`fest`, `workshop`, `wedding`, `corporate`, `birthday`, `community`), natural-language requirement parsing (`2-hour`, `half-day`, `vegetarian/vegan`, `live stream`), and extreme budget-to-guest ratios (e.g., ₹5,000 for 500 guests or ₹1,000 micro-events), paired with bounded 20-entry LRU memoization (`src/agents/cache.ts`) and diff attribution (`src/agents/diff.ts`).
4. **Deterministic + LLM Hybrid Auditing (`src/agents/auditor.ts`)**: Even if an LLM misses a subtle arithmetic error, the deterministic Devil's Advocate mathematically enforces:
   - Exact INR cap compliance (`sum(budget) <= cap`)
   - Mandatory `>= 8–10%` Contingency Reserve
   - Per-guest catering & ultra-tight feasibility checks (`< ₹80/guest` triggers in-kind sponsor/BYO hydration mitigation)
   - 24-hour minute-interval overlap detection (`startTime < endTime <= 23:55`, zero midnight wrap bugs)
   - Mandatory Pre-Event Setup & AV Soundcheck block
   - Scale- and venue-specific operational safeguards (crowd marshals & permits for `>= 100` guests, weather/rain canopies for `outdoor`/`hybrid`, first-aid & AV checks)

---

## How the Solution Works

1. **Mastermind** (*Task Decomposition Lead*): Breaks the validated event brief into 5 ordered, numerically constrained work packages assigned to Workhorse and Devil's Advocate.
2. **Workhorse (Draft v1)** (*Execution Specialist*): Generates an initial run-of-show schedule, itemized ₹ budget split, and 4-phase checklist (`Pre-Event`, `Day-Before`, `Event-Day`, `Post-Event`).
3. **Devil's Advocate (Audit & Rejection)** (*Adversarial Risk Auditor*): Stress-tests Draft v1, flags exact INR overruns, minute-level schedule clashes, feasibility risks, and missing safety items, and **rejects Draft v1** with actionable revision tickets.
4. **Workhorse (Revision v2)** (*Rework Specialist*): Applies 100% of Devil's Advocate's tickets to produce **Verified Plan v2** (exact cap rebalance + 10% contingency, zero overlaps, setup block, and full operational safeguards).
5. **Devil's Advocate (Final Sign-Off)** (*Quality Gatekeeper*): Re-audits v2, verifies zero blocking defects remain, awards a transparent **Plan Readiness Score (0–100)**, and renders the **Caught & Fixed Diff** trail.
6. **Live Post-Plan Guardrails**: Dragging any budget slider past the cap or editing schedule times into a clash triggers an immediate **Devil's Advocate Live Warning** with 1-click **Auto-Rebalance to Cap** or **Restore Verified v2**.

---

## Stress-Tested Real-World Scenarios

| Scenario | What Breaks Naive Planners | How The Agent Trio Handles It |
| --- | --- | --- |
| **Extreme Micro-Budget** (`₹5,000` / `500 guests`) | Allocates impossible ₹10/head catering or exceeds cap | Flags `< ₹80/guest` feasibility risk, locks 10% contingency, and injects in-kind sponsor / BYO hydration mitigation |
| **Outdoor Large Fest** (`250+ guests`, `outdoor`) | Omits crowd permits, first-aid, and rain contingency | Automatically mandates crowd marshals, municipal/campus permits, weather canopy backup, and pre-event AV soundcheck |
| **Schedule Overlap & Post-Edit Drift** | Silently exports broken overlapping calendar invites | Minute-level interval detector rejects overlaps in v1 and triggers live warnings if a user edits blocks into a clash |
| **Offline / Rate-Limited LLM** | Crashes or stalls on 429/timeout | Retries with exponential backoff (25s timeout) and seamlessly falls back to the deterministic 3-agent engine |

---

## Assumptions Made

- **Currency & Locale**: Budgets are denominated in **Indian Rupees (₹ INR)** with `en-IN` formatting (`₹1,000` to `₹5,00,00,000`) and guest counts from `5` to `50,000`.
- **Single-Day 24-Hour Schedule**: Schedule blocks operate within a single calendar day (`00:00`–`23:55` local time) to guarantee deterministic RFC 5545 `.ics` and Google Calendar exports without midnight wrap-around ambiguity.
- **Zero-Secret Client Security**: To avoid exposing API keys in client-side JavaScript bundles, the app runs out-of-the-box in **Instant Demo Mode** and supports live `gemini-2.5-flash` orchestration via a strictly **memory-only BYOK modal** (never written to `localStorage`, cookies, or git).
- **Contingency Standard**: A `10%` Contingency Reserve (audit floor `8%`) is treated as the baseline financial safety buffer for real-world vendor and AV variance.

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend & Efficiency | React 19 (`React.memo`, `useMemo`, `useCallback`, `React.lazy` modals), TypeScript (strict), Vite 6 (dynamic code-splitting for `@google/genai`), bounded LRU plan cache, O(1) clash lookup, Tailwind CSS |
| Google Services | Google Gemini API (`@google/genai` `gemini-2.5-flash` with timeout + exponential backoff), Google Calendar deep links + RFC 5545 `.ics`, Google Cloud Run (multi-stage `Dockerfile` + hardened `nginx.conf` with `/healthz` + `cloudbuild.yaml`) |
| Security & Validation | Strict Zod input + LLM output schemas, XSS/CRLF ICS/Markdown injection sanitization, secret-redacted error handling, memory-only BYOK, CSP / HSTS / COOP / `X-Frame-Options` / `X-Content-Type-Options` headers, `server_tokens off` |
| Accessibility (WCAG 2.1 AA) | Semantic HTML5 landmarks (`aria-labelledby`), skip-to-content link, `prefers-reduced-motion` support, `aria-live="polite"` War Room & export status updates, WAI-ARIA arrow-key tabs, `aria-valuenow`/`aria-valuetext` sliders, `aria-pressed` toggles, focus-trapped Escape-closable modals, `aria-invalid`/`aria-describedby` form errors, ≥ 4.5:1 contrast |
| Testing & CI | Vitest + React Testing Library + jsdom (**55 automated tests across 10 suites** covering validation, LLM schemas, Gemini retry/backoff, auditor invariants, LRU cache eviction, diff attribution, extreme-ratio orchestration, ICS/Markdown/JSON exports, formatting, ErrorBoundary recovery, and WCAG UI flows) + GitHub Actions CI (`.github/workflows/ci.yml`) |

---

## Local Setup & Verification

```bash
# 1. Install dependencies
npm install

# 2. Run the development server (Instant Demo Mode works with zero setup)
npm run dev

# 3. Run full verification suite (typecheck, lint, tests, production build)
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Cloud Deployment (Vercel & Google Cloud Run)

- **Vercel**: Pre-configured via `vercel.json` with SPA routing and strict security headers (CSP, HSTS, COOP, `X-Frame-Options: DENY`).
- **Google Cloud Run**: Pre-configured via multi-stage non-root `Dockerfile` (`nginxinc/nginx-unprivileged:1.27-alpine`, `USER 101`, `HEALTHCHECK` on `/healthz`), `.dockerignore`, `nginx.conf` (port `8080`, `/healthz` readiness probe, `server_tokens off`, gzip, and full security headers across `/` and `/assets/`), and `cloudbuild.yaml`.
