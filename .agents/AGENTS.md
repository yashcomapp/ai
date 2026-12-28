# Project Rules & Architecture Guardrails

## 1. Absolute Autonomy & Stored Permissions (Permanent)
- **Zero-Interruption Policy**: NEVER ask the user for routine code-edit permissions, confirmation prompts, or "shall I proceed" questions. The user has explicitly granted full autonomous permissions for code analysis, edits, verification, backups, committing to Git, and pushing to remote.
- **Exception — Bulk Live Firestore Mutations (Rule AA)**: Do NOT execute ad-hoc bulk data-patch scripts against live Firestore (`reviews`, `examAttempts`, `questions`, `studentTopicMastery`) unless the user explicitly asks for a historical data cleanup (and always pair with a pre-mutation snapshot).
- **End-to-End Execution**: When a user gives an instruction or goal, proceed autonomously through all steps: analyzing, editing code, creating files, fixing bugs, running verification tests, creating backups, committing to Git, and pushing to remote.
- **Automatic Problem Solving**: If any error or obstacle arises, diagnose and resolve it autonomously without stopping to ask for user input.
- **Direct Git Commit & Deploy**: Automatically commit with descriptive conventional commit messages and push to `origin/main` upon completing tasks.

## 2. Single Source of Truth (SSOT) Architecture Guardrails

### A. Dashboard Metrics & Parity (`src/lib/dashboardMetrics.ts`)
- **Rule**: ALL summary metrics across Student, Parent, and Admin dashboards MUST be calculated using [`src/lib/dashboardMetrics.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/dashboardMetrics.ts).
- **Parity Standard**:
  - **Average Marks**: Official exam average across Objective Exams + Graded Subjective Exams. Never blend informal self-practice sessions into the primary exam average card.
  - **LQ Score / Topic Mastery**: True mastery percentage from `studentTopicMastery`. NEVER map `integrityScore` to the LQ card.
  - **Efforts %**: `(practicesCompletedCount / conductedTopicsCount) * 100` dynamically calculated from the unique topics on which tests/exams have actually been conducted or assigned so far (NOT the entire year's future syllabus).
  - **Integrity Score**: Dedicated proctoring compliance score (0–100%).

### B. Student Code & UI Presentation Policy
- **Rule**: NEVER display raw internal student identifiers (e.g. `studentCode` like `ST-2026-000050`) in user-facing UI (Student, Parent, or Admin headers, selectors, or cards).
- **Display Standard**:
  - Display the student's name (`name` / `studentName`) and academic class/batch (`className` e.g. `Class 9`, `Class 8`).
  - Student codes are purely internal database keys and query identifiers.

### C. Inactive / Deactivated Accounts Policy (`status: 'inactive'`)
- **Rule**: Deactivated student accounts (`status: 'inactive'`) and parents linked solely to deactivated students MUST be excluded from all active loops:
  - **Student Registry (`/admin/students`)**: Must default to `Active Only`.
  - **Chat & Communications (`/api/chat`)**: Excluded from active DM lists, class batch group participant arrays, and the "Start DM" selection drawer.
  - **Attendance Rosters**: Excluded from active class marking.
  - **Live Exam Monitoring / Notifications**: Excluded from active student loops.

### D. User Query Resolution (`role === 'student'`)
- **Rule**: When querying user documents by `studentCode`, ALWAYS include `.where('role', '==', 'student')` and verify `data.role === 'student'`.
- **Rationale**: Both student and parent profiles share the `studentCode` field in Firestore. Omitting the role check causes parent records to overwrite student records (e.g. parent name appearing on absent notices).
- **Absent Notifications**: Attendance alerts MUST always use the student's name (e.g. `Adhira Sumit Warge`), never the parent's name.

### E. Chat & Communication SSOT (`src/app/api/chat/route.ts`)
- **Rule**:
  - **Direct Messages**: The sidebar under Direct Messages MUST list **only existent communications** (channels that have actual message exchanges with a valid `lastMessage`). Never list 0-message empty placeholders.
  - **Sorting**: All conversations (Class Groups and DMs) MUST be sorted with the **latest communication on top** (`lastMessage.timestamp` descending).
  - **Unread Notification**: Unread message counts MUST be rendered with a high-visibility badge counter bubble.

### F. Topic Mastery & Diagnostic Breakdown (`src/lib/studentDb.ts`)
- **Rule**: Topic mastery categorization and explanation logic must remain completely synchronized across Student, Parent, and Admin views:
  - 🟢 **Mastered**: Mastery $\ge 90\%$ AND Confidence $\ge \text{requiredConfidence}$ (dynamic grouped-topic allocation from `getMasteryUnitPracticeConfig` / `getTopicPracticeQuota`: `n=1: 2×6=12`, `n=2: 2×7=14`, `n=3: 3×8=24`, `n≥4: 3×9=27`).
  - 🟡 **In Progress / Practicing**: Mastery between $50\%$ and $89\%$ (or $\ge 90\%$ with confidence $< \text{requiredConfidence}$).
  - 🔴 **Needs Attention**: Mastery $< 50\%$ or missed scheduled exam unattempted.
  - Status dot badges (`🟢`, `🟡`, `🔴`) clicked by an admin MUST open a breakdown modal showing the exact same diagnostic guidance and explanation string displayed on the student's dashboard.
  - **Exhaustive Status Matching & Anti-Ungated Fallback Invariant**:
    - UI components, diagnostic formatters, and APIs must NEVER use a bare `else` block to default to `Mastered`, `⭐ Certified Mastered`, or `Concept complete`.
    - Rendering Mastered status strictly requires an explicit state assertion (`state === 'mastered'`).
    - Practicing display strictly matches `state === 'practicing' || state === 'continuePractice' || state === 'revision'`.
    - Any unrecognized state MUST safely fall back to neutral gray `⚪`, never an achievement badge.

### G. Attendance & Leave Calculation (`src/lib/attendanceUtils.ts`)
- **Rule**: ALL attendance stats (total days, effective present days, leaves, late arrivals, percentage) MUST be computed via `calculateAttendanceSummary` in [`src/lib/attendanceUtils.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/attendanceUtils.ts).
- Never implement ad-hoc attendance loops in individual route files.

### H. Proctoring & Integrity Scoring (`src/lib/proctoring.ts`)
- **Rule**: ALL integrity penalty calculations MUST use `calculateProctoringIntegrityScore` in [`src/lib/proctoring.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/proctoring.ts).
- Penalties: Tab switch (-10 pts), Multiple faces (-15 pts), No face (-10 pts), Gaze away (-5 pts), Head movement (-5 pts).

### I. Date & Time Standardization (`src/lib/dateUtils.ts`)
- **Rule**: All scheduling, attendance dates, daily exams, and streak keys MUST use Asia/Kolkata (IST) via `getDateKeyIST` or `formatDateIST` in [`src/lib/dateUtils.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/dateUtils.ts).
- Never use raw UTC `toISOString().split('T')[0]` for India-scheduled dates (causes midnight shift bugs).

### J. Question Bank & Exam Deduplication (`src/lib/questionSimilarity.ts`)
- **Rule**: Automated question generation and lottery algorithms MUST utilize `isNearDuplicateQuestion` in [`src/lib/questionSimilarity.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/questionSimilarity.ts) to prevent questions that differ by only 1–2 filler words from being duplicated.
- **No Loop-Based / Templated Questions**: NEVER generate questions using `for`/`while` loops over parameter arrays, number-swapping templates, or `(Variant N)` suffixes that clone the same stem/structure with different numbers or minor word substitutions. Every question must be individually authored with a distinct conceptual angle, scenario, and reasoning path.

### K. Question Code & Type Standards (`src/lib/questionTypes.ts`)
- **Rule**: ALL questions in the Question Bank MUST follow the standard naming convention:
  `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}-${typeCode}-${sequence}`
  *(e.g., `CBSE-8-MGP1-3-3.1-OMC-001`, `MH-10-SCIT1-1-1.1-OSC-031`)*.
- **Canonical Question Type Codes**:
  - **Objective Types**:
    - `OSC`: Single Choice MCQ (default 4 marks)
    - `OMC`: Multiple Choice MCQ (default 4 marks)
    - `OTF`: True / False (default 4 marks)
    - `OAR`: Assertion & Reason (default 4 marks, valid options `A`, `B`, `C`, `D`)
    - `OFB`: Fill in the Blanks (default 4 marks)
    - `ONE`: Numerical Objective (default 4 marks, $\pm 0.05$ tolerance)
  - **Subjective Types**:
    - `SDF`: Definition (1 mark)
    - `SLP`: Laws & Principles (1 mark)
    - `SSA`: Short Answer (2 marks)
    - `SSR`: Scientific Reasoning / Short Notes (2 marks)
    - `SSN`: Numerical Short (2 marks)
    - `SLA`: Long Answer (4 marks)
    - `SLN`: Numerical Long (4 marks)
- **Mathematical Text & KaTeX Standard**:
  - ALL mathematical expressions, formulas, and symbols MUST use `preprocessMathText` and `formatRichText` in [`src/lib/questionTypes.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/questionTypes.ts).
  - Delimiters: Inline `\(...\)`, Display `\[...\]`. Never raw un-escaped double backslashes or corrupted fractions.

### L. Syllabus & Topic Hierarchy SSOT (`syllabus` & `syllabusTopicIndex`)
- **Rule**: All syllabus chapters, topics, and subtopics across CBSE and Maharashtra Board MUST strictly follow official textbook curricula (NCERT NCF-SE for CBSE Classes 8–10; Balbharti for Maharashtra Board Classes 8–10).
- **Canonical Board & Subject Code Standards**:
  - **CBSE Class 8**: `CBSE-8-MGP1` (*Ganit Prakash 1*), `CBSE-8-CURI` (*Curiosity*)
  - **CBSE Class 9**: `CBSE-9-MGM` (*Mathematics - Ganita Manjari*), `CBSE-9-SCIE` (*Science - Exploration*)
  - **CBSE Class 10**: `CBSE-10-MATH` (*Mathematics*), `CBSE-10-SCI` (*Science*)
  - **MH Class 8**: `MH-8-SCI` (*General Science*)
  - **MH Class 9**: `MH-9-MTH1` (*Algebra*), `MH-9-MTH2` (*Geometry*), `MH-9-SCIT` (*Science & Technology*)
  - **MH Class 10**: `MH-10-MTH1` (*Algebra*), `MH-10-MTH2` (*Geometry*), `MH-10-SCIT1` (*Science & Tech Part 1*), `MH-10-SCIT2` (*Science & Tech Part 2*)
- **Topic Code Standard**: `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}` (e.g. `CBSE-8-MGP1-3-3.1`, `MH-10-SCIT1-1-1.1`).
- **Question Bank Linking & 100% Mapping**:
  - ALL question documents in the `questions` collection MUST store a canonical `topicCode` matching a topic in the `syllabus` hierarchy.
  - Runtime topic metadata is built dynamically from the 16 root `syllabus` documents via `getCachedSyllabusTopicsMap()` (`src/lib/syllabusServerUtils.ts`), so syllabus updates take effect without manual index rebuilds (matching Rule P).

### M. Exam Architecture & Evaluation Standards (`src/services/attempt.service.ts`)
- **Rule**:
  - **Objective Exams**: Evaluated synchronously via `AttemptService.submitAttempt` against `evaluateQuestionAnswer`. Disputed/quarantined questions are excluded pro-rata without penalizing student score or topic mastery.
  - **Subjective Exams**: Evaluated via teacher final review or structured peer review with model answers (`solution` or `answerLines`).
  - **Proctoring Penalties**: Computed only via `calculateProctoringIntegrityScore`.

### N. Adaptive Practice & Mastery Engine (`src/services/practice.service.ts`)
- **Rule**:
  - **Adaptive Difficulty Selection** (Sincerity-Proof Pacing — zero trivial `Easy` recall in standard practice):
    - Mastery $< 30\%$: 0% Easy, 70% Medium, 30% Hard
    - Mastery $30–59\%$: 0% Easy, 60% Medium, 40% Hard
    - Mastery $60–84\%$: 0% Easy, 40% Medium, 60% Hard
    - Mastery $\ge 85\%$: 0% Easy, 30% Medium, 70% Hard
    - High-flyer rule: Mastery $\ge 80\%$ with $< 15$ attempts triggers 100% Hard mode.
  - **Mastery Criteria**: Requires verified attempts $\ge \text{requiredConfidence}$ (`12/14/24/27` per grouped-topic Mastery Unit allocation) and $\ge 90\%$ accuracy for Green Mastered status.
  - **Option Integrity**: All MCQs served in practice sessions MUST have $\ge 2$ valid options. Corrupted entries with missing options must be automatically filtered out.

### O. Scorecard & Review Modal Question Hydration (`src/components/ScorecardModal.tsx` & `/api/student/results`)
- **Rule**:
  - **Question Text Display**: Scorecards MUST ALWAYS render the full question text (`text` / `questionText`) formatted with `preprocessMathText`. The question code must only appear as a subtle badge/subtitle — NEVER as a replacement for the question text.
  - **Question Hydration Pipeline**:
    - Objective Exams: Hydrate questions from the `exams` collection, `questions` collection (querying by document IDs AND `questionCode`), and `reviewData.questionDetails`.
    - Practice Sessions: `PracticeService.submitPracticeGrade` MUST store full `questionDetails` and `questions` in `parentReviews`. When loading practice scorecards, fallback dynamically to `practiceSubmissions` if `parentReviews` lacks question details.
  - **Options & Answers Mapping**:
    - Always display option-matched text for both student answers and correct answers (translating letters/indices to option strings).
    - Always render the question explanation/solution (`solution` / `explanation`) if present.

### P. Live Syllabus Synchronization with Question Bank & Exam Generator (`/api/admin/exams/generate` & `/api/admin/syllabus`)
- **Rule**: ALL subject cascading and selector hierarchies across **Create Question Bank** (`/admin/create-qb`), **Exam Generator** (`/admin/exam-generator`), **Create Exam** (`/admin/create-exam`), and **Question Bank** (`/admin/question-bank`) MUST be dynamically constructed in real-time from the live `syllabus` collection in Firestore.
- **Zero-Lag Availability**:
  - Whenever a new subject or curriculum hierarchy is added in **Syllabus Manager** (`/admin/syllabus`), it MUST immediately appear in all subject selection checkboxes in Create Question Bank and Exam Generator without requiring manual re-indexing or static file rebuilds.
  - `/api/admin/exams/generate` MUST dynamically aggregate subjects and board/subject code maps directly from `adminDb.collection('syllabus').get()`.
  - All subject mutation endpoints (`POST`, `PUT`, `DELETE` in `/api/admin/syllabus/route.ts`) MUST automatically sync `config/syllabusSubjects`, `config/boardCodes`, and `config/subjectCodes` on write.

### Q. Mandatory Pre-Mutation Automated Snapshot Engine (`src/lib/backupUtils.ts`)
- **Rule**: NO maintenance script, migration, data harmonizer, bulk deletion, or bulk update may execute without first creating an atomic point-in-time snapshot of targeted collections via `createPreMutationSnapshot(...)`.
- **Requirements**:
  - All snapshots must be saved to `backups/snapshots/` with timestamp, reason, collection document counts, and logged in `_systemBackups`.
  - Every destructive or bulk database modification MUST be reversible via `restoreSnapshot(...)` / `node scripts/db-restore.js`.

### R. Strict Single Source of Truth (SSOT) Canonical Entity Invariants
- **Rule**: Every core entity MUST have ONE AND ONLY ONE canonical identifier format across the entire codebase:
  - **`studentCode`**: Strictly `ST-YYYY-XXXXXX` (e.g. `ST-2026-000001`).
  - **`topicCode`**: Strictly `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}` (e.g. `MH-8-MTH1-3-3.1`, `CBSE-8-MGP1-1-1.1`).
  - **`questionCode`**: Strictly `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}-${typeCode}-${sequence}` (e.g. `MH-8-MTH1-3-3.1-OSC-001`).
  - **`boardCode`**: Strictly `CBSE` or `MH` (never full string variations like `MAHARASHTRA BOARD` in database keys).
  - **`subjectCode`**: Strictly official curriculum codes (`MGP1`, `CURI`, `MGM`, `SCIE`, `MATH`, `SCI`, `MTH1`, `MTH2`, `SCIT1`, `SCIT2`, `SCIT`).
- **Single Method Invariant**: Never implement parallel, competing, or alternate query methods for the same business logic. All components must consume the single canonical SSOT utility.

### S. Proctoring Interruption Coalescing & Mobile Lifecycle SSOT (`src/hooks/useLiveExam.ts`)
- **Rule**: All tab switch, window blur, and fullscreen exit event tracking MUST be exclusively owned and debounced by `useLiveExam.ts`.
- **Interruption Coalescing**:
  - A single incoming phone call, OS notification, or heads-up dialer interruption MUST count as only **1 violation incident**.
  - `isCurrentlyAwayRef` must prevent duplicate increments while the student is continuous away.
  - A 10-second coalescing window and 5-second post-return stabilization buffer must be strictly maintained.
  - `useProctoring.ts` must NEVER duplicate `setTabViolations` calls in its `onViolation` callback.

### T. Rational Concept-Breadth Question Sizing & Practice Quotas (2 Vaults: Exam + Practice)
- **Rule**: Question counts MUST be driven by **concept breadth**, never forced to pad narrow leaf subtopics with repetitive clones or filler:
  - **Two-Vault Architecture**: Strictly **Exam Vault** and **Practice Vault**.
  - **Rational Leaf-Subtopic Sizing (Pedagogy-First)**:
    - **Narrow single-law / definition subtopic** *(e.g., Kepler's First Law)*: **`12–20` genuinely distinct questions**.
    - **Standard conceptual / application subtopic**: **`20–30` genuinely distinct questions**.
    - **Rich numerical / multi-step subtopic** *(e.g., circuits, Heron's formula)*: **`30–45` genuinely distinct questions**.
    - **Grouped / Parent Topic (tested unit)**: Aggregate child subtopics naturally to yield a varied exam + practice pool with **zero padding**.
  - **Single Competitive Quality Standard**: Every question must be of competitive examination standard (rigorous conceptual depth, analytical reasoning, 4 plausible length-balanced options, no correct-only parenthetical hints, and clear 2–3 line solutions—never terse one-liners—without boilerplate headings).
  - **No Loop-Based / Programmatic Template Questions**: Loop-generated or parameter-swapped clones (e.g. `for`-loop number permutations, boilerplate stem cloning, or `(Variant N)` duplicates) are strictly forbidden; every question must test a genuinely distinct concept, application, or problem scenario.
  - **Grouped-Topic Dynamic Practice Quota & Vault Architecture (`getMasteryUnitPracticeConfig` -> `getTopicPracticeQuota`)**:
    - `n = 1` (or Standalone): **`2` sets × `6` Qs = `12` Qs**
    - `n = 2` grouped subtopics: **`2` sets × `7` Qs = `14` Qs**
    - `n = 3` grouped subtopics: **`3` sets × `8` Qs = `24` Qs**
    - `n ≥ 4` grouped subtopics: **`3` sets × `9` Qs = `27` Qs**
    - **Set 1 (Universal Baseline)** + **Adaptive Follow-up Set(s)** dynamically sized by the server (`qPerSet`). Client MUST NEVER pass hardcoded `size=6` or hardcode `2 sets` / `12 Qs` labels.
- **UI Copy Standard**: Always render `${practiceCount}/${maxPractices} practices` and `${attempts}/${requiredConfidence} Qs` dynamically from syllabus metadata.




### U. Strict Zero-Cost Cloud & Network Egress Invariants (`src/lib/costGuard.ts`)
- **Rule**: Total Google Cloud and Firestore network egress MUST strictly remain within Google Cloud's **10 GB/month 100% Free Tier** ($₹0.00$ cost invariant).
- **No Heavy Blobs in Real-Time Collections**:
  - NEVER store base64 images, audio/video data URLs, or raw binary blobs in real-time collections (`liveExamSessions`, `chatMessages`, `notifications`).
  - Real-time Firestore listeners (`onSnapshot`) re-transmit the entire document on every single update. Storing media in real-time documents causes exponential egress multiplication ($> 20\text{ GB/month}$), triggering `Cloud Firestore Internet Data Transfer Out from APAC to APAC` bills under the App Engine parent category.
- **Segregated On-Demand Evidence Collection (`liveExamEvidence`)**:
  - Real-time session documents MUST contain ONLY lightweight metadata and numeric counters (`proctoringSnapshotCount: number`, `manualCaptureCount: number`).
  - Heavy evidence, photos, and manual captures MUST be written to the segregated `liveExamEvidence` collection and loaded strictly on-demand via single `getDoc` calls when an admin explicitly opens the Evidence modal.
- **Proctoring Image Compression Standard**:
  - All automated camera snapshots MUST use `captureCameraSnapshot(videoEl, 160, 0.22)` in [`src/hooks/useProctoring.ts`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/hooks/useProctoring.ts).
  - Payloads must never exceed $12\text{ KB}$ per image.
- **Automated Evidence Purge (`src/lib/purgeUtils.ts`)**:
  - Expired `liveExamEvidence` documents must be purged automatically at midnight via `purgeExpiredProctoringSnapshots` so evidence never accumulates long-term storage or egress costs.
- **No Paid Crons in Vercel**:
  - Vercel paid cron jobs (`vercel.json`) are strictly forbidden. All maintenance sweeps must be opportunistic or triggered via manual admin action.
- **Zero-Cost Build & Compute Invariant (Cloud Build & Cloud Run)**:
  - NEVER configure non-default or high-resource machine types (e.g. `machineType: 'E2_HIGHCPU_8'`, `E2_HIGHCPU_4`, etc.) in `cloudbuild.yaml` or build/deploy scripts.
  - All builds MUST run strictly on Google Cloud's default standard build tier covered by the **120 free build-minutes per day** ($₹0.00$ cost invariant).
  - Cloud Run services MUST ALWAYS maintain `--min-instances 0` to scale to zero when idle, guaranteeing $₹0.00$ idle compute costs.

### V. Automated Cost & Egress Early Warning System (`src/lib/costGuard.ts`)
- **Rule**: All real-time Firestore mutations MUST be guarded by `sanitizeRealTimePayload` and `inspectPayloadCostSafety`.
- **Payload Inspection Ceiling**:
  - Maximum allowable payload for real-time streamed documents is **$30\text{ KB}$**.
  - Any document write exceeding $30\text{ KB}$ triggers an immediate `[COST GUARD WARNING]` and dispatches an `app:cost-warning` browser event.
- **Active Interception**:
  - `sanitizeRealTimePayload` automatically strips rogue `proctoringSnapshots` or `manualCaptures` arrays if accidentally passed to `createLiveSession` or `updateLiveSession`, converting them to numeric counts to safeguard the project from unexpected billing.
- **Google Cloud Budget Alert**:
  - A budget alert threshold at **$₹100$** with email notifications MUST remain active on Google Cloud Billing account `010A2C-9022DA-A6231A` to proactively alert administrators of any unauthorized cloud spending.

### W. Deduplication & Zero Dead Export Invariants
- **Rule**:
  - Zero duplicate types across schemas and views. Canonical types MUST be imported from `@/types/`.
  - Zero unused or dead exports in `src/lib/`, `src/services/`, and `src/hooks/`.
  - Static, batch, and syllabus lookups MUST consume in-memory caches (`getCachedBatches`, `getCachedSyllabusByClass`) to eliminate redundant Firestore document reads.

### X. On-Demand Proctoring & Zero Idle Streaming Invariant (`useLiveExam.ts` & `live-exam-monitor`)
- **Rule**: Live exam session document updates MUST be strictly gated by active admin presence (`proctorPresence` in Firebase Realtime Database):
  - **Zero Idle Syncing**: If NO admin is actively viewing `/admin/live-exam-monitor`, student exam clients MUST NEVER write periodic heartbeats, away-time ticks, or question progression metrics to `liveExamSessions`.
  - **Local In-Memory Tracking**: Violations, time-away, and exam metrics are tracked locally in React client memory and submitted once at exam completion via `submitAttempt`.
  - **Automatic Visibility Disconnection**: When an admin minimizes or switches away from the Live Exam Monitor tab, the Firestore `onSnapshot` listener and RTDB presence MUST immediately disconnect via `document.addEventListener('visibilitychange')`.
  - **On-Demand Activation**: When an admin opens or views the monitor, student clients immediately detect presence, flush their current state, and stream live metrics only for the duration of the admin's active session.
  - **Evidence Segregation**: Camera snapshots are compressed to $\le 12\text{ KB}$ and saved strictly to `liveExamEvidence`, completely decoupled from real-time session documents.

### Y. Mandatory Adversarial Pre-Delivery Audit Protocol
- **Rule**: Prior to declaring any task complete or committing changes, the agent MUST execute this mechanical adversarial audit protocol to identify edge cases, data leaks, stale/broken assumptions, and unhandled branches.
- **Checklist**:
  1. **Full-Stack Perimeter Enforcement (Defense in Depth)**:
     - **UI Tier**: Client components must cleanly adapt (hide restricted navigation, buttons, cards, tabs, and action items). Never show disabled or broken UI elements for restricted accounts.
     - **API Tier**: All endpoints (`GET`, `POST`, `PUT`, `DELETE`) touching restricted features must perform server-side role and mode verification using canonical helpers (`isStudentLimited`, `getStudentMode`, etc.). They must return HTTP 403 or sanitized responses (stripping questions, solutions, scorecards, percentages, and teacher evaluations).
     - **Database Tier (`firestore.rules`)**: Direct client SDK operations must be blocked by rule expressions (`isLimitedStudent()`, ownership validation, etc.) to guarantee that browser devtools / console queries cannot bypass API guards.
  2. **Single Source of Truth (SSOT) Helper Invariant**:
     - Never use ad-hoc inline checks (`studentMode === 'limited'`, `autonomous !== true`, or custom string matching).
     - Always use canonical helper functions from `src/types/` and `src/lib/`:
       - `getStudentMode(user)` (resolves `'regular' | 'autonomous' | 'limited'`).
       - `getStudentModeSuffix(user)`.
       - `resolveRegistrationMode(regData, isAutonomous)`.
       - `isStudentLimited(caller)`.
       - `resolveParentStudentCodes(parentData)`.
       - `calculateAttendanceSummary(...)`.
       - `deriveScoreMetrics(...)`.
     - Ensure zero dead exports: Any exported helper must have active call sites or tests.
  3. **Serverless Lifecycle & Promise Await Guarantee**:
     - In Vercel serverless / edge runtime environments, process execution freezes as soon as a `NextResponse` is returned.
     - EVERY database write, cache invalidation, self-healing operation, and background sweep MUST be collected into an array and awaited (e.g. `await Promise.allSettled(healPromises)`) before returning the JSON response.
     - Never fire un-awaited `.catch(...)` mutations on Firestore documents.
  4. **Multi-Writer Entity State Synchronization**:
     - Whenever paired state fields exist (`studentMode` and `autonomous`), ALL mutation paths (admin student edit, registration approvals, bulk import, user self-updates) must write synchronized values.
     - Reading paths must tolerate legacy database variations by always passing the document through canonical normalization functions (`getStudentMode(doc)`), ensuring invalid or legacy combinations cannot bypass security rules.
  5. **Network Egress & Listener Detach Optimization**:
     - Real-time listeners (`onSnapshot`) on expensive multi-document collections MUST debounce detachment on tab visibility changes (2–5 minute delay) to prevent costly full result set re-reads on brief app switches.
     - Critical single-document listeners (`config/systemAccess`) should remain attached or utilize local memory caches.
     - Real-time streamed payloads must not exceed $30\text{ KB}$, and camera evidence must be compressed to $\le 12\text{ KB}$ and stored strictly in segregated on-demand collections (`liveExamEvidence`).
  6. **Automated Verification & Zero-Error Compilation**:
     - Run `node scripts/verify_all_business_invariants.js` and verify all tests pass (40/40+).
     - Run `npm run build` and ensure exit code 0 across all 136+ routes before committing.


### Z. High-Velocity Execution Standard (Anti-Over-Researching & Anti-Whack-A-Mole Invariant)
- **Rule**: Deliver production-grade solutions with maximum velocity by strictly eliminating speculative analysis loops and banning superficial band-aids.
- **Key Invariants**:
  1. **Zero Over-Researching (No 50-Line Read Loops)**:
     - Strictly forbidden to paginate through large files in repetitive 50-line increments.
     - Use targeted keyword queries (Select-String or exact AST inspection) to jump directly to the owning function or component.
     - Diagnose the root cause within $\\le 2$ targeted reads and proceed directly to execution.
  2. **Anti-Band-Aid & Anti-Whack-A-Mole Standard**:
     - Never apply superficial inline hacks, hardcoded constants (e.g. hardcoding maxPractices = 2), or localized conditional overrides that mask a symptom on one screen while leaving other views broken.
     - Every fix MUST resolve the root cause at the Single Source of Truth (SSOT)—the shared utility, service calculation engine, or database schema—guaranteeing complete parity across Student, Parent, and Admin views without regressions.
  3. **Lean & Rapid Verification**:
     - For intermediate code edits, verify validity in seconds using targeted checks (`npx tsc --noEmit`) instead of incurring 3-minute full Next.js production builds on every turn.
     - Execute production build verification (`npm run build`) cleanly prior to final deployment.
  4. **Proactive Transparency**:
     - If an infrastructure anomaly occurs (API idle stream timeout or server 503 capacity error), notify the user immediately rather than stalling silently in retry loops.

### AA. Strict Root-Cause & Raw-Data-Preservation Invariant (Ban on Band-Aid Scripts)
- **Rule**: Ad-hoc one-off Firestore mutation scripts (`scripts/*.js`) MUST NEVER be used as a band-aid or whack-a-mole substitute for fixing application bugs in `src/`.
- **Key Invariants**:
  1. **Root-Cause Fix in `src/` First**:
     - Every bug in grading, Question Bank, exam reports, practice, or topic mastery MUST be fixed at its root cause inside the canonical `src/services/` or `src/lib/` SSOT pipeline so the platform handles it automatically going forward.
  2. **Zero Destruction of Raw Student Data**:
     - NEVER overwrite, replace, or discard original student responses (`userAnswer`, `rawAnswer`, `answers`) with placeholder strings (e.g., `'[Reported / Disputed]'`) during submission, dispute handling, or remediation.
     - Dispute/exclusion states must be stored as non-destructive metadata (`isDisputed: true`) alongside the preserved raw student answer so re-grading remains 100% lossless and reversible.
  3. **No Silent / Unrequested Bulk Data Patches**:
     - Do not write or execute ad-hoc scripts that mutate live `reviews`, `examAttempts`, `questions`, or `studentTopicMastery` unless explicitly requested by the user for a specific historical data cleanup, and always pair any such cleanup with a pre-mutation snapshot (`scripts/db-backup.js`) plus the permanent `src/` fix.

### AC. Zero-Read Local Question Mirror Protocol (`scripts/questions-mirror.js`)
- **Rule**: NEVER run full `adminDb.collection('questions').get()` or `createPreMutationSnapshot(['questions'])` scans (90,000–107,000+ reads per run) for question-bank audits, OAR/SVG/option inspections, or bulk fixes.
- **Mandatory Workflow**:
  1. **Auto-Sync Incrementally**: Call `await loadSyncedMirror()` (or run `node scripts/questions-mirror.js sync`) so `backups/questions_mirror.ndjson` pulls ONLY questions created or updated since `lastSyncedAt` (~0 reads when nothing changed).
  2. **Audit Locally (0 Reads)**: Run all inspection, filtering, and dry-run logic in-memory against `backups/questions_mirror.ndjson` and output a `patches.json` array (`[{ id, updates }]`).
  3. **Targeted Apply & Sync**: Run `node scripts/questions-mirror.js apply patches.json` (or `applyPatches(file)`), which backs up ONLY the affected `docId`s, writes updates to Firestore, and patches the local mirror in-place.

### AB. Single Canonical Question Schema & Mandatory Full-Bank Audit Gate (`src/lib/canonicalQuestion.js` & `scripts/audit-bank.js`)
- **Rule**: Every question created or mutated MUST pass through `canonicalizeQuestion()` in [`src/lib/canonicalQuestion.js`](file:///c:/Users/Admin/.gemini/antigravity/scratch/los-next/src/lib/canonicalQuestion.js), eliminating duplicate contradictory fields permanently:
  - `options`: flat `string[]` in exact `A, B, C, D` positional order (`OTF`: `["True", "False"]`; `OAR`: `DEFAULT_ASSERTION_REASON_OPTIONS`).
  - `correctAnswer`: `"A"|"B"|"C"|"D"` (`OTF`: `"A"|"B"`; `OMC`: sorted `"A, B, C"`).
  - `correctAnswers`: present **ONLY** on `OMC` (sorted letter array); omitted on single-choice types (`OSC`, `OAR`, `OTF`).
  - `numericalValue`: omitted on non-type-in questions (all 4-option `ONE`/`OFB` convert to `OSC`).
  - `solution`: single canonical solution text; `explanation` is omitted after KaTeX-preserving reconciliation.
- **Mandatory Verification**: After ANY Question Bank mutation or batch upload, run `node scripts/audit-bank.js` (0 Firestore reads, checks all ~117k mirror docs). Never report a batch or cleanup as done unless `totalCritical === 0`, and always report advisory counts honestly.

### AD. SVG-to-Stem Consistency, Mirror-First Patching & Intra-Exam Dedup Guardrails
- **Rule**: Every question containing inline `<svg>` diagrams, ratios, or multi-part solutions must pass both automated gates (`src/app/api/admin/questions/handlers/auditConsistency.ts` + `scripts/audit-questions-mirror.js`) AND pre-exam visual/coordinate inspection:
  1. **Zero SVG Leaks & Mismatches**:
     - `<text>` labels inside `<svg>` must NEVER contain internal `#\d{2,}` template IDs (HTML numeric entities `&#...;` are allowed).
     - `<text>` labels must NEVER leak the exact or intermediate answer when the stem asks to solve for it (use `?` on the unknown segment/angle).
     - SVG measurement units (`cm`, `m`, etc.) MUST strictly match the stem's measurement units (`svg_unit_mismatch` blocked as `HIGH`).
     - Named vertices/angles in the stem (e.g., `tangent XPY`, `∠RPX`) must match the actual `<text>` labels and coordinates in the SVG.
  2. **Clean Solutions & Balanced Distractors**:
     - Forbidden boilerplate headings: `**Part 1/2/3:**` and `Step 1/2/3:`.
     - Ratio options must not contain mathematically equivalent pairs (`1:2` vs `2:4`) unless the question explicitly asks for `simplest form` / `lowest terms` / `equivalent` (clock times `HH:00` are exempt).
     - Avoid one-option-out grammatical giveaways (e.g., 3 distractors starting with `"Because ..."` while the correct answer does not).
     - When casting whole spheres/balls, solutions must show the decimal quotient before discarding the fractional remainder and must match the stem noun (`beads`/`pellets`/`ball-bearings`/`spheres`).
  3. **Intra-Exam Clone Blocking**:
     - `src/app/api/admin/exams/handlers/generate.ts` MUST run `areQuestionsTooSimilar` across all selected questions in the Pre-Flight Exam Boundary Guard so number-swapped template clones cannot enter the same exam.
  4. **Mirror-First Patching**:
     - Always apply targeted question patches via `node scripts/questions-mirror.js apply patches.json` (format: `[{ id, updates }]`) so targeted backups, Firestore writes, and `backups/questions_mirror.ndjson` stay in lockstep.
  5. **Honest Hand-Check Reporting**:
     - Never claim a bulk regex scan was a manual word-by-word read. Distinguish automated zero-read mirror checks from per-question manual checks of scheduled exams.
