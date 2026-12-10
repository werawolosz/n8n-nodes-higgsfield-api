# n8n-nodes-higgsfield-api

This is an n8n community node. It lets you use the [Higgsfield API](https://docs.higgsfield.ai) in your n8n workflows: all 83 image and video models (Soul, Kling, Seedance, Wan, LTX, MiniMax, PixVerse, Recraft, Ideogram and more), the Higgsfield Studios (Cinema Studio, Marketing Studio, Ads Studio, Genjutsu Restyle), cost comparison across models, Soul ID character training, presets, usage reports and file uploads. The **Higgsfield Trigger** starts a workflow when a generation finishes.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

> **Unofficial community node.** It is not affiliated with, endorsed or sponsored by Higgsfield. The node icon is not the Higgsfield logo: Higgsfield's Terms of Use (section 11.8) don't allow using its name or logo in a way that suggests endorsement without written consent, and in November 2026 Higgsfield support said it can't give that consent or brand assets.

[How this node differs](#how-this-node-differs) ·
[Installation](#installation) ·
[Credentials](#credentials) ·
[Operations](#operations) ·
[Usage](#usage) ·
[Higgsfield Trigger](#higgsfield-trigger) ·
[Example workflows](#example-workflows) ·
[Compatibility](#compatibility) ·
[Resources](#resources) ·
[Version history](#version-history)

## How this node differs

There is another community package for Higgsfield (`n8n-nodes-higgsfield`). This one adds:

- **The whole catalog**: 83 models in a searchable list, filtered by task (text to video, image to video, video edit, motion control…). Any new model also works by ID.
- **No field-name guessing**: attach a file as *Start Image*, *End Image*, *Reference Image*, *Source Video*… and the node uses each model's own field (`image_url`, `first_frame_url`, `last_image_url`, `video_urls`…).
- **Model choice**: *Model → Compare Costs* prices the same job on every model for a task, cheapest first, with free estimates. *Model → Get Many* tells an AI Agent which models fit a job and what they take.
- **Studios** with real fields: Cinema Studio 4.0 (genre, era, light, lens, camera move, color palette), Marketing Studio Image (presets), Ads Studio (1–8 ad concepts), Genjutsu Restyle (style presets).
- **Soul ID**: train, list and use characters; Soul 2 with Soul ID and style dropdowns.
- **Cost control**: Estimate Cost, and **Max Cost (USD)** on every generation — the node stops before anything is charged if the price is too high.
- **Binary inputs**: files from earlier nodes are uploaded for you.
- **Higgsfield Trigger** with webhook signature checks (Standard Webhooks), so results can be handled in another workflow.
- Usage report, data retention option, full-queue handling, and error messages with Higgsfield's own text and correlation ID.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. Package name: `n8n-nodes-higgsfield-api` ([on npm](https://www.npmjs.com/package/n8n-nodes-higgsfield-api)).

## Credentials

1. Sign in to the [Higgsfield Console](https://console.higgsfield.ai) and add funds to your API balance. The API has its own prepaid US-dollar balance, separate from a higgsfield.ai plan.
2. Create an API key and copy the full value it shows, in `key-id:key-secret` format. Copy it right away: if you lose the secret part, create a new key.
3. In n8n, create a **Higgsfield API** credential and paste the whole value into **API Key**. n8n checks it with a free, read-only request.

> **Can't find the secret?** The Console doesn't show the key ID and the secret as two separate fields. When you create a key, it shows one value with both parts joined by a colon: `key-id:key-secret`. Copy it then. The name in the key list is only a label, not the key. If you didn't save the full value, create a new key. If you have an older key as two separate values, join them with a colon.

## Operations

| Resource | Operation | What it does |
| --- | --- | --- |
| Generation | Generate | Runs any of the 83 models: pick a task and a model, attach media, set common settings |
| Generation | Generate Soul Image | Soul 2 image with optional Soul ID, style, seed |
| Generation | Get | Status and output of a generation, optionally waiting for it |
| Generation | Cancel | Cancels a generation that has not started (refunded) |
| Generation | Delete | Deletes a finished generation and its files |
| Generation | Estimate Cost | Price of a generation in USD, without running it |
| Studio | Generate Ads | Ads Studio: 1–8 ad concepts from a brief and product images |
| Studio | Generate Cinema Video | Cinema Studio 4.0: 4–30 s film-style video with director controls and references |
| Studio | Generate Marketing Image | Marketing Studio Image 2.0 Alpha / 2.5 Flare / 2.5 Sunburst with presets |
| Studio | Restyle Video | Genjutsu Restyle: restyles a video with a preset |
| Model | Get Many | The model catalog: tasks, media inputs, main options, docs link |
| Model | Compare Costs | The same job priced on every model for a task, cheapest first |
| Soul ID | Create | Trains a character from 1–100 photos (paid) |
| Soul ID | Get | One character and its training status, optionally waiting |
| Soul ID | Get Many | Your characters, with status and model version filters |
| Soul ID | Delete | Deletes a character |
| Preset | Get Many | Soul 2 styles, Soul styles, Marketing Studio presets, Restyle presets |
| Usage | Get | Completed generations and estimated cost by day/week/month and model |
| File | Upload | Uploads a binary file and returns a URL the models accept |

Trigger node: **Higgsfield Trigger** — starts a workflow when a generation finishes (Completed, Failed, NSFW).

## Usage

### Every generation costs money

Higgsfield has no test environment. Successful generations are charged from your API balance; failed and NSFW results are not, and a canceled queued generation is refunded. Set **Max Cost (USD)** in Options, or run **Estimate Cost** or **Model → Compare Costs** first. Estimates are not charged.

Some models answer an estimate with a rate instead of a price (for example *720p: $0.0315 per video second*). The node then works out the price from the rate and the duration you set, and marks it with `priceIsExact: false`; the rate itself is in `pricingDescription`. If it can't work it out (no duration set, or several resolutions and none chosen), `usd` is `null`, and Max Cost stops the run instead of guessing.

### Picking a model

1. Choose a **Task** (Text to Image, Image Edit, Marketing & Ads Image, Text to Video, Image to Video, Reference to Video, Video Edit, Video Extend, Motion Control). The **Model** list shows only models for that task, what media each one takes (for example *Takes: start image, end image*) and a link to its docs. Changing the Task clears the Model, and a model from another task stops with a clear message before anything is sent.
2. Not sure which one? **Model → Compare Costs** with your prompt and files returns every model for the task sorted by price, and tells you which models cannot take your inputs.
3. For AI Agents: give the agent the Higgsfield tool. It can call **Model → Get Many** to see what each model takes, then **Generate**.

### Media inputs

Add a **Media Input** for each file and choose what it is for:

| Attach As | Examples of the field the node fills |
| --- | --- |
| Start Image (First Frame) | `image_url`, `first_frame_url` (Kling O3 / Omni) |
| End Image (Last Frame) | `end_image_url`, `last_image_url` (Kling 3.0), `last_frame_url` (Kling O3 / Omni) |
| Reference Image | `image_urls` |
| Source Video | `video_url`, `video_urls` (Kling O3 / Omni edit) |
| Reference Video | `video_urls` |
| Audio | `audio_url`, `audio_urls` |
| Custom Parameter | any name you type |

If a model cannot take a file of that kind, the node says so and lists what it takes. Files can be URLs or binary data (uploaded to Higgsfield first; JPEG, PNG, WebP, GIF, WAV, MP4).

### Common settings and other inputs

**Common Settings** covers Aspect Ratio, Duration, Resolution, Seed, Negative Prompt and Generate Audio (sent as `generate_audio` or Kling's `sound: on/off`, whichever the model uses). Allowed values differ per model — see **Model → Get Many** or the model's page. Anything else goes in **Parameters (JSON)**, for example `{"multi_shots": true}` or `{"camera_movement": "dolly_in"}`.

### Studios

- **Generate Cinema Video**: refer to reference files in the prompt with `<<<image_1>>>`, `<<<video_1>>>`, `<<<audio_1>>>` (numbered from 1 in the order you give them); the node checks every token has a file. Leave a director control out to let Cinema Studio choose.
- **Generate Marketing Image**: pick a preset from the list. *Enhance Prompt* needs a preset and 1–2 product images; quality *XHigh* and *Max* need version 2.5.
- **Restyle Video** is billed per second of the source video (about $0.32 at 480p, $0.68 at 720p, $1.63 at 1080p).

### Waiting for the result

By default the node waits until the generation finishes (Max Wait: 15 minutes) and returns the result with `outputUrls`. Turn on **Download Output** to get the files as binary data (`data`, `data_1`, …). If Max Wait runs out, the node returns the current status with `waitTimedOut: true`; the generation keeps running and you can use **Get** later.

Long videos, or n8n Cloud plans with short execution limits, work better with a webhook:

1. Generate with **Wait for Result** off and **Webhook URL** set to `{{ $execution.resumeUrl }}`.
2. A **Wait** node set to *On Webhook Call* (POST).
3. **Get** with the request ID to read the output.

Higgsfield only calls HTTPS addresses, so a local n8n on `localhost` cannot receive webhooks.

### Soul ID

Train a character with **Soul ID → Create**, choosing the Soul model it is for (Soul 2 by default). Training is paid and can take a while; turn on **Wait for Training** or check later with **Get**. Then pick it in **Generate Soul Image**. Characters trained for Soul or Soul Cinema work with **Generate** and `{"custom_reference_id": "<id>"}` in Parameters (JSON).

Use only photos you have the right to use: your own, or with the person's consent. Characters made in the higgsfield.ai app may not be visible to your API account.

### Usage reports

**Usage → Get** returns one item per period and model with `quantity`, `unit_price`, `cost` and `currency` — handy for a weekly spend report. The period can be at most 31 days. Higgsfield documents this endpoint in its Enterprise section; if your key gets "Forbidden", ask Higgsfield about access.

### Retention

Higgsfield keeps a generation's data and files for 7 days after it finishes, then deletes them. **Keep Data For (Hours)** shortens this (at least 1 hour); **Delete** removes them at once. Download or copy files you want to keep.

### Errors

Error messages show Higgsfield's own text. The description includes the request ID and the correlation ID that Higgsfield support asks for. With **On Error → Continue**, failed items carry `error` and, when known, `requestId`.

`401` or "did not accept the API key": the credential holds only part of the key, usually the key ID without the secret. Paste the full `key-id:key-secret` value, or create a new key.

## Higgsfield Trigger

Higgsfield sends a result to a webhook only when the generation was submitted with that webhook's address — there is no account-wide subscription. So:

1. Add a **Higgsfield Trigger** to a workflow, choose the events (Completed, Failed, NSFW) and activate the workflow.
2. Copy its **Production URL** into **Options → Webhook URL** of the Higgsfield node in any workflow (turn **Wait for Result** off), or pass it as `hf_webhook` from any other app — also from another Higgsfield account, for example a client's.
3. Each finished generation starts the trigger's workflow with `request_id`, `status`, `error`, `expires_at`, the output (`images`, `video`, `audio`…) and `outputUrls`. Use **Generation → Get** with **Download Output** to fetch the files.

Signatures: reveal the signing secret (`whsec_…`) in Console → Settings (organization admins only) and put it in the credential's **Webhook Signing Secret**. The trigger then checks every delivery (HMAC-SHA256, five-minute timestamp window, both signatures during a secret rotation) and refuses wrong or unsigned ones with 401. Each Higgsfield account has its own secret, so use one credential and one trigger per account. Without a secret, deliveries are accepted unchecked (`verified: false`).

Higgsfield retries failed deliveries for up to two hours and may send one twice: deduplicate on `webhookId`. Generations made in the higgsfield.ai app, or submitted without the trigger's URL, do not reach it. A local n8n on `localhost` cannot receive webhooks.

## Example workflows

Import from the [`examples`](examples) folder:

- `soul-character-to-video.json`: Soul 2 image of a trained character → Seedance 2.5 image-to-video with Max Cost → video as binary.
- `webhook-and-wait.json`: generation with a webhook, a Wait node, then Get.
- `compare-then-generate.json`: Compare Costs for image-to-video, keep the cheapest model, generate with it (Max Cost = estimate + 20%).
- `ads-studio-campaign.json`: four Ads Studio concepts in Polish from a brief and a product photo.
- `trigger-download-results.json`: Higgsfield Trigger → download the finished files.

## Compatibility

Requires n8n 2.x. The node is usable as an AI Agent tool.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Higgsfield API documentation](https://docs.higgsfield.ai)
- [Higgsfield model catalog](https://docs.higgsfield.ai/docs/models)

## Version history

### 0.1.0

First release: Generation (Generate with task-based model list and media roles, Generate Soul Image, Get, Cancel, Delete, Estimate Cost), Studio (Generate Ads, Generate Cinema Video, Generate Marketing Image, Restyle Video), Model (Get Many, Compare Costs), Soul ID (Create, Get, Get Many, Delete), Preset (Get Many), Usage (Get), File (Upload), and the Higgsfield Trigger. Model catalog checked on 2026-11-19.
