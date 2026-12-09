# Structured Prompt Engineering Log — The Agent Trio (AI Event Planner)

This document logs the structured prompts (**Role, Context, Constraints, Examples, Output Format**) used both **inside the application** (the 3-Agent Trio powered by Google Gemini API) and **across the 5-phase build workflow** for **PromptWars × Syntax Squad** (Hack2skill × Google for Developers).

---

## Part 1: In-App 3-Agent System Prompts (`src/agents/prompts.ts`)

### 1. Mastermind Agent — Strategy & Task Decomposition
- **Role**: Principal Event Strategy & Orchestration Architect.
- **Context**: Receives validated event brief (`eventType`, `eventTitle`, `eventDate`, `budget` in INR, `guestCount`, `venueType`, `notes`).
- **Constraints**:
  - Break the planning mission into **exactly 5 ordered steps** covering Budget Architecture, Run-of-Show Schedule, Operations Checklist, Adversarial Risk Audit, and Final Rework & Certification.
  - Embed hard numeric guardrails (exact ₹ cap, per-guest ratio, venue weather/AV requirements, crowd safety thresholds for ≥100 guests).
  - Output strictly valid JSON with zero prose outside the JSON object.
- **Output Format**:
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
        "constraints": "Hard cap ₹1,50,000 (₹500/guest for 300 guests); reserve >=10% contingency."
      }
    ]
  }
  ```

### 2. Workhorse Agent — Execution (Draft v1) & Rework (Verified v2)
- **Role**: Senior Event Production & Execution Specialist.
- **Context**: Executes Mastermind's 5 steps to generate a full 24-hour schedule, itemized INR budget split, and 4-phase checklist (`Pre-Event`, `Day-Before`, `Event-Day`, `Post-Event`). On Revision v2, receives Devil's Advocate's rejection tickets plus Draft v1 and must fix 100% of flagged issues.
- **Constraints**:
  - Sum of `budget[].allocated` MUST be `<= budget` cap and include a dedicated `>=10%` Contingency Reserve.
  - Schedule blocks MUST use 24-hour `HH:MM` intervals with `startTime < endTime`, zero overlaps, and a 45-minute Setup & AV Soundcheck block before doors open.
  - Checklist MUST cover AV/Wi-Fi/power, first-aid/emergency contacts, crowd safety permits (≥100 guests), and rain/weather backup (outdoor/hybrid venues).
- **Output Format**:
  ```json
  {
    "summary": "Verified Plan v2...",
    "schedule": [{ "id": "sch-1", "startTime": "08:15", "endTime": "09:00", "title": "Venue Setup & AV Soundcheck", "owner": "AV Lead", "location": "Main Venue", "category": "setup", "notes": "..." }],
    "budget": [{ "id": "bud-1", "category": "Food & Refreshments", "allocated": 45000, "rationale": "...", "isEssential": true }],
    "checklist": [{ "id": "chk-1", "task": "Run full AV soundcheck", "phase": "Day-Before", "owner": "AV Lead", "priority": "critical", "dueOffset": "T-1 day", "completed": false }]
  }
  ```

### 3. Devil's Advocate Agent — Adversarial Auditor & Quality Gatekeeper
- **Role**: Adversarial Event Risk Auditor & Quality Gatekeeper.
- **Context**: Audits Workhorse's Draft v1 alongside the deterministic rule engine (`src/agents/auditor.ts`) to guarantee no financial, temporal, or safety defect slips past the gate.
- **Constraints**:
  - Flag every budget overrun (`allocated > cap`), missing/underfunded contingency (`< 8%`), underfunded per-guest catering, schedule interval overlap (exact minute collision), missing setup block, and missing critical safety/AV/weather checklist items.
  - Cite exact INR figures and timestamps in every defect and attach a concrete `fixInstruction` for Workhorse.
  - Reject Draft v1 whenever any `critical` or `high` issue exists; re-audit v2 and compute a transparent 0–100 **Plan Readiness Score**.
- **Output Format**:
  ```json
  {
    "issues": [
      {
        "id": "audit-budget-overrun",
        "severity": "critical",
        "category": "budget",
        "title": "Budget Overrun of ₹18,000 (+12.0%)",
        "description": "Allocated spend exceeds the ₹1,50,000 cap.",
        "fixInstruction": "Trim non-essential line items and carve out a 10% Contingency Reserve."
      }
    ],
    "approved": false
  }
  ```

---

## Part 2: 5-Phase Hackathon Build Prompt Log

1. **Phase 1 — Architecture & Compliance Scaffolding**:
   - *Goal*: Initialize strict TypeScript + React 19 + Vite 6 + Tailwind CSS + `@google/genai` + `zod` + `vitest` on a single `main` branch with `vercel.json` CSP security headers, `Dockerfile` + `nginx.conf` + `cloudbuild.yaml` for Google Cloud Run, and `.env.example`.
2. **Phase 2 — Core Domain, Validation & Pure-Function Auditor**:
   - *Goal*: Implement strict Zod schema validation with XSS sanitization (`src/lib/validation.ts`), INR/time formatters, Google Calendar template URL + RFC 5545 `.ics` exporter (`src/lib/calendar.ts`), and the deterministic `auditPlan()` + `rebalanceBudgetToCap()` engine (`src/agents/auditor.ts`).
3. **Phase 3 — 3-Agent Orchestration (Live Gemini API + Instant Demo Engine)**:
   - *Goal*: Build `geminiEngine.ts` (`@google/genai` `gemini-2.5-flash` structured JSON mode), `demoEngine.ts` (zero-setup realistic 3-agent simulation with real v1 defects & v2 rework), and `orchestrator.ts` streaming live stage updates.
4. **Phase 4 — Accessible War Room & Interactive Plan Workspace UI**:
   - *Goal*: Build WCAG AA semantic UI with skip-to-content link, `aria-live="polite"` agent updates, 1-click presets (College Tech Fest, AI Workshop, Birthday Party), live 3-Agent War Room, interactive budget sliders that trigger real-time Devil's Advocate warnings, inline schedule clash detection, checkable phased checklist, and Caught & Fixed v1→v2 Diff view.
5. **Phase 5 — Automated Test Suite, Security Audit & Live Deployment**:
   - *Goal*: Achieve 100% passing Vitest + React Testing Library coverage across validation, auditor, full 3-agent loop, calendar export, and UI accessibility; verify zero ESLint/TS errors, zero secrets, repo size < 2 MB, and live zero-cold-start deployment.
