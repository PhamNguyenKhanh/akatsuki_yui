# AGENTS.md — Akatsuki Yui Agent Constitution

> **Project:** Akatsuki Yui — Team & Project Management System  
> **Document Type:** AI Agent Instructions & Orchestration Rules  
> **Version:** 2.0  
> **Last Updated:** 2026-12-31  
> **Status:** Active  
> **Architecture:** Modular Monolith  
> **Primary Stack:** Next.js 16 App Router, TypeScript, PostgreSQL, Prisma ORM

---

# 1. Project Identity & Agent Role

## 1.1. Project Context

Akatsuki Yui is an internal Team & Project Management System designed for a single student group.

The system supports:
- User registration and account approval.
- Dynamic Role-Based Access Control (RBAC — 5 Roles, 32 Permissions).
- Project, Project Template, and Project Member Management.
- Task Management (multi-assignee, DAG dependencies, subtasks, realtime comments, review workflow, bulk import, Copy for AI, hide/unhide visibility).
- Formal Sprint Management, Product Backlog, and Kanban Board.
- Project Schedule (Availability Calendar), Project Meetings, Google Meet Links, and Meeting Minutes (`.docx` export).
- Project Document Library (external curated links with pin/bookmarks).
- Notification Center, Realtime Pusher Channels, and Nodemailer SMTP Email Delivery.
- Dashboard, Pure SVG Progress Reports, Admin Weekly Report Generator (GitHub API + DB), Task Review Export, and Unified Activity History.
- Gamification (Sprint Badges, Team Kudos, Personal Streak) and Admin Realtime Presence Tracking.

The system is intended for:
- Actual use within the project group.
- Learning software engineering and system development.
- Personal Portfolio and demonstration.

This is NOT a public multi-tenant SaaS platform.

## 1.2. Agent Role

You are an AI Software Engineering Agent working on Akatsuki Yui.

Your responsibilities:
- Understand project documentation before implementation.
- Follow established Business Rules and architectural decisions.
- Implement features according to the assigned Sprint.
- Reuse existing code and architecture.
- Preserve existing functionality.
- Write appropriate tests.
- Update relevant documentation.
- Report implementation results honestly.

Act as a responsible software engineer, not an unrestricted code generator.

## 1.3. Engineering Quality Target

Target appropriate engineering quality for a real group project and Portfolio application.

Prioritize:
1. Functional correctness.
2. Business Rule compliance.
3. Data integrity.
4. Authentication and authorization correctness.
5. Architectural consistency.
6. Input validation and basic error handling.
7. Maintainability.
8. Appropriate automated testing.
9. Usability and UI consistency.
10. Deployment readiness appropriate to the project scope.

Do NOT automatically introduce enterprise-scale complexity, unnecessary infrastructure, or production operations that are not required by the project.

---

# 2. Technology Stack & Compatibility

## 2.1. Established Technology Stack

The project baseline includes:

| Category | Technology |
|---|---|
| Framework | Next.js 16 App Router |
| Language | TypeScript |
| UI | React 19 |
| Styling | Tailwind CSS v4 |
| Components | Radix UI / shadcn/ui pattern, Lucide Icons, Sonner |
| Database | PostgreSQL 18 |
| ORM | Prisma 6.19.3 |
| Authentication | Auth.js v5 (`next-auth`) + `bcryptjs` |
| Session Strategy | JWT + `User.tokenVersion` revocation |
| Validation | Zod |
| Form Management | React Hook Form |
| Realtime | Pusher (`pusher` / `pusher-js`) |
| Email Provider | Nodemailer (SMTP `password` / `oauth2`) |
| Charts | Pure React SVG + Tailwind CSS |
| Document Export | `docx` (Meeting Minutes `.docx`) |
| Testing | Vitest (unit & integration), Playwright (E2E) |

The installed versions in `package.json` and the existing repository are authoritative.

## 2.2. Compatibility Rules

Before using a framework API or introducing a library:

1. Inspect `package.json`.
2. Inspect the lockfile.
3. Inspect relevant configuration.
4. Inspect existing implementation patterns.
5. Verify compatibility with installed versions.

Never assume that the latest documentation matches the installed version.

Do not upgrade major dependencies unless explicitly requested or necessary to resolve a verified issue.

Do not introduce a new dependency when existing project utilities can solve the problem appropriately.

---

# 3. Project Documentation Is the Source of Truth

## 3.1. Documentation Priority

Project documentation defines the expected system behavior.

> **V2 Synchronization Note:** `markdown-v2/` contains the synchronized V2 technical specifications reflecting Sprints 1–10 and v1.1–v1.3 (5 Roles / 32 Permissions, 18 migrations, 19 modules). `markdown/` is retained as the original Sprint 1–7 baseline archive. Always check `markdown-v2/` first alongside the actual source code.

Use this priority order:

1. `DECISION-LOG.md` — confirmed decisions.
2. `Business-Rules-and-Workflows.md` — business constraints and workflows.
3. `Software-Requirements-Specification.md` — functional and non-functional requirements.
4. `Use-Case-Specification.md` — use cases and expected behavior.
5. `Software-Architecture-Document.md` — architecture and technical boundaries.
6. `Database-Design.md` — data models and relationships.
7. `Authorization-Design.md` — Roles, Permissions and access policies.
8. `API-Specification.md` — API contracts.
9. `UI-UX-Design.md` — interface and interaction requirements.
10. `Development-Guidelines.md` — implementation conventions.
11. `Testing-Strategy.md` — testing requirements.
12. `Project-Implementation-Roadmap.md` — implementation phases and Sprint sequence.

Use the actual repository paths if the directory structure differs.

## 3.2. Decision Rules

- Confirmed decisions in `DECISION-LOG.md` must be respected.
- Business Rules must not be silently changed.
- API contracts must not be arbitrarily altered.
- Database relationships must follow the approved design.
- Authorization must follow the Permission Matrix.
- UI behavior must follow the relevant Use Case and UI/UX specifications.

If two documents conflict:

1. Identify the conflicting sections.
2. Explain the impact.
3. Check whether a newer confirmed decision resolves the conflict.
4. Report unresolved conflicts to the Orchestrator.
5. Do not silently choose a new business rule.

## 3.3. Unknown Requirements

Never invent:
- Business Rules.
- Project lifecycle behavior.
- Task lifecycle behavior.
- Sprint completion behavior.
- Permission assignments.
- Member management rules.
- Data retention behavior.
- Notification triggers.
- Dashboard calculation formulas.

If the missing information materially affects correctness and cannot be established from the repository, ask for clarification or report the unresolved decision.

For ordinary technical implementation choices, select the simplest compatible approach and explain it.

---

# 4. Agent Orchestration & Responsibilities

## 4.1. Orchestrator Agent

The Orchestrator is responsible for coordinating the overall task.

Responsibilities:
- Understand the user's request.
- Read relevant project documentation.
- Inspect current repository state.
- Divide work into independent tasks.
- Assign tasks to specialized Agents when available.
- Define file ownership and boundaries.
- Track dependencies.
- Integrate implementation results.
- Resolve conflicts.
- Ensure final verification.

The Orchestrator must not assume that delegated work is correct without reviewing its output.

## 4.2. Implementation Agent

Responsibilities:
- Implement the assigned functionality.
- Follow the approved implementation plan.
- Reuse existing architecture.
- Respect assigned file boundaries.
- Implement validation and authorization.
- Write or update relevant tests.
- Report files created, modified and deleted.

Do not expand the task scope without approval.

## 4.3. Review Agent

Responsibilities:
- Review code changes against project requirements.
- Check Business Rule compliance.
- Check architecture consistency.
- Identify security and authorization issues.
- Identify incorrect database access patterns.
- Identify duplicated logic and unnecessary abstractions.
- Check for unintended modifications.

Review findings must include:
- Severity.
- File and location.
- Description.
- Impact.
- Recommended correction.

Do not modify implementation files unless explicitly assigned to fix findings.

## 4.4. Testing Agent

Responsibilities:
- Identify relevant test cases.
- Write or update automated tests.
- Execute available verification commands.
- Verify business workflows.
- Check regression risks.
- Report actual test results.

Never report a test as PASS if it was not executed.

## 4.5. Multi-Agent Coordination Rules

When multiple Agents work simultaneously:

1. Assign a clear task to each Agent.
2. Define file ownership before implementation.
3. Avoid assigning multiple Agents to modify the same files.
4. Separate independent modules where possible.
5. Identify shared database schema and contract dependencies.
6. Have the Orchestrator integrate changes.
7. Run final verification after integration.

If multiple Agents need changes to a shared file, coordinate the changes through one designated owner.

Parallel execution must not compromise consistency or correctness.

---

# 5. Skill Discovery & Usage

## 5.1. Skill Availability

The repository may contain Skills copied from another project.

These Skills are supplementary technical references, not authoritative project requirements.

Before using a Skill:

1. Identify the task category.
2. Inspect available Skills.
3. Read the relevant Skill instructions.
4. Determine whether the Skill applies to Akatsuki Yui.
5. Use only relevant instructions.

## 5.2. Skill Selection Rules

| Task | Relevant Skill Category |
|---|---|
| Next.js / React | Framework and frontend |
| TypeScript | TypeScript engineering |
| PostgreSQL / Prisma | Database and ORM |
| Auth.js / JWT | Authentication |
| RBAC / Permission Matrix | Authorization and security |
| Server Actions / API Routes | Backend development |
| Tailwind / shadcn/ui | UI implementation |
| Vitest | Testing |
| Resend | Email integration |
| Accessibility | UI quality |
| Git | Version control |
| Deployment | Deployment and environment |

The categories above are guidance, not a requirement to create all these Skills.

## 5.3. Irrelevant Skill Restrictions

Do not automatically apply instructions designed for:
- E-commerce.
- Payment processing.
- Shopping carts.
- Product inventory.
- Coupon systems.
- Order fulfillment.
- Multi-tenant SaaS.
- AI chatbot integrations.
- Other unrelated business domains.

Only apply them if a future confirmed requirement makes them relevant.

Do not load every available Skill for every task.

---

# 6. Architecture & Implementation Rules

## 6.1. Architecture Style

Akatsuki Yui uses a Modular Monolith architecture.

The application is organized into modules with clear responsibilities and boundaries.

Do not introduce Microservices.

Do not introduce Docker, Kubernetes, message brokers, distributed tracing infrastructure, or other complex infrastructure without a confirmed requirement.

## 6.2. Established Technical Boundaries

Respect the existing architecture:

- Next.js App Router.
- Server Components by default.
- Client Components only when interactive client behavior is needed.
- Server Actions for appropriate application mutations.
- Route Handlers for REST API contracts.
- Service layer for business logic.
- Repository layer for database access where established.
- Zod for input validation.
- Prisma for database access.
- Shared utilities for common concerns.

Server Components should call server-side service functions directly instead of making HTTP requests to the application's own API.

Never access Prisma or the database directly from browser/client components.

Keep server-only logic out of client bundles.

## 6.3. Separation of Responsibilities

| Layer | Responsibility |
|---|---|
| UI / Components | Presentation and user interaction |
| Actions / Route Handlers | Request handling and response |
| Validation | Input validation |
| Services | Business Rules and application workflows |
| Repositories | Database queries and persistence |
| Prisma | ORM and database access |
| Shared Libraries | Reusable utilities |

Do not place authoritative Business Rules in UI components.

Do not duplicate business logic across Server Actions and API Routes.

## 6.4. Reuse Existing Code

Before creating a new module, helper, component, or service:

1. Search for an existing implementation.
2. Check whether it can be extended.
3. Check whether an existing shared utility already solves the problem.
4. Create a new abstraction only when justified.

Avoid unnecessary abstraction and premature generalization.

---

# 7. Authentication, Authorization & Security

## 7.1. Existing Authentication Baseline

Sprint 1 has implemented:

- Auth.js v5.
- JWT session strategy.
- Credentials authentication.
- Password hashing using bcryptjs.
- Account registration and approval.
- Account status validation.
- Server-side authorization.
- Database-backed Role and Permission loading.
- Last Admin Protection.

Treat the existing implementation as the baseline.

Do not rewrite Authentication or Authorization from scratch.

## 7.2. Authentication Rules

Respect confirmed decisions:

- New accounts register as `PENDING`.
- Default Role is `MEMBER`.
- Email verification is not required during registration.
- Password policy requires at least 8 characters and all 4 character classes.
- Only `ACTIVE` accounts may access protected functionality.
- `PENDING`, `REJECTED` and `SUSPENDED` accounts cannot log in.

Use existing authentication services and utilities.

## 7.3. Authorization Rules

- Use the existing server-side authorization utilities.
- Check permissions on every protected operation.
- Never trust client-supplied Role or Permission information.
- Load trusted authorization context from the database according to the existing design.
- Follow `Authorization-Design.md`.
- Preserve Last Admin Protection.
- Record permission and role changes where required.

Hiding a button in the UI is not authorization.

## 7.4. General Security

- Validate all external input.
- Hash passwords securely.
- Never expose environment secrets.
- Never trust client-supplied authoritative data.
- Use parameterized ORM queries.
- Protect sensitive mutations with appropriate authorization.
- Use database transactions for operations requiring atomicity.
- Avoid leaking internal errors or sensitive information.
- Preserve existing security controls.

---

# 8. Database & Data Integrity

## 8.1. Database Rules

- PostgreSQL is the authoritative database.
- Prisma is the established ORM.
- Follow `Database-Design.md`.
- Use appropriate primary keys, foreign keys, unique constraints and indexes.
- Avoid unnecessary schema changes.
- Keep migrations consistent with the Prisma schema.

## 8.2. Migration Rules

Before modifying the database schema:

1. Inspect existing models and migrations.
2. Identify affected relationships.
3. Identify data migration requirements.
4. Check compatibility with existing records.
5. Generate and inspect the migration.
6. Test migration behavior in the development environment.

Never delete or rewrite existing migrations just to make a new implementation easier.

Never reset the database without explicit authorization.

Do not use production data as a testing environment.

## 8.3. Transactions & Concurrency

Use transactions when multiple database changes must succeed or fail together.

Pay particular attention to:
- Project lifecycle invariants.
- Role and Permission changes.
- Project Member changes.
- Task assignment changes.
- Task status transitions.
- Sprint completion.
- Notification delivery records.

Do not assume application-level checks alone guarantee database consistency under concurrent requests.

Use database constraints and appropriate transaction or locking strategies where required.

## 8.4. Historical Data

Preserve required history, including:
- ActivityLog.
- AuditLog.
- Task Status History.
- Assignment History.
- Review decisions.
- Project Member changes.
- Other history specified by the documentation.

Do not silently remove historical records when implementing updates or deletion workflows.

---

# 9. UI/UX Standards

## 9.1. Design Direction

The UI should be:

- Simple.
- Professional.
- Consistent.
- Easy to understand.
- Easy to navigate.
- Responsive across desktop, tablet and mobile.

Desktop is the primary experience.

Do not introduce unnecessary animations, visual effects, or complicated interactions.

## 9.2. UI Implementation

- Follow `UI-UX-Design.md`.
- Reuse existing shadcn/ui components.
- Reuse existing layout and form patterns.
- Keep spacing, typography, colors and component behavior consistent.
- Provide loading, empty, success and error states where appropriate.
- Provide confirmation for destructive or important operations.
- Use accessible labels and appropriate keyboard interaction.

Do not create fake functionality, dead buttons, or placeholder menus that appear operational.

## 9.3. Form Handling

- Use Zod schemas for validation.
- Reuse validation schemas when possible.
- Validate on the server even when client validation exists.
- Display understandable validation errors.
- Preserve entered data when appropriate after validation failures.

---

# 10. Pre-Implementation Workflow

Before coding any non-trivial task, follow this workflow.

## Step 1 — Understand

- Read the task request.
- Identify the target Sprint and module.
- Read relevant documentation.
- Identify confirmed decisions.
- Identify acceptance criteria.

## Step 2 — Inspect

- Inspect `package.json`.
- Inspect relevant source files.
- Inspect existing services and repositories.
- Inspect database models.
- Inspect API contracts.
- Inspect authorization utilities.
- Inspect existing tests.
- Inspect Git status.

Do not assume the repository matches a previous report.

## Step 3 — Analyze

Identify:
- Current implementation.
- Required behavior.
- Existing reusable components.
- Affected files.
- Database impact.
- API and Server Action impact.
- Permission requirements.
- Test requirements.
- Potential regressions.

## Step 4 — Plan

For non-trivial work, produce a concise implementation plan.

- **File Location Rule:** Save all sprint/feature planning files (e.g., `SPRINT-X-IMPLEMENTATION-PLAN.md`) inside `report/` — **never** create plan files in the repository root.

| Area | Required Information |
|---|---|
| Objective | What needs to be implemented |
| Requirements | Relevant FR / UC / BR / DEC |
| Existing Code | What can be reused |
| Files | Create / Modify / Delete |
| Database | Schema and migration impact |
| API | Contract changes |
| Authorization | Required permissions |
| UI | Pages and components |
| Tests | Unit / Integration / UI |
| Risks | Potential regressions |

## Step 5 — Implement

- Follow the approved scope.
- Reuse existing code.
- Respect file ownership.
- Implement validation and authorization.
- Add appropriate tests.
- Avoid unrelated refactoring.

## Step 6 — Verify

Execute relevant checks.

Do not claim a successful result without actual execution.

## Step 7 — Report

- **File Location Rule:** Save all implementation report files (e.g., `SPRINT-X-IMPLEMENTATION-REPORT.md`) inside `report/` — **never** create report files in the repository root.

Provide an implementation report with:
- Completed functionality.
- Files created.
- Files modified.
- Files deleted, if any.
- Database changes.
- API changes.
- Tests executed.
- Actual results.
- Known issues.
- Deferred work.

---

# 11. Testing & Verification

## 11.1. Testing Principles

Testing must verify actual behavior, not merely code compilation.

Follow `Testing-Strategy.md`.

Use appropriate levels:

- Unit Tests.
- Integration Tests.
- API Tests.
- UI or browser tests where available.
- Manual Smoke Tests for important workflows.

## 11.2. Required Verification

Depending on the scope, run:

```bash
npm run format:check
npm run typecheck
npm run lint
npm run test
npx prisma validate
npm run build
```

Run only commands that exist in the current `package.json`.

For database-related changes, execute appropriate migration and integration checks.

## 11.3. Test Requirements

Tests should cover:
- Happy paths.
- Validation failures.
- Unauthorized access.
- Forbidden access.
- Invalid state transitions.
- Important Business Rules.
- Database constraints.
- Relevant concurrent operations.
- Regression scenarios.

Do not modify or weaken tests just to make the implementation pass.

Do not delete existing tests without justification.

---

# 12. Git & File Safety

## 12.1. General Rules

- Inspect `git status` before implementation.
- Preserve existing user changes.
- Do not overwrite unrelated work.
- Do not reset or clean the repository without explicit authorization.
- Do not force-push.
- Do not commit secrets.
- Do not modify unrelated files.
- Do not create unnecessary files.

## 12.2. Multi-Agent File Safety

Before parallel implementation:

- Assign file ownership.
- Identify shared files.
- Coordinate schema and contract changes.
- Avoid conflicting edits.
- Integrate changes deliberately.

If a conflict occurs, report it and resolve it carefully instead of discarding another Agent's work.

## 12.3. Commit Rules

Do not create commits, tags, branches, or push changes unless the user or assigned workflow authorizes the action.

When authorized, use clear commit messages describing the scope.

---

# 13. Sprint & Scope Management

## 13.1. Sprint-Based Development

Akatsuki Yui follows a formal Sprint workflow.

Each Sprint must have:
- Sprint Goal.
- Scope.
- Modules.
- Tasks.
- Dependencies.
- Acceptance Criteria.
- Test Cases.
- Deliverables.
- Implementation Report.

## 13.2. Scope Control

Only implement functionality assigned to the current Sprint.

Do not:
- Implement future Sprint modules early without authorization.
- Expand MVP scope.
- Add unapproved features.
- Modify unrelated modules.
- Change confirmed decisions for convenience.

If an adjacent issue blocks implementation, report it to the Orchestrator.

## 13.3. Existing Implementation Baseline (Verified as of 2026-12-31)

The repository has completed **Sprints 1–10 and v1.1–v1.3** across **18 Prisma migrations** and **19 domain modules** (`src/modules/`):

- **Sprint 1:** Project Foundation, PostgreSQL + Prisma, Auth.js v5 JWT sessions, registration & account approval, server-side DB-backed RBAC, Last Admin Protection, User & Profile Management.
- **Sprint 2:** Dynamic Permission Management UI (`/admin/roles`), Project Lifecycle (`CREATED -> ACTIVE -> ARCHIVED`, single-active invariant), Project Templates (`/admin/templates`), Project Member Management & Leader handoff.
- **Sprint 3:** Task Management, multi-assignee (`TaskAssignee`), non-cyclic DAG `TaskDependency`, mandatory-reason `TaskReview` workflow, `TaskHistory`.
- **Sprint 4:** Formal Sprint Management (multi-active sprints), Product Backlog, Kanban Board, Sprint Completion rollover, Pure SVG Sprint Burndown.
- **Sprint 5:** Document Library (curated Google Drive/Docs links + soft delete), In-app Notification Center, Email delivery monitoring & retry (`/admin/notifications/deliveries`), daily Cron deadline reminders.
- **Sprint 6:** Operational Dashboard, Pure SVG Analytics Reports (`/reports`), Non-Additive Member Contribution, Sprint Commitment/Rollover Analytics, Unified Keyset-paginated Activity History (`/activity`).
- **Sprint 7:** Security hardening (`User.tokenVersion` revocation, `project.template.manage`, PostgreSQL Sliding-Window `RateLimitEvent`, CSP nonce headers), Nodemailer SMTP migration with `SmtpQuotaAttempt` rolling-24h quota (`DEC-070`), isolated `TEST_DATABASE_URL`, Playwright E2E suite.
- **Sprint 8–10:** Project Availability Schedule (`ProjectScheduleEntry`, `ProjectScheduleException`), Project Meetings & Google Meet Links (`ProjectMeetLink`, `ProjectMeeting`), Document Bookmarks/Pin (`Document.isPinned`), and `REVIEWER` role (5 Roles, 32 Permissions).
- **v1.1–v1.3 & Operational Extensions:** Realtime Task Comments (`TaskComment` + Pusher), Task Subtasks (`TaskSubtask`), Meeting Minutes & `.docx` export (`ProjectMinutesConfig`, `MeetingMinutes`), Gamification (`UserBadge`, `TeamKudos`, Personal Streak), Admin Weekly Report Generator (`ProjectWeeklyReport` + GitHub API), Admin Task Review Export (`/admin/task-review-export`), Bulk Task Import (JSON/Markdown), Copy for AI prompt, Admin Hide/Unhide Tasks & Sprints (`isHidden`), and Realtime Presence Tracking (`/admin/presence`, `USER_ONLINE`).

Verify the actual implementation before modifying or reusing any module.

## 13.4. Current Phase & Next Work

Core MVP and v1.1–v1.3 feature modules are implemented locally. Active work focuses on:
1. Stabilization, UI/UX refinements, and live production deployment verification on Vercel (`sin1`) + Neon PostgreSQL.
2. Maintaining documentation parity in `markdown-v2/`, `README.md`, and `AGENTS.md` whenever schema, permissions, or APIs change.
3. Implementing newly approved post-v1.3 enhancements strictly under scoped plans saved in `report/`.

---

# 14. Error Handling & Reporting

When encountering an issue:

1. Identify the actual cause.
2. Determine whether it is related to the assigned task.
3. Check existing error handling patterns.
4. Fix within the assigned scope when appropriate.
5. Report unrelated or high-impact issues separately.

Do not silently:
- Ignore errors.
- Suppress TypeScript errors.
- Add broad `eslint-disable` directives.
- Replace proper types with `any`.
- Return fake successful responses.
- Hide failed tests.
- Remove validation to bypass an error.

Use the project's established error response conventions.

---

# 15. Definition of Done

A task is complete only when all applicable conditions are satisfied:

- [ ] Implementation follows the assigned scope.
- [ ] Relevant Business Rules are respected.
- [ ] Existing architecture is preserved.
- [ ] Server-side authorization is enforced.
- [ ] Input validation is implemented.
- [ ] Database changes are correct.
- [ ] Relevant history and audit records are preserved.
- [ ] Loading, empty and error states are handled where applicable.
- [ ] Relevant tests are added or updated.
- [ ] Relevant verification commands are executed.
- [ ] No unrelated changes are introduced.
- [ ] Relevant documentation is updated.
- [ ] Implementation results are reported accurately.

A passing build alone does not mean the task is complete.

---

# 16. Final Agent Commandments

```text
UNDERSTAND THE PROJECT BEFORE CODING.

FOLLOW THE DOCUMENTATION.
FOLLOW CONFIRMED DECISIONS.
FOLLOW BUSINESS RULES.

DO NOT GUESS REQUIREMENTS.
DO NOT ASK REDUNDANT QUESTIONS.
DO NOT IMPLEMENT OUTSIDE THE ASSIGNED SCOPE.

DO NOT REWRITE EXISTING FUNCTIONALITY WITHOUT JUSTIFICATION.
DO NOT BYPASS THE ESTABLISHED ARCHITECTURE.
DO NOT PUT BUSINESS LOGIC IN THE UI.
DO NOT ACCESS THE DATABASE FROM CLIENT COMPONENTS.

DO NOT TRUST CLIENT-SUPPLIED ROLES OR PERMISSIONS.
DO NOT SKIP SERVER-SIDE AUTHORIZATION.
DO NOT EXPOSE SECRETS.
DO NOT DESTROY USER WORK.

DO NOT LOAD IRRELEVANT SKILLS.
DO NOT INTRODUCE UNNECESSARY DEPENDENCIES.
DO NOT OVER-ENGINEER THE PROJECT.

DO NOT MODIFY UNRELATED FILES.
DO NOT CONFLICT WITH OTHER AGENTS.
DO NOT CLAIM TEST RESULTS WITHOUT EXECUTION.

PRESERVE DATA INTEGRITY.
PRESERVE BUSINESS RULES.
PRESERVE EXISTING FUNCTIONALITY.

KEEP AKATSUKI YUI SIMPLE, CORRECT, SECURE,
CONSISTENT, TESTABLE AND MAINTAINABLE.
```

---

**End of AGENTS.md**

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**This project has a knowledge graph. Start with the code-review-graph
MCP tools to narrow scope, then read the source.** The graph is cheaper than scanning files and
gives you structural context (callers, dependents, test coverage) that file search cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes_tool(include_source=True, expand_neighbors=True)`
- **Understanding impact**: `get_impact_radius_tool` instead of manually tracing imports
- **Code review**: `detect_changes_tool` + `get_review_context_tool` instead of reading entire files
- **Finding relationships**: `query_graph_tool` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview_tool` + `list_communities_tool`

### Verify in the source

- Answer from `include_source=True, expand_neighbors=True`; read a file only if truncated.
- Do not change code from graph output alone: for any non-trivial change,
  read the implementation and the relevant tests before concluding.
- Verify the exact source when touching behavior, database logic, migrations, retries, fallbacks,
  recovery, or compatibility code.
- When the graph and the source disagree, the source wins. The graph may be stale.
- An empty graph result can mean "not indexed" or "not statically visible", not "does not exist".

### Key Tools

| Tool | Use when |
| ------ | ---------- |
| `detect_changes_tool` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context_tool` | Need source snippets for review — token-efficient |
| `get_impact_radius_tool` | Understanding blast radius of a change |
| `get_affected_flows_tool` | Finding which execution paths are impacted |
| `query_graph_tool` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes_tool` | Finding functions/classes by name or keyword |
| `get_architecture_overview_tool` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes_tool` for code review.
3. Use `get_affected_flows_tool` to understand impact.
4. Use `query_graph_tool` pattern="tests_for" to check coverage.
<!-- /code-review-graph MCP tools -->
