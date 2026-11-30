# Higgsfield API — n8n community node

This repo builds the n8n community node package `n8n-nodes-higgsfield-api` for
the Higgsfield API (https://docs.higgsfield.ai). Read `SPEC-HIGGSFIELD.md`
before you change anything: it holds the API map, the node design, the open
questions and the milestones (M1–M5). `HANDOFF.md` lists the state of the code
and the test plan.

n8n's general rules for AI agents building community nodes come from the
official `@n8n/node-cli` template and are imported here:
@AGENTS.md

Follow the context-specific docs in `.agents/` that AGENTS.md points to (this
node uses the programmatic style: `nodes-programmatic.md`). Where this file and
AGENTS.md differ, this file wins.

## How to work with me

- I am not a software engineer. Talk to me in Polish, in plain words, and
  explain a technical term the first time you use it.
- I work on Windows, in the VS Code terminal (PowerShell). Give me commands
  that work there.
- Code, node UI texts (display names, descriptions, hints, error messages) and
  the README are in English only — n8n verification requires it.
- Work one milestone at a time. Before coding a milestone, show a short plan
  and wait for my OK.
- After every change run `npm run lint` and `npm run build` and fix every
  error before you say a task is done.
- At the end of each milestone tell me exactly how to test it in n8n: what to
  click, what to type and what result to expect.
- **Higgsfield has no sandbox: every successful generation and every Soul ID
  training costs real money.** Ask me before any test or command that can
  spend money, and say roughly how much.
- Never put real secrets (API key ID or secret) in any file. Credentials live
  only in n8n's credentials screen.
- Never run `npm publish` or `npm run release` unless I ask for it explicitly.
- If Higgsfield's docs and these files disagree, the docs win (a model's own
  page beats `openapi.json`) — tell me what you found and update
  `SPEC-HIGGSFIELD.md`.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Installs dependencies; run it first when `node_modules` is missing and after `package.json` changes. Needs Node.js 24, the newest 24.x (nvm-windows) |
| `npm run dev` | Starts a local n8n with this node at http://localhost:5678 |
| `npm run lint` | n8n linter |
| `npm run lint:fix` | Fixes what the linter can fix automatically — check the diff: it can drop `displayOptions` when it re-sorts fields |
| `npm run build` | Compiles to `dist/` |
| `npm run release` | Version bump, changelog, tag and push; GitHub Actions then publishes to npm (only when I ask) |

## n8n rules (needed for verification)

- Programmatic style: one `Higgsfield` node with `execute()`, resources
  (Generation, Studio, Model, Soul ID, Preset, Usage, File) in
  `nodes/Higgsfield/resources/<resource>/{description,execute}.ts`, shared
  helpers in `nodes/Higgsfield/shared/`, list searches in
  `nodes/Higgsfield/methods/listSearch.ts`.
- `shared/models.ts` is the model catalog (83 workflows: tasks, media field per
  role, audio switch, notes, docs slug). When Higgsfield adds or changes a model,
  update it from the model's docs page (index: https://docs.higgsfield.ai/docs/llms.txt)
  and note the date at the top of the file.
- Waiting uses `sleep` from `n8n-workflow`. No `setTimeout`/`setInterval`, no
  `process.env`, no file system, nothing in `dependencies`.
- Throw only `NodeApiError` or `NodeOperationError`, always with `itemIndex`.
  All API calls go through `higgsfieldApiRequest()` in `shared/transport.ts`.
- The presigned upload `PUT` uses `this.helpers.httpRequest` (no credentials).
- Credential type name `higgsfieldPlatformApi` (not `higgsfieldApi`, which the
  other Higgsfield package probably uses; credential names are global in n8n).
- Codex categories must come from the allowed list (we use
  `Marketing & Content`).
- UX guidelines:
  https://docs.n8n.io/connect/create-nodes/build-your-node/reference/ux-guidelines.md
  — Title Case display names; sentence case actions (no capitalised product
  names inside actions: the linter rejects "Soul ID"), descriptions and hints;
  boolean descriptions start with "Whether"; fields in a fixed collection
  sorted by display name.
- Verification guidelines:
  https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines.md
  After publishing, `npx @n8n/scan-community-package n8n-nodes-higgsfield-api`
  must pass.

## Higgsfield API essentials

- Base URL `https://api.higgsfield.ai`. Auth header:
  `Authorization: Key {key_id}:{key_secret}` (keys from console.higgsfield.ai).
- Generation is async: `POST /{model_id}` → `request_id`; poll
  `GET /requests/{id}/status` until `completed`, `failed`, `nsfw` or
  `canceled`. Headers `Idempotency-Key`, `Hf-Expires-After`; query
  `hf_webhook`. Price first: `POST /estimate/{model_id}`.
- Soul ID: `/v1/custom-references` (create, get, list, delete). Styles:
  `GET /v1/text2image/soul-styles/v2`. Uploads:
  `POST /files/generate-upload-url` then `PUT` to the returned URL.
- Docs index for agents: https://docs.higgsfield.ai/docs/llms.txt — each
  model's page (docs.higgsfield.ai/docs/models/…) is the source of truth for
  its endpoint and inputs.

## Definition of done for each milestone

1. `npm run lint` and `npm run build` pass.
2. I have tested it in `npm run dev` against the real API (within the budget I
   agreed to).
3. The README covers the change (in English).
4. The work is committed with a clear message.
