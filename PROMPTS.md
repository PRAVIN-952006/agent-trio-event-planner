# Structured Prompt Engineering Log — The Agent Trio (AI Event Planner)

This document logs the structured prompts (**Role, Context, Constraints, Input → Output Examples, Output Format, Efficiency**) used both **inside the application** (`src/agents/prompts.ts`) and **across the build workflow** for **PromptWars × Syntax Squad** (Hack2skill × Google for Developers).

---

## Part 1: In-App 3-Agent System Prompts (`src/agents/prompts.ts`)

### 1. Mastermind Agent — Strategy & Task Decomposition
- **Role**: Principal Event Strategy & Orchestration Architect.
- **Context**: Receives Zod-validated event brief (`eventType`, `eventTitle`, `eventDate`, `budget` in INR, `guestCount`, `venueType`, `notes`).
- **Constraints**:
  - Break the planning mission into **exactly 5 ordered steps** covering Budget Architecture, Run-of-Show Schedule, Operations Checklist, Adversarial Risk Audit, and Final Rework & Certification.
  - Embed hard numeric guardrails (exact ₹ cap, per-guest ratio, venue weather/AV requirements, crowd safety thresholds for `>= 100` guests, and zero-cost/sponsor mitigations when cap `< ₹80/guest`).
  - Concise constraint strings (`<= 25` words each); strictly valid JSON with zero prose outside the JSON object.
- **Example (Input → Output)**:
  - *Input*: `AI Workshop | 60 guests | ₹25,000 cap | indoor | notes: "projector + Wi-Fi"`
  - *Output*:
    ```json
    {
      "steps": [
        {
          "id": "step-1",
          "order": 1,
          "title": "Architect Budget Cap & Cost Guardrails",
          "assignedTo": "workhorse",
          "deliverable": "budget",
          "priority": "critical",
          "constraints": "Hard cap ₹25,000 (₹417/guest for 60 guests); reserve >=10% contingency."
        }
      ]
    }
    ```
- **Output Format**: `{ "steps": [{ "id", "order", "title", "assignedTo", "deliverable", "priority", "constraints" }] }`
- **Efficiency**: Single-shot `application/json` mode (`temperature: 0.3`) keeps Mastermind output compact (~350 tokens, `< 1.5s`).

### 2. Workhorse Agent — Execution (Draft v1) & Rework (Verified v2)
- **Role**: Senior Event Production & Execution Specialist.
- **Context**: Executes Mastermind's 5 steps to generate a 24-hour schedule, itemized INR budget split, and 4-phase checklist (`Pre-Event`, `Day-Before`, `Event-Day`, `Post-Event`). On Revision v2, receives Devil's Advocate's rejection tickets plus Draft v1 and must fix 100% of flagged issues.
- **Constraints**:
  - Sum of `budget[].allocated` MUST be `<= budget` cap and include a dedicated `>= 10%` Contingency Reserve.
  - Schedule blocks MUST use 24-hour `HH:MM` intervals with `startTime < endTime <= 23:55`, zero overlaps, and a pre-event Setup & AV Soundcheck block.
  - Checklist MUST cover AV/Wi-Fi/power, first-aid/emergency contacts, crowd safety permits (`>= 100` guests), and rain/weather backup (`outdoor`/`hybrid`).
- **Example (Input → Output)**:
  - *Input*: `Mastermind 5 steps + Rejection Ticket: "15 min clash between Registration (09:00–10:00) & Keynote (09:45–10:45)"`
  - *Output*:
    ```json
    {
      "summary": "Verified Plan v2: 100% within ₹1,50,000 cap (incl. 10% contingency), zero schedule clashes.",
      "schedule": [
        {
          "id": "sch-setup",
          "startTime": "08:15",
          "endTime": "09:00",
          "title": "Venue Setup & AV Soundcheck",
          "owner": "AV Lead",
          "location": "Main Venue",
          "category": "setup",
          "notes": "Test mics, projector, and Wi-Fi."
        }
      ],
      "budget": [
        { "id": "bud-contingency", "category": "Contingency Reserve (10%)", "allocated": 15000, "rationale": "Emergency vendor/AV buffer.", "isEssential": true }
      ],
      "checklist": [
        { "id": "chk-av", "task": "Run full AV soundcheck & backup Wi-Fi test", "phase": "Day-Before", "owner": "AV Lead", "priority": "critical", "dueOffset": "T-1 day", "completed": false }
      ]
    }
    ```
- **Output Format**: `{ "summary", "schedule": [...], "budget": [...], "checklist": [...] }`
- **Efficiency**: Bounded array targets (6–9 schedule blocks, 5–7 budget lines, 10–12 checklist tasks) prevent token bloat and ensure deterministic schema validation via `llmWorkhorseResponseSchema`.

### 3. Devil's Advocate Agent — Adversarial Auditor & Quality Gatekeeper
- **Role**: Adversarial Event Risk Auditor & Quality Gatekeeper.
- **Context**: Audits Workhorse's Draft v1 alongside the deterministic pure-function rule engine (`src/agents/auditor.ts`) so zero arithmetic, timing, feasibility, or safety defects can slip past the gate.
- **Constraints**:
  - Flag every budget overrun (`allocated > cap`), missing/underfunded contingency (`< 8%`), underfunded per-guest catering or ultra-tight feasibility (`< ₹80/guest`), schedule interval overlap, invalid time window (`end <= start`), missing setup block, and missing critical safety/AV/weather checklist items.
  - Cite exact INR figures and `HH:MM` timestamps in every defect and attach a concrete `fixInstruction` for Workhorse.
  - Reject Draft v1 whenever any `critical` or `high` issue exists; re-verify v2 and compute a transparent `0–100` **Plan Readiness Score**.
- **Example (Input → Output)**:
  - *Input*: `Draft v1: ₹1,68,000 spend vs ₹1,50,000 cap, ₹0 contingency, 15m schedule overlap`
  - *Output*:
    ```json
    {
      "issues": [
        {
          "id": "audit-budget-overrun",
          "severity": "critical",
          "category": "budget",
          "title": "Budget Overrun of ₹18,000 (+12.0%)",
          "description": "Allocated ₹1,68,000 exceeds strict ₹1,50,000 cap.",
          "fixInstruction": "Trim non-essential items by ₹18,000 and carve out a 10% Contingency Reserve."
        }
      ]
    }
    ```
- **Output Format**: `{ "issues": [{ "id", "severity", "category", "title", "description", "fixInstruction" }] }`
- **Efficiency**: Hybrid design offloads deterministic math (overruns, interval overlaps, contingency ratios) to pure TypeScript (<1ms, 0 tokens) while reserving LLM tokens for contextual domain risks (capped at 4 issues).

---

## Part 2: Build & Adversarial Red-Team Upgrade Log

1. **Phase 1 — Architecture & Compliance Scaffolding**: Strict TypeScript + React 19 + Vite 6 + Tailwind CSS + `@google/genai` + `zod` + `vitest` on a single `main` branch with `vercel.json` + Cloud Run `Dockerfile`/`nginx.conf`/`cloudbuild.yaml`.
2. **Phase 2 — Core Domain, Validation & Pure-Function Auditor**: Strict Zod schemas for both user inputs and LLM outputs, XSS/CRLF ICS/Markdown injection sanitization, and deterministic `auditPlan()` + `rebalanceBudgetToCap()`.
3. **Phase 3 — 3-Agent Orchestration & Dynamic Code-Splitting**: Lazy-loaded `@google/genai` (`gemini-2.5-flash` structured JSON mode with 25s timeout + Zod output validation) + 6-archetype adaptive Demo Engine with natural-language notes parsing and extreme-ratio convergence.
4. **Phase 4 — WCAG 2.1 AA War Room & Interactive Workspace**: Semantic landmarks, skip link without stray `<main>` outline, `aria-live="polite"` status, WAI-ARIA arrow-key tabs, focus-trapped Escape-closable modals, live budget slider guardrails, and Caught & Fixed v1→v2 Diff.
5. **Phase 5 — Adversarial Red-Team Audit & Verification**: Expanded automated test suite to 31 deep edge-case tests, eliminated all dead code, fixed Nginx asset security headers, added `.dockerignore`, and verified 0 lint/build errors and `< 1 MB` repo footprint.
