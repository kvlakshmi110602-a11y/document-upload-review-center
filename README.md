# Document Upload & Review Center

An accessible, full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer) for uploading sample insurance documents and working them through a review queue — with **fictional sample data only**. Uploads record file *metadata* (name, size, category); no real file content is sent, stored, or shown. No real customer, employer, or proprietary data.

![Architecture diagram](docs/architecture.svg)

## Features
- Upload form with a real file picker: the browser reads the chosen file's name and size, then the server re-validates everything (PDF/PNG/JPG only, 10 MB max, known category, `POL-SAMPLE-###` policy reference, uploader name)
- Review queue table with status/category filters and text search across ID, file name, policy reference, and uploader
- Status workflow enforced as a state machine on the server: `Uploaded → In Review → Approved / Needs Info / Rejected`, and `Needs Info → Uploaded` for re-uploads; Approved and Rejected are final, and illegal jumps return `422` with the allowed next steps
- Reviewer notes are required for Needs Info and Rejected, so customers always know what to fix; every change appends to a per-document history timeline
- Summary header: total documents, queue size (Uploaded + In Review), needs-info count, approved rate
- Accessible UI (WCAG): every field labelled, `role="alert"` error summary, live-region summary, status always in text (never color-only), visible focus
- REST API with JSON validation and a payload-size guard; new sample documents get `DOC-####` IDs
- Shared logic (`lib/documents.js`) used by the API and covered by tests

## Tech stack
React.js, TypeScript, JavaScript (ES6+), HTML5, CSS3, Node.js (built-in `http` REST API), REST APIs, WCAG accessibility. Tests use Node's built-in test runner; the same logic is structured for Jest / React Testing Library in a larger app.

## Architecture / flowchart
```mermaid
flowchart LR
  A[Upload UI<br/>React + TypeScript] -->|POST /api/documents<br/>metadata only| B[Validation<br/>type · size · category]
  B -->|422 field errors| A
  B --> C[(Sample document<br/>records + history)]
  C --> D[Review queue<br/>filter · search]
  D -->|PATCH /api/documents/:id/review| E{State machine}
  E --> F[Approved]
  E --> G[Needs Info<br/>note required]
  E --> H[Rejected<br/>note required]
  G -->|re-upload| C
```

## Run it (zero install)
```bash
node server/server.js
# open http://localhost:3006
```
The Node server serves a demo page (`public/index.html`) plus the API, so it runs with no dependencies. The React/TypeScript source for the same center lives in `src/` (`App.tsx`, `components/DocumentCenter.tsx`, `types.ts`).

Try it: pick any small PDF/PNG/JPG (only its name and size are used), upload it, filter the queue to **Uploaded**, start its review, then try **Needs Info** without a note — the API rejects it — and again with a note to see the history timeline grow.

## API
- `GET /api/meta` — categories, statuses, allowed transitions, max file size
- `GET /api/documents?status=&category=&q=` — filtered sample documents (newest first) plus queue summary
- `POST /api/documents` — add upload metadata → `201 { ok, document }` or `422 { ok: false, errors }`
- `PATCH /api/documents/DOC-####/review` — `{ status, note }` → `200 { ok, document }`, `422` for illegal transitions/missing notes, `404` for unknown IDs
- `GET /api/health` — `{ status: "ok", sampleDataOnly: true }`

## Tests
```bash
npm test   # node --test tests/documents.test.js
```
Covers upload validation (type, size, category, sample policy reference), add-without-mutation on invalid input, the full transition table including terminal states, required reviewer notes, history appends, filtering/search, summary math with an empty-list guard, and size formatting.

## What this demonstrates
A server-enforced workflow state machine (the client can suggest, the API decides), defense-in-depth file validation without storing real files, audit-history design, derived queue metrics from one source of truth, and accessible status communication — the core patterns behind insurance document intake and claims-evidence review tools.
