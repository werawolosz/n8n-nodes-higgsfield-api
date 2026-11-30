# SPEC — Higgsfield API node for n8n (v0.1)

Status: v0.1 code written (2026-11-18), extended to the whole API on 2026-11-19
(§10), not yet run against the real API — see `HANDOFF.md`. Facts checked on 2026-11-18 against docs.higgsfield.ai (shared
guides, `openapi.json`, model pages) and open.higgsfield.ai (Soul ID reference).
When Higgsfield's docs disagree with this file, the docs win — update this file.
Higgsfield's own rule: the model page is authoritative for a model's endpoint and
schema; `openapi.json` is supplementary and is not the model catalog.

## 0. Why a node, and why this one

- Without a node, one generation in n8n takes an HTTP Request (submit), a Wait or
  a polling loop, another HTTP Request (status), and two more requests for every
  local file (presigned upload). The node does this in one step.
- `n8n-nodes-higgsfield` already exists (GitHub `kingsleyken8-arch/n8n-nodes-higgsfield`,
  releases 0.1.0 and 0.1.1 on 2026-11-01, built with `@n8n/node-cli` 0.54). It has
  Generate (Soul Standard, Kling 2.5 Turbo Pro/Standard, Hailuo 2.3 Standard, plus a
  custom model path and extra JSON), Get Status with waiting, Cancel, Delete, file
  download, an idempotency key, the `$execution.resumeUrl` webhook pattern and
  "usable as tool". Its README describes no file upload, no Soul ID, no cost
  estimate and none of the newer models.
- This node must be clearly different, and the README says how (section
  "How this node differs"):
  1. **Soul ID**: train, get, list and delete characters; wait for training.
  2. **Binary inputs**: files from earlier nodes are uploaded for you (File → Upload,
     and automatically inside Generate and Soul ID → Create).
  3. **Cost control**: Estimate Cost, and a **Max Cost (USD)** option that estimates
     before generating and stops if the price is too high. Nothing is charged.
  4. **Soul 2 with dropdowns**: Soul ID and Style picked from lists loaded from the
     account.
  5. **Current models**: a curated list of about 25 models (Kling 3.0, Seedance 2.5,
     Soul 2, Soul Cinema…) plus any model by ID.
  6. Queue-full handling (`429 account_queue_full`), data retention option,
     clear error messages with the correlation ID.
  7. v0.2: a Trigger node that verifies Higgsfield's webhook signatures.

## 1. Package

- Proposed npm name: `n8n-nodes-higgsfield-api`. Check on npmjs.com that it is free.
  Fallback: `@werawolosz/n8n-nodes-higgsfield` (needs
  `"publishConfig": { "access": "public" }`).
- Repo: `werawolosz/n8n-nodes-higgsfield-api`.
- Node: `Higgsfield`, **programmatic style** (`execute()`), because it polls,
  uploads to presigned URLs, reads and writes binary data and checks cost before
  generating. `usableAsTool: true`.
- Credentials: `higgsfieldPlatformApi`, display name "Higgsfield API".
  Do **not** use `higgsfieldApi`: credential type names are global in n8n and the
  existing package probably uses that name.
- Resources in v0.1: Generation, Studio, Model, Soul ID, Preset, Usage, File (§10).
- Trigger node `Higgsfield Trigger`: v0.2 (section 6).

## 2. API basics

- Base URL: `https://api.higgsfield.ai`. Older doc pages still show
  `https://platform.higgsfield.ai` (estimate example, legacy intro); the node uses
  `api.higgsfield.ai` only.
- Auth: `Authorization: Key {key_id}:{key_secret}`. Legacy `hf-api-key` /
  `hf-secret` headers exist; the node does not use them. Credentials come from the
  Higgsfield Console (console.higgsfield.ai). 401 body: `{"detail": "Invalid credentials"}`.
- The API account is separate from a higgsfield.ai app plan: its own prepaid USD
  balance, billed per generation. Funds expire one year after they are added.
  Third-party guides say the minimum top-up is $5 (confirm in the Console).
- **No sandbox.** Every successful generation costs money. Failed and `nsfw`
  requests are not charged (the reserved amount comes back); a canceled queued
  request is refunded.
- Generation is asynchronous:
  1. `POST /{model_id}` with JSON input → `{ status: "queued", request_id,
     status_url, cancel_url, expires_after }`. Use the returned URLs.
  2. `GET /requests/{request_id}/status` until a terminal status.
  3. Statuses: `queued` (cancelable), `in_progress`, and terminal `completed`,
     `failed` (may carry `error`), `nsfw`, `canceled`.
  4. Completed output: images → `images: [{ url }]`; video → `video: { url }`;
     audio → `audio: { url }` and `audios: [{ url }]`; `expires_at`. Some video and
     3D operations add `zip`, `mov`, `jsx`, `fbx` or `ply` artifacts.
- Request headers: `Idempotency-Key` (1–255 visible ASCII, UUID recommended; a
  retry with the same key returns the original request), `Hf-Expires-After`
  (seconds, min 3600, max = account retention, can only shorten; out of range →
  422).
- Query parameter `hf_webhook`: URL-encoded HTTPS endpoint that receives the result.
- Response header `X-Correlation-ID` on every response — show it in error details.
- Retention: request files and data are kept 7 days after the request finishes,
  then deleted (`expires_at`). `DELETE /requests/{id}` deletes them at once.
- Concurrency limits depend on the account and model. Requests above the limit are
  accepted as `queued`. When the account queue is full: `429` with `Retry-After`
  and `detail: { code: "account_queue_full", message, retryable, limit,
  retry_after_seconds }`; nothing is created or charged; resubmit with the same
  `Idempotency-Key`. `503 admission_control_unavailable` (`retryable: true`):
  retry with backoff. No rate-limit headers on success.
- Error statuses: 400 (fix request), 401, 403 (add funds; `Cache-Control: no-store`
  for a disabled or expired key), 404 (not found, other account, or no access to a
  model), 409 (request not finished), 422 (validation; `detail` may be a list),
  423 (model locked — later), 429, 500 (retry with backoff), 503 (later).
  Synchronous errors: `{ detail }`. Terminal failures: `{ status, request_id, error }`.

## 3. Credentials — `higgsfieldPlatformApi`

| Field | Type | Notes |
| --- | --- | --- |
| API Key | password | Full `key-id:key-secret` value the Console shows when a key is created (the Console gives one combined value, not two fields) |

The notice above the fields and the README (Credentials, Errors) tell users to copy the full value when the key is created, that the name in the key list is not the key, and to create a new key if the value is lost.

v0.2 adds an optional Webhook Signing Secret (`whsec_…`, Console → Settings; only
organization admins can reveal it) for the Trigger. v0.1 has no such field.

- `authenticate`: generic, header `Authorization` =
  `=Key {{$credentials.apiKey.trim()}}`. Credential test has a 401 rule with a hint about the colon format.
- `test`: `GET /v1/custom-references/list?page=1&page_size=1` — free, read-only.
  To check in M1: the Soul ID reference page shows legacy headers in its examples;
  the shared auth page says `Authorization` works for all endpoints.
- Documentation URL: the README section "Credentials".

## 4. Resources and operations

### 4.1 Generation

| Operation | Endpoint |
| --- | --- |
| Generate | `POST /{modelId}` |
| Generate Soul Image | `POST /higgsfield-ai/soul/v2/standard` |
| Get | `GET /requests/{requestId}/status` |
| Cancel | `POST /requests/{requestId}/cancel` |
| Delete | `DELETE /requests/{requestId}` |
| Estimate Cost | `POST /estimate/{modelId}` |

#### Generate (any model)

Fields:

- **Model** (resource locator, required):
  - From List: `listSearch` over the curated list in `models.ts` (section 4.1.1),
    searchable, label like `Seedance 2.5 · Image to Video`.
  - By ID: e.g. `bytedance/seedance-2.5/image-to-video`. The node strips a leading
    `/` and a leading `https://api.higgsfield.ai/`, and rejects spaces and `?`.
- **Prompt** (string, 4 rows, optional) → `prompt` when not empty.
- **Media Inputs** (fixed collection, multiple values):
  - Parameter Name (e.g. `image_url`, `video_url`, `audio_url`), hint: "Use the
    name from the model's API page".
  - Source: URL or Binary File.
  - URL / Input Binary Field (default `data`). Binary files go through the upload
    flow (4.4) and the node sends the returned `public_url`.
  - Send as List (boolean, default false): entries with this on and the same name
    are sent as one array.
- **Parameters (JSON)** (json, default `{}`): any other model input, e.g.
  `{"duration": 5, "resolution": "720p", "aspect_ratio": "9:16"}`.
  Merge order: JSON, then Prompt, then Media Inputs (explicit fields win).
- **Wait for Result** (boolean, default true).
- **Options** (collection):
  - Download Output (boolean, default false; only with Wait for Result): every
    output URL becomes binary data. Put Output in Field (default `data`): first
    file in `data`, then `data_1`, `data_2`… File name `{requestId}-{n}.{ext}`,
    extension from the content type or URL.
  - Max Cost (USD) (number, optional): the node calls Estimate Cost first and stops
    with a clear message (estimate vs limit) before submitting if `usd` is higher.
  - Webhook URL → `hf_webhook`. Must start with `https://`. Hint: use
    `{{ $execution.resumeUrl }}` with a Wait node ("On Webhook Call"), and turn off
    Wait for Result. A localhost n8n cannot receive it.
  - Idempotency Key (string). If empty, the node makes a UUID per item and reuses
    it for its own retries (429, timeouts). Node checks 1–255 visible ASCII.
  - Keep Data For (Hours) (default 24 when added) → `Hf-Expires-After` = hours ×
    3600. Node checks ≥ 1.
  - Poll Interval (Seconds) (default 2, min 2): first interval; grows ×1.5 with
    jitter up to 10 s, as Higgsfield's polling guide recommends (start at 2 s,
    at most 10 s). Soul ID training checks grow up to 30 s.
  - Max Wait (Minutes) (default 15).

Behaviour:

- Submission: on `429 account_queue_full` wait `Retry-After` and resubmit with the
  same Idempotency-Key, at most 3 times and within Max Wait. On 503 or 500 retry
  with backoff, at most 3 times. Never retry 400/401/403/404/422/423.
- Waiting: poll the status endpoint with `sleep` from `n8n-workflow` (n8n-nodes-base
  does this, e.g. Discord). No `setTimeout` (community-node lint restricts timer
  globals — confirm the rule name in M1).
- Terminal `failed` / `nsfw` / `canceled`: throw a `NodeOperationError` with the
  API `error` text and the request ID (Continue On Fail returns it as an item).
- Max Wait reached: return the current status with `waitTimedOut: true` and a hint
  to use Get later. No error — the generation keeps running and may still be charged.
- Output: the API response plus `model` (model ID), `outputUrls` (all output URLs in
  one list) and, if Max Cost was used, `estimatedUsd`.
- Long video on n8n Cloud may hit the plan's execution time limit; the README
  recommends the webhook + Wait pattern there.

#### 4.1.1 Curated model list (`models.ts`, checked 2026-11-18) — superseded by §10.1

The list below was the first draft. `models.ts` now holds all 83 generation
workflows (§10.1).

Image:

| Label | Model ID | Source |
| --- | --- | --- |
| Soul 2 · Text to Image | `higgsfield-ai/soul/v2/standard` | docs models/soul-2/generate |
| Soul Cinema · Text to Image | `higgsfield-ai/soul/cinema` | docs models/soul-cinema |
| Soul · Text to Image | `higgsfield-ai/soul/standard` | docs models/soul-standard/generate, openapi.json |

Video:

| Label | Model ID | Source |
| --- | --- | --- |
| Seedance 2.5 · Text to Video | `bytedance/seedance-2.5/text-to-video` | docs models/seedance-2-5 |
| Seedance 2.5 · Image to Video | `bytedance/seedance-2.5/image-to-video` | same |
| Seedance 2.5 · Reference to Video | `bytedance/seedance-2.5/reference-to-video` | same |
| Seedance 2.5 · Video Edit | `bytedance/seedance-2.5/video-edit` | same |
| Seedance 2.5 · Video Extend | `bytedance/seedance-2.5/video-extend` | same |
| Seedance 2.0 · Image to Video | `bytedance/seedance-2.0/image-to-video` | open.higgsfield.ai model page |
| Kling 3.0 Turbo · Text to Video | `kling-video/v3.0-turbo/text-to-video` | docs models/kling-3 |
| Kling 3.0 Turbo · Image to Video | `kling-video/v3.0-turbo/image-to-video` | same |
| Kling 3.0 Standard · Text to Video | `kling-video/v3.0/std/text-to-video` | same |
| Kling 3.0 Standard · Image to Video | `kling-video/v3.0/std/image-to-video` | same |
| Kling 3.0 Pro · Text to Video | `kling-video/v3.0/pro/text-to-video` | same |
| Kling 3.0 Pro · Image to Video | `kling-video/v3.0/pro/image-to-video` | same |
| Kling 3.0 4K · Text to Video | `kling-video/v3.0/4k/text-to-video` | same |
| Kling 3.0 4K · Image to Video | `kling-video/v3.0/4k/image-to-video` | same |
| Kling 2.5 Turbo Pro · Text to Video | `kling-video/v2.5-turbo/pro/text-to-video` | openapi.json |
| Kling 2.5 Turbo Pro · Image to Video | `kling-video/v2.5-turbo/pro/image-to-video` | same |
| Kling 2.5 Turbo Standard · Image to Video | `kling-video/v2.5-turbo/standard/image-to-video` | same |
| Hailuo 2.3 Standard · Text to Video | `minimax/hailuo-2.3/standard/text-to-video` | same |
| Hailuo 2.3 Standard · Image to Video | `minimax/hailuo-2.3/standard/image-to-video` | same |

- The docs list 84 workflows (17 image, 67 video); the rest is reachable By ID.
  Families from the docs catalog not in the list yet: Kling 2.6, Kling 2.6 / 3.0
  Motion Control, Kling O3, Kling Omni, Wan 2.6/2.7/3.0/3.0 Prime, Happy Horse
  1.0/1.1, MiniMax H3, LTX-2.5, PixVerse V6, Grok Imagine Video 1.5, Genjutsu,
  Cinema Studio 4.0, Marketing Studio Image, Ads Studio, Grok Image 2.0, Recraft
  V4.1, Qwen Image 3, Ideogram 4.0, Z-Image Turbo. Kling 4.0 is on
  open.higgsfield.ai but not in the docs catalog yet.
  Add a model to the list only after reading its own docs page.
- M2 checks every list entry with Estimate Cost (free if the assumption in §7 holds).
- Known input names (from the model pages; values differ per model, so the node
  does not offer typed enums here): Kling 2.5 → `prompt`, `image_url`,
  `duration` 5|10, `cfg_scale` 0–1, `negative_prompt`; Hailuo 2.3 → `prompt`,
  `image_url`, `duration` 6|10, `prompt_optimizer`; Seedance 2.5 image-to-video
  (example input on its model page) → `image_url`, `duration`, `resolution`,
  `bitrate_mode`, `generate_audio`.
  These go in the README as examples.

#### Generate Soul Image (Soul 2, typed)

`POST /higgsfield-ai/soul/v2/standard`. Inputs (docs models/soul-2/generate):

| Field | API name | Type / values | Default |
| --- | --- | --- | --- |
| Prompt* | `prompt` | string | — |
| Aspect Ratio | `aspect_ratio` | `9:16`, `16:9`, `4:3`, `3:4`, `1:1`, `2:3`, `3:2` | `1:1` |
| Resolution | `resolution` | `720p`, `1080p` | `720p` |
| Batch Size | `batch_size` | 1 or 4 | 1 |
| Soul ID | `custom_reference_id` | resource locator: From List (`listSearch` on `/v1/custom-references/list`, only `completed` and, if the list returns it, `model_version` `v2`; label = name) or By ID (UUID) | none |
| Soul ID Strength | `custom_reference_strength` | 0–1, shown only with a Soul ID | 1 |
| Style | `style_id` | resource locator: From List (`/v1/text2image/soul-styles/v2`, label = name, description in the list) or By ID (UUID) | API default |
| Seed | `seed` | integer 1–1,000,000; empty = omitted (never send `null`, it is rejected) | random |
| Enhance Prompt | `enhance_prompt` | boolean | false |

- `style_strength` is left out: the docs say it has no effect.
- With a Soul ID the node checks strength > 0 (the runtime fails on 0), and for a
  By ID value it first calls `GET /v1/custom-references/{id}` (free) and stops if
  the status is not `completed` or the version is not `v2`.
- The docs describe no image-reference input for Soul 2.
- Short prompts in the general style may be enhanced even with Enhance Prompt off
  (docs note) — say so in the field hint.
- Same Wait for Result and Options as Generate.

#### Get

`GET /requests/{requestId}/status`. Request ID (UUID, node checks format).
Options: Wait for Result (default false), Download Output, Put Output in Field,
Poll Interval, Max Wait. 404 → "No request with ID … on this account".

#### Cancel

`POST /requests/{requestId}/cancel`. 202 (no body) → output
`{ requestId, canceled: true }`. 400 → "Generation already started and can no
longer be canceled".

#### Delete

`DELETE /requests/{requestId}`. 200 `{ request_id, status: "deleted" }` (also when
already deleted) → output `{ requestId, deleted: true }`. 409 → "Request is still
queued or in progress. Cancel it or wait until it finishes". 503 → "Deletion is
temporarily unavailable; try later". Billing records are kept (hint).

#### Estimate Cost

`POST /estimate/{modelId}` with the same body as Generate (Model, Prompt, Media
Inputs, Parameters JSON; binary media inputs are uploaded first, which is free). Docs example response:
`{ "credits": "1.500", "usd": "0.094" }` (strings). Output
`{ model, usd: number, credits: number, raw }`. The docs say the estimate for the
authenticated account is the authoritative amount.

Found in testing (2026-11-19, Kling 2.5 Turbo with `duration: 7`): the estimate can
also answer with a rate instead of a price, undocumented:
`{"type":"description","pricing_description":"Standard self-serve rates in USD per video second: 720p: $0.0315. Total price = selected rate × output duration in seconds."}`.
The node then works out `usd` = rate for the body's `resolution` (or the only rate
listed) × `duration`, and adds `priceIsExact: false` and `pricingDescription`. When
it can't (no duration, or several rates and no resolution), `usd` is null. Max Cost
stops with "only a rate" instead of submitting; Compare Costs ranks worked-out
prices and lists the rest apart with the description.

Cinema Studio 4.0 (test 23, body without duration/resolution) answered with a
token-metered description: billable video tokens = ceil((input video s + generated
video s) × width × height × 24 fps / 1024), $0.0214 per 1,000 tokens at 480p/720p
without video input, $0.01284 with video input. The node does not compute this (output
width × height is not known exactly); `usd` stays null and Max Cost stops. Open
question: does the estimate return a number when duration and resolution are sent?
If yes, the description is only a fallback for incomplete bodies.

Compare Costs checks the task's required media first (Image to Video: start image;
Motion Control: start image and source video) and stops once with a clear message,
instead of one identical 422 per model. Validation messages drop the `body.` prefix
and an empty location.

Usage (`GET /models/usage`) works on a self-serve account (test 25), not only Enterprise.

Task and Model: the Model resource locator has `loadOptionsDependsOn: ['task']`, so
changing Task clears it; Generate and Estimate Cost also refuse a catalog model whose
`tasks` do not include the chosen Task (Task "All Models" and By ID models are not
checked). The model list description starts with the media the model takes
("Takes: start image, end image" or "Prompt only").

### 4.2 Soul ID (character training)

| Operation | Endpoint |
| --- | --- |
| Create | `POST /v1/custom-references` |
| Get | `GET /v1/custom-references/{referenceId}` |
| Get Many | `GET /v1/custom-references/list` |
| Delete | `DELETE /v1/custom-references/{referenceId}` |

Create — body (docs models/soul-id/create-character):

- `name`* — max 100 characters (node checks).
- `model_version` — `v1` | `v2` | `cinema`, API default `v1`. The node defaults to
  **`v2`** (Soul 2) and explains the pairing in the hint: `v1` → Soul
  (`higgsfield-ai/soul/standard`), `v2` → Soul 2, `cinema` → Soul Cinema.
- `input_images`* — 1 to 100 items `{ type: "image_url", image_url }`, public URI
  of 1–2083 characters. UI: Images Source = URLs (one per line or a list
  expression) or Binary Files (comma-separated binary field names, or "All Binary
  Fields of the Item"); binary files are uploaded first (4.4). Node checks the
  1–100 count before uploading anything.
- Options: Wait for Training (default false), Poll Interval (default 15 s),
  Max Wait (default 30 min; Higgsfield's CLI waits up to 30 min).
- Response: `id`, `name`, `model_version`, `status`, `thumbnail_url`,
  `created_at`, `in_progress_at`, `fail_reason`. Statuses: `not_ready`,
  `queued`, `in_progress`, `completed`, `failed`. No `request_id`.
- 429 with `Retry-After` when the account already has the maximum number of
  references in training (nothing charged) → message with the wait time.
- Training is paid (price not in the docs; third-party sources say about $2.50 —
  unverified). Idempotency is not documented, so **the node never retries
  Create automatically** — a retry could train (and charge) twice.
- Training on a person's photos: README asks users to use only photos they have
  the right to use (their own or with consent).

Get — Reference ID (UUID). Adds `reference_media: [{ id, media_url }]`. Option
Wait for Training. 422 for a bad UUID → clear message.

Get Many — `page` (from 1), `page_size` (default 20). Response
`{ total, page, page_size, total_pages, items }`. Return All / Limit; the node
pages while `page < total_pages`. Filters (client-side): Status, Model Version.

Delete — 204 no body → `{ referenceId, deleted: true }`.

### 4.3 Soul Style — replaced by Preset (§10.4)

Get Many — `GET /v1/text2image/soul-styles/v2` → one item per style
`{ id, name, description, preview_url }`. Return All / Limit (client-side).
Only the v2 list is documented.

### 4.4 File

Upload — turns a binary file into a URL the models accept.

1. `POST /files/generate-upload-url` `{ content_type }` → `{ public_url,
   upload_url, content_type, upload_headers }` (`upload_headers` has
   `Content-Type` and `x-amz-tagging`, e.g. `retention=temporary`).
2. `PUT upload_url` with exactly `upload_headers` and the raw file. Use
   `this.helpers.httpRequest`, **never** the authenticated helper: Higgsfield
   credentials must not reach the storage URL. The upload URL expires after 1 hour.
3. Output `{ publicUrl, contentType, fileName }`.

- Input Binary Field (default `data`). Content type from the binary's `mimeType`;
  accepted: `image/jpeg`, `image/jpg`, `image/png`, `image/webp`, `image/gif`,
  `audio/wav`, `audio/x-wav`, `video/mp4`. Anything else → stop with "convert to
  …" hint. The content type of step 1 and step 2 must match.
- The same helper (`uploadBinary()` in `shared/upload.ts`) serves Generate and
  Soul ID → Create.
- Not documented: size limits, how long `retention=temporary` files live, which
  public URL hosts are accepted directly (§7).

## 5. Implementation notes

- Folder layout: `nodes/Higgsfield/Higgsfield.node.ts`, `resources/<resource>/…`
  (description + execute per operation), `shared/transport.ts`
  (`higgsfieldApiRequest()` with error mapping), `shared/upload.ts`,
  `shared/wait.ts` (polling), `shared/models.ts`, `methods/listSearch.ts`
  (`searchModels`, `searchSoulIds`, `searchSoulStyles`).
- Error mapping in `transport.ts`: read `detail` (string, list of validation
  errors, or object with `code`/`message`); message = short sentence in plain
  English, description = API detail + `X-Correlation-ID` + request ID when known;
  `itemIndex` always set. 403 → "Your Higgsfield API balance may be empty, or the
  key is disabled. Add funds in the Higgsfield Console". 404 on Generate → "Model
  not found or not available to this account". 423 → "Model is temporarily
  locked; try later".
- No runtime dependencies, no `process.env`, no file system. Binary in/out via
  `this.helpers`.
- Every item gets `pairedItem`. Continue On Fail returns `{ error, requestId? }`.
- UI text in English, Title Case labels, Sentence case descriptions, placeholders
  starting with "e.g.", secrets as password fields.
- Icon: square SVG, light and dark. Logo from Higgsfield's official brand
  materials only, after checking the brand rules (§7); otherwise a neutral icon.
- Codex categories: `AI`, `Marketing`; aliases: `video`, `image`, `soul`,
  `kling`, `seedance`.

## 6. Out of scope for v0.1

- (Higgsfield Trigger moved into v0.1 on 2026-11-19 — §9.)
- **Usage → Get (v0.2 candidate)**: `GET /models/usage` (documented under
  Enterprise API) returns completed generations and their estimated USD cost per
  time bucket and model. Query: `start`, `end` (ISO 8601, at most 31 days),
  `timeframe` (`hour` | `day` | `week` | `month`), `bound_to_timeframe`, `model`,
  `expand` (`auth_method` = per API key), `page`, `limit` (max 100). Response:
  `time_series[]` (`bucket`, `results[]` with `model`, `unit`, `quantity`,
  `unit_price`, `cost`, `currency`, `auth_method`), `total`, `page`, `limit`.
  Check in testing whether a non-Enterprise account can call it.
- A dynamic model list from the API (`GET /models` is mentioned by a third-party
  library but not documented by Higgsfield).
- Typed forms for every model, Marketing Studio / Ads Studio flows, 3D, audio
  models, Enterprise features (organizations, training opt-out, key management).
- The Higgsfield MCP route (uses higgsfield.ai plan credits, not the API balance).

## 7. Open questions (check in M1–M2, ask Higgsfield on Discord if unclear)

1. Does `Authorization: Key …` work on `/v1/custom-references*` and
   `/v1/text2image/soul-styles/v2`?
2. Is Estimate Cost free and available for every model path? Does it work on
   `api.higgsfield.ai` (the docs example uses `platform.higgsfield.ai`)? Is there
   an estimate for Soul ID training?
3. Does the custom-references list return `model_version`? What is the maximum
   `page_size`?
4. Are Soul IDs trained in the higgsfield.ai app visible to the API account?
   (Separate accounts and billing, so probably not.)
5. Style lists for Soul v1 and Soul Cinema?
6. Upload limits (size, duration), lifetime of `retention=temporary` files, and
   which public URL hosts are accepted directly.
7. `openapi.json` describes `higgsfield-ai/soul/standard` with `num_images` 1–4 and
   resolution `2K`/`4K`; its model page says `batch_size` 1 or 4. Which is right?
   (The node offers Soul v1 only via Generate, so this does not block v0.1.)
8. May the node use the Higgsfield logo? Where are the brand assets?
9. Is `GET /models` a supported endpoint? If yes → dynamic model list in v0.2.

## 8. Milestones

| Milestone | Scope | Cost | Done when |
| --- | --- | --- | --- |
| M1 | Scaffold (`npm create @n8n/node@latest`, programmatic, Start from scratch), credentials with test, empty node, package metadata, `LICENSE.md` copyright line, remove template examples, `.github/workflows/publish.yml` | $0 | Credential test passes with a real key |
| M2 | File → Upload; Generation → Estimate Cost; Soul Style → Get Many; `models.ts` + `searchModels`; estimate every curated model | $0* | Upload returns a working `publicUrl`; every list entry estimates without 404 |
| M3 | Generation → Generate, Get, Cancel, Delete; waiting, Download Output, Max Cost, webhook, idempotency, retention; error mapping | ≈ $0.01 (Soul 2, 720p, batch 1) | An image comes back as binary; Max Cost stops a too-expensive request; Delete works |
| M4 | Soul ID → Create, Get, Get Many, Delete; Generate Soul Image with Soul ID and Style lists | one training (price unknown) + a few images | A trained Soul ID appears in the list and is used in a Soul 2 image |
| M5 | Verification polish: README (operations, credentials, "How this node differs", cost and retention notes, examples), example workflows, icon, codex, lint clean, checklist | — | `npm run lint` clean, checklist passes, `npx @n8n/scan-community-package` passes after release |

\* if Estimate Cost is free (§7.2).

Test log: one list per milestone (test number, result, full error text with
`X-Correlation-ID`), handed to the agent at once, as in the InPost project.

Example workflows for the README (`examples/`):

1. `soul-character-to-video.json` — Soul ID (existing) → Generate Soul Image →
   Generate (Seedance 2.5 image-to-video, Max Cost set) → download.
2. `webhook-and-wait.json` — Generate with Wait for Result off and
   `{{ $execution.resumeUrl }}` → Wait (On Webhook Call) → Get.

## 9. Webhooks and the Trigger (checked 2026-11-19; implemented 2026-11-19 in v0.1)

What Higgsfield offers (docs: how-to/webhooks, concepts/polling, help/faq,
enterprise/organizations):

- Webhooks are **per request only**: whoever submits a generation adds
  `hf_webhook=<https URL>`. There is no account- or organization-wide webhook
  and no event subscription. The Console only holds the signing secret (one per
  account or organization; created on first reveal, only org admins can reveal
  or rotate it).
- Deliveries: POST when a request reaches `completed`, `failed` or `nsfw`. No
  event for `canceled` or progress. Envelope: `request_id`, `status`, `error`,
  `payload` (+ `expires_at` in some examples); `payload.images[]`,
  `payload.video`, `payload.audio` with `url` and `content_type`, plus `zip`,
  `mov`, `jsx`, `fbx`, `ply` for some operations. `failed`: error string,
  `payload` null. `nsfw`: `error` and `payload` null.
- Headers: `webhook-id` (same across retries), `webhook-timestamp`,
  `webhook-signature` (space-separated `v1,<base64>`; two signatures during a
  24-hour secret rotation). Unsigned until the secret is revealed. The legacy
  `X-Webhook-Secret-Key` header is being retired.
- Delivery: answer 2xx after recording the event; network errors and 5xx are
  retried for up to 2 hours; 4xx is never retried; duplicates are possible;
  nothing is delivered after the request's data is deleted.
- **No API endpoint lists requests or generation history** — history is only in
  the Console (shared by all keys of an organization). Generations made in the
  higgsfield.ai app belong to a separate account (plan credits, Assets) and are
  not visible to the API.

What the Trigger can therefore do: fire for every generation whose submitter
passed the Trigger's URL — the Higgsfield node (Generate → Webhook URL), any
other n8n workflow or app, or a person or system on **another Higgsfield
account** (for example a client), as long as they pass the URL. It cannot see
generations made in the higgsfield.ai app, or API generations submitted without
its URL.

Design — node `Higgsfield Trigger` (webhook, POST, answers 200 at once):

- Credential `higgsfieldPlatformApi` gets an optional **Webhook Signing Secret**
  (password, `whsec_…`). Deliveries from another account need that account's
  secret, so one Trigger (and credential) per account.
- Events (multi-select): Completed, Failed, NSFW (default: all). Other statuses
  are acknowledged with 200 and produce no execution.
- Signature: with a secret, verify per Standard Webhooks (raw body, 5-minute
  timestamp tolerance, accept any matching `v1,` signature, constant-time
  compare) and answer 401 on a mismatch (not retried). Option "Allow Unsigned
  Deliveries" (default off when a secret is set).
- Output: `request_id`, `status`, `error`, `expires_at`, the `payload` fields
  (`images`, `video`, `audio`…), `outputUrls`, `webhookId` (for deduplication)
  and `verified`. No Download Output in the trigger: downloading inside
  `webhook()` would delay the 2xx past Higgsfield's 10-second window and cause
  retries — use Generation → Get with Download Output after the trigger.
- Raw body for the signature: `request.rawBody` (n8n extends IncomingMessage),
  calling `readRawBody()` first when it is not loaded yet.
- Code: `nodes/HiggsfieldTrigger/` (`signature.ts` + node), 8 scenarios tested
  (valid, wrong, stale, rotation, lazy raw body, no secret, unsigned with and
  without Allow Unsigned, event filter, lifecycle no-ops).
- Hint in the action node's Webhook URL field: paste a Higgsfield Trigger's
  Production URL to handle results in another workflow.
- Lint (checked in `@n8n/eslint-plugin-community-nodes` 0.36.0):
  `crypto` / `node:crypto` imports are allowed; `webhook-lifecycle-complete`
  requires `webhookMethods.default` with `checkExists`, `create` and `delete`.
  Higgsfield has no webhook registration API, so these are no-ops (return true)
  with a comment saying the URL is passed per request. Ask n8n reviewers whether
  that is acceptable. `trigger-node-conventions`: name ends with `Trigger`,
  display name contains "Trigger", `inputs: []`.

Not possible with the public API (2026-11-19): a trigger for "any new video on
an account", watching the higgsfield.ai app, or listing past generations. The
only route to the app's account is the Higgsfield MCP (plan credits, Assets)
through n8n's MCP Client node, which is outside this package.

## 10. Using the whole API (added 2026-11-19)

Sources: docs.higgsfield.ai `llms-full.txt` (all model pages), model pages for
Cinema Studio 4.0, Marketing Studio Image 2.5 Flare and Genjutsu Restyle, the
image and video catalog pages, and enterprise/usage-and-billing.

### 10.1 Model catalog (`shared/models.ts`)

- All 83 generation workflows: 16 image (Soul, Soul 2, Soul Cinema, Grok Image 2.0,
  Ideogram 4.0, Qwen Image 3 ×2, Recraft V4.1 ×4, Z-Image Turbo, Marketing Studio
  Image ×3, Ads Studio) and 67 video (Cinema Studio 4.0, Genjutsu ×3, Seedance 2.5
  ×5, Seedance 2.0 ×3, Kling 3.0 ×8, Kling 3.0 Motion Control ×2, Kling O3 ×4, Kling
  Omni ×4, Kling 2.6 ×2, Kling 2.6 Motion Control ×2, Kling 2.5 Turbo ×3, Wan 3.0
  Prime ×3, Wan 3.0 ×3, Wan 2.7 ×3, Wan 2.6 ×3, HappyHorse 1.1 ×3, Happy Horse 1.0
  ×3, MiniMax H3 ×3, Hailuo 2.3 ×2, LTX-2.5 ×4, PixVerse V6 ×2, Grok Imagine Video
  1.5). Soul ID training is the 84th catalog entry (§4.2).
- Each entry: name, model ID (path), family, tasks, media fields per role, audio
  switch (`generate_audio` or Kling's `sound: on/off`), short notes, docs slug.
- Tasks: Text to Image, Image Edit, Marketing & Ads Image, Text to Video, Image to
  Video, Reference to Video, Video Edit, Video Extend, Motion Control. A model can
  have several (Grok Image 2.0, Ideogram 4.0, Cinema Studio 4.0, Grok Video 1.5).
- Media roles and the field names the models use:

| Role | Fields seen in the catalog |
| --- | --- |
| Start Image (First Frame) | `image_url`; `first_frame_url` (Kling O3, Kling Omni) |
| End Image (Last Frame) | `end_image_url`; `last_image_url` (Kling 3.0 std/pro/4k); `last_frame_url` (Kling O3, Kling Omni) |
| Reference Image | `image_urls`; `image_reference_url` (Soul, one image) |
| Source Video | `video_url`; `video_urls` with one item (Kling O3 / Omni video edit) |
| Reference Video | `video_urls` |
| Audio | `audio_url` (Wan 2.6/2.7, Grok Video); `audio_urls` (Seedance, Wan 3.0, MiniMax H3, Cinema Studio) |

  Fields ending in `_urls` take a list; others exactly one URL (the node stops on
  a second one). Models pasted By ID use `image_url`, `end_image_url`,
  `image_urls`, `video_url`, `video_urls`, `audio_url`.
- Not in typed fields (use Parameters JSON): Kling `multi_prompt`, `elements`,
  `mode`, `cfg_scale`; Wan 3.0 `file_url` / `link_url`; Recraft `colors`; LTX
  `camera_movement`, `fps`; Seedance `bitrate_mode`, `output_format`, etc.

### 10.2 Generation → Generate (changed)

- New **Task** field (default All Models); the Model list (`searchModels`) reads it
  with `getCurrentNodeParameter('task')` and shows notes + a docs link per model.
- **Media Inputs** → each entry has **Attach As** (role or Custom Parameter),
  Source (URL / Binary File). Custom keeps Parameter Name and Send as List.
- **Common Settings** (collection): Aspect Ratio, Duration (Seconds), Generate
  Audio, Negative Prompt, Resolution, Seed — free values, mapped to
  `aspect_ratio`, `duration`, `generate_audio` / `sound`, `negative_prompt`,
  `resolution`, `seed`. Generate Audio on a model without audio stops with a
  message (off is ignored).
- Body order: Parameters (JSON) → Common Settings → Prompt → Media Inputs.
- A role the model does not take stops with "<model> does not take a <role>" and
  the list of what it takes.

### 10.3 Model resource

- **Get Many**: catalog filtered by Task and a Search text → `name`, `modelId`,
  `family`, `tasks`, `mediaInputs` (role → field), `audioSwitch`, `notes`,
  `docsUrl`. Meant for AI Agents (usable as tool) and for people choosing.
- **Compare Costs**: Task (no "all"), Prompt, Media Inputs, Common Settings,
  Parameters (JSON); Options: Only These Model IDs, Include Skipped and Failed
  (default on). Binary files are uploaded once. For each model: skip if it cannot
  take a given role; else `POST /estimate/{model}`; 401/403 stop everything;
  other errors (e.g. 422 on a value the model does not accept) are listed with
  the API message. Output: priced models sorted by `usd` with `rank`, then
  skipped/failed ones.
- Depends on estimates being free (§7.2) — check in testing.

### 10.4 Studio resource

| Operation | Endpoint | Typed inputs |
| --- | --- | --- |
| Generate Ads | `POST /higgsfield/ads-studio/v1.0` | Brief (`prompt`, ≤8000), Product Images (`image_urls`, ≤10, URLs or binary), Aspect Ratio (14 values, default 1:1), Number of Ads (`batch_size` 1–8); Language (≤80), Niche (≤1000), Target Audience (≤2000). About $0.084 per image (docs: illustrative) |
| Generate Cinema Video | `POST /higgsfield/cinema-studio/4.0` | Prompt, Duration 4–30 (5), Resolution 480p/720p, Aspect Ratio (16:9, 4:3, 1:1, 3:4, 9:16, 21:9), Generate Audio; references `image_urls` ≤30, `video_urls` ≤10, `audio_urls` ≤10, ≤50 in total; Director Controls: `era`, `genre`, `light`, `pacing`, `camera_lens`, `camera_model`, `camera_aperture`, `camera_movement` (33), `color_palette` (50) — omitted = director chooses. The node checks `<<<image_N>>>` / `<<<video_N>>>` / `<<<audio_N>>>` tokens against the attached counts |
| Generate Marketing Image | `POST /marketing-studio/image` (2.0 Alpha), `/marketing-studio/image/flare` (2.5 Flare), `/marketing-studio/image/sunburst` (2.5 Sunburst) | Prompt (≤5000), Preset (`preset_id`, list from `GET /marketing-studio/image/presets`), Product Images (`image_urls` ≤16); Quality (low/medium/high; xhigh/max only 2.5 — node checks), Resolution 1k/2k/4k, Aspect Ratio (auto + 8), Moderation auto/low, Enhance Prompt (needs preset + 1–2 images — node checks) |
| Restyle Video | `POST /higgsfield/genjutsu/restyle/v1.0` | Video (URL or binary → `video_url`; ≥4 s, first 30 s used, ≤200 MiB), Style Preset (`preset_id`, list from `GET /models/higgsfield/genjutsu/restyle/v1.0/presets` → `{ model, items[{ id, name, preview_url }] }`), Reference Images ≤5, Prompt ≤10000, Resolution 480p/720p/1080p. ≈ $0.318 / $0.681 / $1.632 per source second |

All four use the shared Wait for Result and Options (Max Cost, webhook,
idempotency, retention, download).

### 10.5 Preset resource (replaces Soul Style)

Get Many with Catalog: Soul 2 Styles (`/v1/text2image/soul-styles/v2`), Soul
Styles (`/v1/text2image/soul-styles`), Marketing Studio Presets
(`/marketing-studio/image/presets`, response shape not documented — the node
accepts an array or `{ items | presets | styles | data }`), Genjutsu Restyle
Presets. The same fetch serves the Style, Preset and Style Preset dropdowns.

### 10.6 Usage resource

Get → `GET /models/usage` with `start`, `end` (ISO 8601, ≤31 days; dates without a
time zone are read as UTC), `timeframe` (Group By: hour/day/week/month),
`bound_to_timeframe`, `model`, `expand=auth_method` (Per API Key), `page`,
`limit` 100. One output item per bucket and model. Documented under Enterprise;
403 → message about access.

### 10.7 Checked locally (2026-11-19)

`tsc` and the `@n8n/node-cli` 0.53.3 ESLint config clean; 29 scenarios on a
simulated API with the real `n8n-workflow` 2.44.2 (role mapping incl. Kling O3
frames and Kling 3.0 `last_image_url`, By-ID defaults, audio switch, Compare
Costs sorting/skips/failures/403 stop with one upload, all Studio bodies and their
checks, presets, usage, list search by task, plus the earlier generation, Soul ID
and upload scenarios).

