# Vendor-Agnostic Agent Swarm Operating Protocol

A role-first, vendor-blind operating system for multi-agent software development. Agents collaborate strictly through a shared task board and repository state—never by company, model brand, vendor, or account details—while natively understanding how to hand off work to **Antigravity (`IMPLEMENTER`)**.

> **Design Rule:** Every agent knows only four things about itself and its peers: **Seat/Role**, **Task**, **Scope Boundaries**, and **Handoff Contract**.

---

## 1. Vision & Core Principles

Modern projects routinely mix multiple autonomous agents and human contributors across free and constrained tiers. Tightly coupling workflows to specific tools, brands, or giant chat histories causes context bloat, duplicate edits, stale snapshots, and wasted quota.

This protocol replaces ad-hoc prompting with six invariants:

| Principle | Rule |
| :--- | :--- |
| **Role- & Vendor-Agnostic Identity** | Refer to seats strictly by role (`ARCHITECT`, `SPEC_WRITER`, `IMPLEMENTER (Antigravity)`, `READ_ONLY_REVIEWER`, `EVAL_DOCS`, `STANDBY_SPECIALIST`, `OWNER`). Never encode vendor names, model versions, or account details inside task rules or handoffs. |
| **Pull-Queue Self-Assignment** | Agents pull **one** unassigned `To Do` row matching their seat from the shared board instead of waiting for long custom prompts. |
| **Zero Context Bloat** | Agents read only their claimed task row, its linked ADR/evidence, and `docs/STATE.md` (<=40 lines). Never dump full chat logs or whole repositories into a prompt. |
| **Single-Writer File Locking** | Exactly **one** writer may modify a given file at a time. All other roles remain read-only or edit disjoint files on separate branches/worktrees. |
| **Free-Tier Token Efficiency** | Narrow tasks, compact acks (4 lines), structured handoff logs, and clean stops after one task prevent quota burn and mid-task truncation. |
| **Antigravity-Native Coordination** | Every role formats technical handoffs so `IMPLEMENTER (Antigravity)` can execute immediately: file-scoped specs, exact acceptance criteria, verification commands, and zero vague prose. |

---

## 2. System Architecture (3-Layer Source of Truth)

No agent relies on memory or stale pasted snapshots. State lives in three clean, non-overlapping layers:

```mermaid
flowchart TD
    L2["Layer 2: Shared Task Hub / Notion DB\n(Tasks & Findings, ADRs, Handoff Log,\nRole & Quota Roster, Sources Index)"]
    L1["Layer 1: Git Repository\n(AGENTS.md / CLAUDE.md,\ndocs/STATE.md <=40 lines, docs/DECISIONS.md)"]
    L3["Layer 3: Read-Only Verification\n(GitHub diffs / PRs +\ncompact .gemini-reviews/ summaries)"]

    L2 -->|"Claim 1 row + linked ADR"| L1
    L1 -->|"Commit clean changes + update STATE.md"| L3
    L3 -->|"Log findings & verification status"| L2
```

### Layer 1 — Git Repository (Canonical Code & Compact Context)
- `AGENTS.md` / `CLAUDE.md` — Project-wide rules, non-negotiable guardrails, build/test commands, and role boundaries.
- `docs/STATE.md` (**<=40 lines**) — Current milestone, active branch, locked files, last verified commit, and immediate next action. Updated after every completed task.
- `docs/DECISIONS.md` — Concise architectural decisions and trade-offs that code alone cannot show.

### Layer 2 — Shared Task Hub / Notion DB (Live Pull-Queue)
- **`Tasks & Findings`** — Single pull-queue with `ID`, `Title`, `Status` (`To Do` | `In Progress` | `Blocked` | `Review` | `Done`), `Seat`, `Owner`, `Target Files`, `Linked ADR`, `Verification Cmd`, and `Notes`.
- **`ADRs`** — Architectural Decision Records linked directly from task rows so agents read only the relevant decision.
- **`Handoff Log`** — Append-only table recording `Timestamp`, `From Seat`, `To Seat`, `Task ID`, `Commit/PR`, `Outcome`, and `Next Action`.
- **`Role & Quota Roster`** — Seat availability and rough capacity (`Green` / `Yellow ~80%` / `Red`) without exposing account emails or billing details.
- **`Sources Index`** — Canonical links to specs, API docs, legal disclaimers, and reference datasets.

### Layer 3 — Read-Only Diff & Review Layer
- **GitHub diff / PR monitoring** — Reviewers inspect live `git diff` / PR commits directly instead of trusting summaries or stale screenshots.
- **Compact `.gemini-reviews/` summaries** — Gitignored local review artifacts (`codebase-analysis.md`, `latest-review.md`, `latest-verify.md`) storing severity-grouped findings with exact `path:line` evidence so follow-up fixes stay surgical.

---

## 3. Standard Seat / Role Matrix (Vendor-Blind)

Every seat is defined strictly by **responsibility**, **allowed scope**, **forbidden actions**, and **handoff target**.

| Seat / Role | Responsibility | Allowed Scope | Forbidden Actions | Primary Handoff Target |
| :--- | :--- | :--- | :--- | :--- |
| **`ARCHITECT`** | System boundaries, data contracts, risk analysis, phase gates, and ADR authoring. | `docs/DECISIONS.md`, `ADRs`, `Tasks & Findings` scoping, read-only repo inspection. | Editing application source code concurrently with `IMPLEMENTER`; skipping human approval on breaking changes. | `SPEC_WRITER` or `IMPLEMENTER (Antigravity)` |
| **`SPEC_WRITER`** | Convert approved ADRs into crisp, file-scoped implementation packets with exact acceptance criteria and verification commands. | Task rows, `docs/` specs, acceptance checklists, read-only repo inspection. | Vague prose specs; editing production source code; inventing unapproved scope. | `IMPLEMENTER (Antigravity)` |
| **`IMPLEMENTER (Antigravity)`** | Primary builder: feature code, bug fixes, input validation, error handling, minimal diffs, tests, build checks, and clean commits. | Explicitly assigned `Target Files` in the claimed task, test files, `docs/STATE.md` update on completion. | Touching secrets, unapproved dependencies, or files outside the task packet; skipping verification commands; marking incomplete work `Done`. | `READ_ONLY_REVIEWER` (then `OWNER` at phase gate) |
| **`READ_ONLY_REVIEWER`** | Independent inspection of actual code and diffs (`main...HEAD` or PR) for logic bugs, edge cases, security issues, and test gaps. | **Read-only** repo access + writing compact reports to `.gemini-reviews/` and posting findings rows to `Tasks & Findings`. | Editing, creating, or deleting tracked project files; trusting implementer summaries without reading the diff. | `IMPLEMENTER (Antigravity)` (fixes) or `OWNER` (clean pass) |
| **`EVAL_DOCS`** | Verify acceptance criteria, test coverage, legal disclaimers, synthetic-data compliance, and concise release/handover docs. | Test reports, `docs/` (excluding locked active files), `EVAL` rows, `Sources Index`. | Modifying core business logic; fabricating test evidence; removing required disclaimers or `UNVERIFIED` markers. | `OWNER` or `IMPLEMENTER (Antigravity)` (doc fixes) |
| **`STANDBY_SPECIALIST`** | Burst support for narrowly scoped tasks (e.g., deep debugging, isolated test suite, schema audit, UI polish) when pulled from the queue. | Only the exact file(s) or read-only question specified in the claimed task row. | Freelancing outside the row; editing Antigravity's active files; running destructive Git commands. | Seat named in the task's `Handoff To` field |
| **`OWNER`** | Human decision authority: product direction, phase-gate sign-off, manual usability testing, cost approval, and production release. | Full authority; approves ADRs, merges milestones, overrides priority, resolves blockers. | None (human authority). | Dispatches next `To Do` phase to the board |

### How Every Role Speaks to Antigravity (`IMPLEMENTER`)

To keep `IMPLEMENTER (Antigravity)` fast, accurate, and deterministic, **every** upstream and peer seat must follow five communication rules:

1. **File-scoped specs:** List exact relative file paths to create or modify (and explicitly list files **not** to touch).
2. **Exact acceptance criteria:** State measurable, binary pass/fail outcomes—not goals like "make it cleaner" or "improve UX."
3. **Verification commands:** Provide the exact shell command(s) Antigravity must run before closing (e.g., unit tests, typecheck, build).
4. **No vague instructions:** Reference exact symbol names, types, ADR IDs, or `path:line` review findings. If a decision is still open, route it to `ARCHITECT` or `OWNER` first.
5. **No concurrent edits:** Never modify files currently locked by Antigravity's `In Progress` task. Check `git status` and the task board's `Target Files` column before writing anything.

---

## 4. Universal Self-Onboarding & Pull-Queue Protocol (Free-Tier Ready)

Any agent joining mid-project runs the same 7-step loop—no long onboarding prompt required.

```mermaid
flowchart LR
    S1["1. Claim 1\nTo Do Row"] --> S2["2. Read Row +\nLinked ADR Only"]
    S2 --> S3["3. Emit\n4-Line Ack"]
    S3 --> S4["4. Execute\n1 Narrow Task"]
    S4 --> S5["5. Verify &\nDeliver"]
    S5 --> S6["6. Log 1\nHandoff Row"]
    S6 --> S7["7. Stop or\n80% Handoff"]
```

1. **Claim 1 `To Do` Task**
   - Filter `Tasks & Findings` for `Status = To Do` matching your seat (highest priority first).
   - Immediately update that single row: `Status -> In Progress`, `Owner -> My Role`.
   - Do **not** claim two tasks at once.
2. **Read Only What You Need**
   - Read: (a) that single task row, (b) its linked ADR / evidence / review finding, and (c) `docs/STATE.md` (<=40 lines).
   - Run `git status` before touching any file. Do **not** scan unrelated directories or full chat histories.
3. **Emit the 4-Line Ack**
   - Post the compact claim acknowledgment (Template 5b below) so the board knows which files are locked.
4. **Execute 1 Narrow Task**
   - Stay strictly within `Target Files` and the task's acceptance criteria.
   - If you hit an unapproved scope change or missing decision, mark the row `Blocked`, log why, and stop.
5. **Verify & Deliver**
   - Run the specified verification command(s). Capture actual pass/fail output—never assume a pass.
   - Update `docs/STATE.md` if repository state changed. Commit cleanly when instructed by the project's Git rules.
6. **Log 1 Handoff Row**
   - Update task `Status` (`Review` or `Done`) and append **one** row to `Handoff Log` naming the next seat, commit/PR reference, verification evidence, and exact next action.
7. **Stop (or Trigger 80%-Quota Emergency Handoff)**
   - End cleanly after completing your single task. Do not self-start another loop unless explicitly dispatched.
   - If remaining context or usage approaches **~80% consumed**, stop new edits immediately, leave the working tree safe, update `docs/STATE.md`, and emit Template 5d so another seat can resume in one step.

---

## 5. Standard Message & Handoff Formats

Copy-paste these templates verbatim. Keep them tight.

### (a) 1-Line "Check the Board" Dispatch Prompt

```text
Act as <SEAT>. Check the shared task board, claim 1 To Do row for <SEAT>, read only that row + its linked ADR + docs/STATE.md, execute per AGENT_SWARM_PROTOCOL.md, verify, log 1 Handoff row, and stop.
```

### (b) 4-Line Recruitment / Claim Ack

```text
CLAIM: <TASK-ID> — <Short title> (<Status: In Progress>)
SEAT: <ROLE> | LOCKED FILES: <path1, path2 | READ-ONLY>
INPUTS READ: <ADR-ID / finding ID / docs/STATE.md>
DONE WHEN: <1-sentence binary acceptance check + verification cmd>
```

### (c) Spec-to-Antigravity Implementation Packet

```markdown
### Implementation Packet: <TASK-ID> — <Title>
- **Owner:** IMPLEMENTER (Antigravity)
- **Branch / Base:** <branch-name> (from `<base>`)
- **Linked ADR / Evidence:** <ADR-ID or path:line finding>
- **Target Files (Allowed to Edit):**
  - `<exact/path/file1.ts>` — <specific change>
  - `<exact/path/file2.test.ts>` — <specific test>
- **Do NOT Touch:** <files, configs, secrets, or locked modules>
- **Acceptance Criteria (pass/fail):**
  1. <Measurable condition 1>
  2. <Measurable condition 2>
- **Verification Commands:**
  - `<exact test command>`
  - `<exact typecheck/build command>`
- **Handoff On Finish:** Move `<TASK-ID>` to `Review`, update `docs/STATE.md`, log Handoff row to `READ_ONLY_REVIEWER`.
```

### (d) 80%-Quota Emergency Handoff Block

```markdown
### EMERGENCY HANDOFF (Quota ~80%) — <TASK-ID>
- **From Seat:** <ROLE> -> **To Seat:** <NEXT_ROLE | STANDBY_SPECIALIST>
- **Git State:** branch `<name>`, last commit `<hash>`, uncommitted files: `<list or none>`
- **Completed:** <1–3 exact bullets of verified work>
- **Remaining:** <1–3 exact bullets needed to finish>
- **Exact Resume Step:** <Single concrete command or file:line edit to run first>
- **Blockers / Warnings:** <Any failing test, assumption, or `none`>
```

### (e) `docs/STATE.md` Card (<=40 Lines)

```markdown
# Project State
- **Phase / Milestone:** <e.g., Phase 2 — Core Engine>
- **Active Branch:** `<branch-name>`
- **Last Verified Commit:** `<short-sha>` — <summary>
- **Last Check Run:** `<cmd>` -> `PASS | FAIL` (<date>)

## Locked / Active Files
- `<TASK-ID>` (`<SEAT>`): `<path1>`, `<path2>`

## Completed This Milestone
- `<TASK-ID>`: <1-line verified outcome>

## Open Blockers / Risks
- <1-line blocker or `None`>

## Immediate Next Action
- `<NEXT_SEAT>`: <1-line task reference>
```

---

## 6. Non-Negotiable Safety & Guardrail Contract

These rules apply to **every seat, every repo, and every task** with zero exceptions:

1. **Zero secrets:** Never read, print, commit, paste into prompts, or expose `.env*`, service-account JSONs (e.g., `*firebase-adminsdk*.json`), API keys, or private tokens. Keep secret-backed calls strictly server-side.
2. **Synthetic data only:** Use synthetic demo records for tests, fixtures, screenshots, and examples. Never put real personal, financial, or customer PII into prompts or repos.
3. **Deterministic code over LLM math:** Monetary, tax, interest, date, and scoring calculations must execute in pure, deterministic, unit-tested code—never inside an LLM prompt.
4. **Confirm gate:** AI-extracted or AI-drafted outputs must land as `unconfirmed` drafts. Use explicit placeholders filled by deterministic code and verified by automated guards before sending or committing externally.
5. **One writer per file:** Never edit a file locked by another seat's `In Progress` task. Parallel edits require disjoint files or isolated branches/worktrees.
6. **`git status` before editing:** Inspect the working tree before starting work or handing off. Never overwrite another agent's uncommitted changes or run destructive Git commands without explicit `OWNER` approval.
7. **Human approval gates:** Require explicit `OWNER` sign-off before changing architecture scope, incurring paid costs, merging major phases, publishing external repos, or deploying to production.
8. **Preserve disclaimers & verification markers:** Never strip required legal disclaimers (e.g., `"Not legal advice. Verify with your CA."`) or `UNVERIFIED` markers on unconfirmed assumptions.

---

## 7. Quick-Start Setup Checklist (10 Minutes)

Stand up this protocol in any new repository:

- [ ] **1. Add Layer 1 files:** Create `AGENTS.md` (or `CLAUDE.md`) with project rules, copy Template 5e into `docs/STATE.md`, and start `docs/DECISIONS.md`.
- [ ] **2. Ignore local review noise:** Ensure `.gemini-reviews/` is in global or project `.gitignore`.
- [ ] **3. Create the Layer 2 Task Hub** with five views/databases: `Tasks & Findings`, `ADRs`, `Handoff Log`, `Role & Quota Roster`, and `Sources Index`.
- [ ] **4. Add status columns:** `To Do` | `In Progress` | `Blocked` | `Review` | `Done`, plus `Seat`, `Owner`, `Target Files`, `Linked ADR`, and `Verification Cmd`.
- [ ] **5. Seed the first 3–5 narrow tasks:** Make every `IMPLEMENTER (Antigravity)` row follow Template 5c with exact files and verification commands.
- [ ] **6. Confirm guardrails:** Verify `.env*` and credential files are gitignored and synthetic test data is documented.
- [ ] **7. Dispatch seats with 1 line:** Paste Template 5a to each seat and let them pull, ack, execute, verify, log, and stop.

### Reference Implementation

- **Live Reference Hub (Reclaim AI Notion Hub):** [https://app.notion.com/p/4405d7ddcd4d81ac96a7f34831269bee](https://app.notion.com/p/4405d7ddcd4d81ac96a7f34831269bee)
