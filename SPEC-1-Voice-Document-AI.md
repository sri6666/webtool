
# SPEC-1-Voice & Document AI
**Version:** 1.0 · **Date:** January 3, 2026

## Background

"Voice & Document AI" is a unified online platform and API that performs:
- Text → Speech (TTS)
- Speech → Text (STT)
- Images/PDFs → Text (OCR)

Target users: developers, creators, and SMEs who need fast, accurate, privacy‑friendly processing without running AI infra. Typical use cases: app devs embedding STT, creators generating audio from posts, SMEs processing invoices, educators/students, clinics/service businesses.

Key capability areas:
- **TTS:** multi‑language voices, SSML subset, prosody controls, streaming playback, downloadable audio.
- **STT:** batch & realtime, diarization (Should), timestamps, auto punctuation, export to TXT/DOCX/SRT/VTT.
- **OCR:** JPG/PNG/PDF, multi‑page, table extraction to CSV/Excel, form/field extraction (Should), text highlight coords.
- **Smart add‑ons:** summarization, cleanup/grammar, key points, translation.
- **Developer experience:** API keys, rate limits, async jobs, webhooks, SDKs, logs/usage.
- **Security:** encryption, auto‑delete, access logs, privacy‑first; HIPAA later.
- **Commercials:** monthly bundles in USD with metered overages; Starter/Pro/Business tiers.

## Requirements

### MoSCoW

**Must have (MVP)**
- **STT:** batch (file) + realtime (WebSocket). Formats: WAV/MP3/M4A/WEBM, mono/stereo, 8–48 kHz. Auto‑punctuation + word timestamps.  
  *Acceptance:* WER ≤ 15% on clean audio; streaming partial latency p50 ≤ 800 ms / p95 ≤ 1500 ms; ≥ 100 concurrent realtime sessions; batch ≤ 60 min/file; queueable.
- **OCR:** PDFs (≤ 200 pages) and images (JPG/PNG), multipage; table detection & extraction → CSV; export full text.  
  *Acceptance:* 300 DPI scans word‑level accuracy ≥ 95%; table extraction F1 ≥ 0.85 on internal eval; file size ≤ 50 MB; processing time ≤ 2× document duration (p95).
- **TTS:** file synthesis (MP3/WAV, 22.05 kHz) + basic streaming; English + ≥ 3 additional languages; rate & pitch controls (basic).  
  *Acceptance:* time‑to‑first‑audio ≤ 1s (p50); synthesis ≤ 1× real‑time (p95) for <2k chars; MOS proxy ≥ 3.8/5 internal panel.
- **Add‑ons:** summarization & translation for STT/OCR outputs with adjustable length and target language.  
  *Acceptance:* summaries respect target length ±20%; translation supports at least EN ↔ ES/FR/DE/HI.
- **API & DevEx:** REST endpoints + SDKs (JS/TS, Python); API keys; rate limiting; async jobs; **webhooks**; usage logs per key.  
  *Acceptance:* OpenAPI 3.1 published; example apps; p95 API latency ≤ 300 ms for lightweight calls.
- **Security & Privacy:** TLS 1.2+; at‑rest encryption (S3 SSE‑KMS, RDS KMS); per‑tenant data isolation; **30‑day auto‑delete**; access logs; PII redaction option; single region (AWS us‑east‑1).  
  *Acceptance:* CIS‑AWS Foundations checks passing; least‑privilege IAM; secrets in AWS Secrets Manager.
- **Reliability/Operations:** 99.5% monthly availability SLO; autoscaling; retries + idempotency keys; observability dashboards (metrics/traces/logs) & alerting.  
  *Acceptance:* SLO dashboard with weekly error budget; on‑call runbook; p0/p1 incident process documented.

**Should have**
- STT diarization (2–5 speakers), language detection, profanity masking; export **SRT/VTT/DOCX**.
- OCR highlight coordinates; form/field extraction templates; rotated/skewed page handling.
- TTS SSML subset (break, prosody rate, emphasis); ±20% speaking rate; 10+ voices.
- Billing via Stripe; basic RBAC; data retention options (7/30/90 days).

**Could have**
- Custom voice cloning (consented); hotword boosting; domain vocabularies; streaming diarization.
- OCR: table structure → Excel; handwriting (limited).
- Multilingual TTS (10+ languages), neural style transfer.

**Won’t have (MVP)**
- On‑prem deployments; cross‑region residency; HIPAA/BAA; advanced ABAC/RBAC; custom SLAs >99.9%.

### Non‑functional targets (MVP)
- **Throughput:** ≥ 10k audio minutes/day, burst 5× for 30 minutes.
- **Cost:** track variable compute cost per minute/page in FinOps dashboard.
- **Compatibility:** browser (Chrome/Edge/Safari), Node 18+, Python 3.10+.

## Method

### Tech Stack (MVP, quality‑first; AWS us‑east‑1)
- **STT:** Amazon Transcribe (batch + streaming).
- **OCR:** Amazon Textract (tables/forms).
- **TTS:** Amazon Polly (NTTS; long‑form later).
- **Summaries/Translation:** Amazon Bedrock (Claude 3.5+), model pluggable.
- **API:** API Gateway (REST) + Lambda (control plane).
- **Realtime WS:** ECS Fargate Node/TS gateway behind ALB (binary audio).
- **Storage:** S3 (+ Glacier opt‑in) SSE‑KMS; presigned URLs.
- **Data:** Aurora PostgreSQL Serverless v2 (PG16) for metadata; DynamoDB for API keys, rate limits, idempotency, WS sessions.
- **Async:** SQS + Step Functions for OCR/batch pipelines.
- **Edge:** CloudFront; custom domains via ACM; WAF.
- **IaC/CI:** AWS CDK v2 (TS); GitHub Actions OIDC; OpenAPI 3.1 + SDKs.

> Languages: “All” practical coverage via Transcribe + Polly catalog; adapter layer reserved for future providers.

### High‑Level Architecture (PlantUML)
```plantuml
@startuml
skinparam componentStyle rectangle
actor Client
component "API Gateway (REST)" as APIGW
component "Lambda API" as LAPI
component "ALB" as ALB
component "Realtime WS Gateway\n(ECS Fargate, Node/TS)" as RTGW
component "Amazon Transcribe\n(streaming/batch)" as TRS
component "Amazon Textract" as TXT
component "Amazon Polly" as PLY
component "Amazon Bedrock\n(Claude)" as BDR
component "Step Functions" as SFN
component "SQS" as SQS
component "S3 (KMS)" as S3
component "Aurora PG Serverless v2" as PG
component "DynamoDB" as DDB
component "CloudFront" as CF
Client --> APIGW : REST (jobs, files, auth)
APIGW --> LAPI
Client --> ALB : WebSocket (binary audio)
ALB --> RTGW
RTGW --> TRS : stream
TRS --> RTGW : partial/final results
RTGW --> Client : transcript events
LAPI --> S3 : presigned upload/download
LAPI --> PG : metadata CRUD
LAPI --> DDB : API keys, idempotency, WS sessions
LAPI --> SQS : enqueue batch jobs
SQS --> SFN : start OCR pipelines
SFN --> TXT : analyze documents
SFN --> BDR : summarize/translate
LAPI --> PLY : synthesize TTS
S3 --> CF : file delivery
@enduml
```

### Core Flows (PlantUML)

**Realtime STT**
```plantuml
@startuml
actor Client
participant ALB
participant "Realtime Gateway (ECS)" as RTGW
participant "Amazon Transcribe" as TRS
participant DDB
participant PG
Client -> ALB: WS connect (API key)
ALB -> RTGW: route connection
RTGW -> DDB: validate key / create session
Client -> RTGW: audio frames (PCM16/Opus)
RTGW -> TRS: startStream + forward frames
TRS -> RTGW: partial results
RTGW -> Client: {partial:true}
Client -> RTGW: stop
TRS -> RTGW: final transcript
RTGW -> PG: persist transcript
RTGW -> Client: {final:true, url:presigned}
@enduml
```

**OCR Batch (PDF/Image)**
```plantuml
@startuml
actor Client
participant APIGW
participant LAPI
participant S3
participant SQS
participant SFN
participant TXT as Textract
participant BDR as Bedrock
participant PG
Client -> APIGW: POST /jobs {type:OCR}
APIGW -> LAPI: createJob()
LAPI -> S3: presign upload
Client -> S3: PUT file
LAPI -> SQS: enqueue(jobId)
SQS -> SFN: startExecution(jobId)
SFN -> TXT: StartDocumentAnalysis
TXT -> SFN: GetDocumentAnalysis (paged)
SFN -> BDR: summarize/translate
SFN -> PG: persist results + artifacts
LAPI -> Client: webhook/job status
@enduml
```

### Data Model

**Aurora PostgreSQL 16 (Serverless v2)**
```sql
-- organizations & users
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  email citext UNIQUE NOT NULL,
  role text CHECK (role IN ('owner','admin','member')) NOT NULL,
  created_at timestamptz DEFAULT now()
);
-- api keys (hashed)
CREATE TABLE api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_hash bytea NOT NULL,
  rate_limit_per_min int DEFAULT 60,
  created_at timestamptz DEFAULT now(),
  revoked_at timestamptz
);
-- files and jobs
CREATE TABLE files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  kind text CHECK (kind IN ('audio','image','pdf','text','audio_tts')),
  s3_bucket text NOT NULL,
  s3_key text NOT NULL,
  bytes bigint NOT NULL,
  sha256 bytea,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  type text CHECK (type IN ('stt','ocr','tts')) NOT NULL,
  status text CHECK (status IN ('queued','running','succeeded','failed')) NOT NULL,
  input_file uuid REFERENCES files(id),
  output_file uuid REFERENCES files(id),
  params jsonb NOT NULL,
  result jsonb,
  error text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
-- usage & webhooks
CREATE TABLE usage_events (
  id bigserial PRIMARY KEY,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  api_key uuid REFERENCES api_keys(id),
  kind text CHECK (kind IN ('stt_min','ocr_page','tts_char')),
  quantity int NOT NULL,
  job_id uuid REFERENCES jobs(id),
  created_at timestamptz DEFAULT now()
);
CREATE TABLE webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  url text NOT NULL,
  secret bytea NOT NULL,
  created_at timestamptz DEFAULT now()
);
```

**DynamoDB (single‑table)**
- `APIKEY#{id}` → {{ orgId, keyHash, rateLimit }}
- `IDEMPOTENCY#{key}` → {{ ttl }}
- `WSSESSION#{connId}` → {{ orgId, expires }}
- `RATELIMIT#{apiKey}:{minute}` → {{ count, ttl }}

### Key Design Notes
- Realtime runs on ECS behind ALB to support **binary** audio and low overhead; API Gateway REST is used for control‑plane.
- Aurora Serverless v2 for transactional metadata; DynamoDB for high‑churn/session/idempotency concerns.
- Bedrock model is pluggable; can add/remove FMs per region.
- Textract tables → CSV; forms/queries enable field extraction expansion.

### Similar Products & Rationale
AssemblyAI, Deepgram, Otter.ai, Descript offer STT/TTS/OCR bundles. We leverage AWS‑native services for quality/compliance and ship faster; the adapter layer keeps us future‑proof.

## Implementation

### Pricing & Plans (Monthly Micro SaaS — MVP)
> **Currency:** USD · **Overages:** enabled · **Alerts:** email at 80% and 100%. Simple bundles designed to keep ≥ 40% gross margin at included usage.

| Plan | Price/mo | Included (resets monthly) | Overage rates |
|---|---:|---|---|
| **Starter** | **$19** | **STT:** 200 min · **OCR (Tables):** 100 pages · **TTS:** 200k chars · **Summaries:** 20 jobs | STT **$0.10/min** · OCR Tables **$0.10/page** · OCR Forms+Tables **$0.18/page** · TTS **$35/1M chars** · Summary **$0.20/job** |
| **Pro** | **$59** | **STT:** 600 min · **OCR (Tables):** 300 pages · **TTS:** 600k chars · **Summaries:** 100 jobs | Same overage rates |
| **Business** | **$199** | **STT:** 1,800 min · **OCR (Tables):** 1,000 pages · **OCR Forms+Tables:** 200 pages · **TTS:** 2M chars · **Summaries:** 300 jobs | Same overage rates |

### Infrastructure (AWS, us‑east‑1)

**Domains & TLS**
- REST API at **api.<your-domain>** (API Gateway) and realtime WS at **stream.<your-domain>** (ALB → ECS).
- Route 53 hosted zone; ACM cert (us‑east‑1) covering `api.<domain>` and `stream.<domain>`.
- CloudFront fronting S3 downloads and the console app (OAC).

**Core infra**
- VPC (2–3 AZs), public+private subnets, NAT per AZ, VPC endpoints (S3/DynamoDB).
- ECS Fargate service for Realtime WS Gateway (Node 20). Min 2 tasks (HA); auto‑scale CPU>50% & WS connections.
- API Gateway (REST) → Lambda (Node 20/Python 3.12) for CRUD, presigned URLs, orchestration.
- Aurora PostgreSQL Serverless v2 (0.5–4 ACU) + RDS Proxy; DynamoDB single‑table for keys/sessions/limits/idempotency.
- S3 buckets `raw/`, `processed/`, `logs/` with SSE‑KMS, lifecycle (auto‑delete at 30 days; Glacier after 7 optional).
- SQS (jobs) + Step Functions (OCR & post‑processing). Transcribe/Textract/Polly/Bedrock permissions scoped per role.
- CloudFront, WAF, Secrets Manager, KMS, CloudWatch/X‑Ray; OpenTelemetry optional.

### Repositories & Structure
```
repo/
  infra/ (AWS CDK v2, TypeScript)
  services/
    control-api/ (Lambda handlers, OpenAPI 3.1 spec)
    realtime-gateway/ (ECS Node service, ws/uWebSockets.js)
    workers/ocr/ (Step Functions tasks for Textract + Bedrock)
  packages/
    sdk-js/ (TypeScript client)
    sdk-python/
    shared/ (types, auth, S3 & DDB utils)
```

### API Surface (v1)
- `POST /v1/jobs` → create job `{ type: 'stt'|'ocr'|'tts', params, inputFileId? }`
- `GET /v1/jobs/{id}` → job status/result
- `POST /v1/files` → presigned upload URL (S3)
- `GET /v1/files/{id}` → presigned download URL
- `POST /v1/tts` → on‑demand TTS (returns file id)
- `POST /v1/webhooks` → register webhook {url}

**Example webhook payload**
```json
{
  "id": "7b1d...",
  "type": "ocr",
  "status": "succeeded",
  "output": {"textUrl": "https://...", "tablesCsvUrl": "https://..."},
  "timestamp": "2026-01-03T12:00:00Z",
  "signature": "sha256=..."
}
```

### Step Functions (OCR pipeline)
```json
{
  "Comment": "OCR and summarize",
  "StartAt": "StartTextract",
  "States": {
    "StartTextract": {"Type": "Task", "Resource": "arn:aws:states:::aws-sdk:textract:startDocumentAnalysis", "Next": "Wait"},
    "Wait": {"Type": "Wait", "Seconds": 10, "Next": "Get"},
    "Get": {"Type": "Task", "Resource": "arn:aws:states:::aws-sdk:textract:getDocumentAnalysis", "Next": "HasMore"},
    "HasMore": {"Type": "Choice", "Choices": [{"Variable": "$.NextToken", "IsPresent": true, "Next": "Wait"}], "Default": "PostProcess"},
    "PostProcess": {"Type": "Task", "Resource": "arn:aws:states:::lambda:invoke", "Parameters": {"FunctionName": "ocr-postprocess"}, "Next": "Summarize"},
    "Summarize": {"Type": "Task", "Resource": "arn:aws:states:::bedrock:invokeModel", "End": true}
  }
}
```

### Realtime Gateway Notes
- Accepts **binary** audio (PCM16/Opus) frames over WS; forwards to Transcribe; emits `{partial:true}` and `{final:true}` events.
- Validates API key from `Authorization` header (DynamoDB); stores session `connId` with TTL.
- Backpressure: drop frames if send queue > N ms or downsample to 8 kHz.

### Rate Limiting & Idempotency (DynamoDB)
**Token bucket** per API key, 1‑minute window.
```ts
const key = `RATELIMIT#${apiKey}:${minute}`
// UpdateExpression increments count; TTL auto‑expiry
```
**Idempotency:** client sends `Idempotency-Key`; store `IDEMPOTENCY#${key}` with result or lock; reject conflicting replay.

### Security
- API keys for developer APIs; **HMAC‑signed webhooks**: `X‑Signature: sha256=<HMAC(body, secret)>`.
- S3: block public access; presigned URLs TTL ≤ 10 min; optional per‑object CMKs.
- WAF: rate‑based and OWASP rules.
- PII redaction: Transcribe settings + Bedrock post‑processor for entities.

### Observability & SLOs
- Dashboards: STT latency (p50/p95), OCR throughput, TTS TTFA; queue depths; error rates; cost per unit.
- Tracing: propagate trace id from client → gateway → service calls.
- Alerting: p95 STT latency > 1.5s (5m), job failures > 2% (15m), 5xx rate > 1%.

### Billing (Stripe subscriptions + metered overage, USD)
- **Units:** `stt_min`, `ocr_page`, `tts_char`, `summary_job`.
- **Event flow:** write `usage_events` to PG; metering worker aggregates and sends meter events to Stripe.
- **Webhooks:** `invoice.finalized`, `customer.subscription.updated`, `billing.meter.event.created`.
- **Mapping:** add `stripe_customer_id`, `subscription_id`, `price_item_ids` to organizations.
- **Guardrails:** soft quotas per plan (rate limits) + hard stop if delinquent.

**Example (pseudo‑code)**
```ts
await stripe.billing.meterEvents.create({
  event_name: 'stt_min',
  payload: { value: minutes, customer: stripeCustomerId, timestamp: Math.floor(Date.now()/1000) }
})
```

### Testing
- **Load:** k6 for 100+ concurrent WS sessions; Locust for batch jobs.
- **Quality:** WER on internal audio set; OCR gold set for invoices/forms; MOS panel for TTS.
- **Security:** IAM policy checks; dependency scanning; fuzz WS framing.

## Milestones

**M0 – Foundations (1–2 weeks)** – CDK scaffolding, VPC, S3, DynamoDB, Aurora, Secrets, CI/CD. Domain + ACM + WAF; API keys.  
**M1 – Realtime STT (2–3 weeks)** – ECS WS gateway ↔ Transcribe; partial/final events; latency telemetry. SDKs + sample app.  
**M2 – OCR Pipeline (2 weeks)** – S3 upload → SQS → Step Functions → Textract → CSV/JSON; webhook delivery.  
**M3 – TTS (1 week)** – Polly NTTS; file synthesis + basic streaming; voice selection.  
**M4 – Add‑ons (1–2 weeks)** – Summarization & translation via Bedrock; length controls.  
**M5 – Dev Console, Admin & Billing (1–2 weeks)** – Console (Cognito) for keys, usage logs, webhooks. Stripe products/meters, billing portal link; usage reporting + webhooks.  
**M6 – Hardening & SLOs (ongoing)** – Rate limits, WAF, dashboards, runbooks; chaos & load tests. *Exit criteria per phase tie to acceptance metrics.*

## Gathering Results

**Operational KPIs:** availability (SLO 99.5%), p50/p95 latencies (STT, TTS TTFA, OCR end‑to‑end), queue depths, job success %, cost/unit.  
**Quality KPIs:** STT WER; diarization DER (if enabled); OCR table F1; TTS MOS proxy; user feedback rate.  
**Review cadence:** weekly dashboards; monthly incident post‑mortems; A/B model configs; privacy review on retention/deletion.

## Landing Page Wireframe (MVP)

**Goals:** convert to trial signups, communicate pricing simply, route devs to docs quickly.

### Desktop (PlantUML Salt)
```plantuml
@startsalt
{^ Landing Page (Desktop)
+ [LOGO]  [Docs] [Pricing] [Blog] [Sign in]  (Get API Key)

{*
  {T "Voice & Document AI for Builders"}
  {T "STT, OCR, and TTS in minutes. Quality-first, AWS-native. USD pricing with metered overages."}
  [ Get started ]  [ View API ]   (Wall of Trust: ★★★★☆ 1,200+ devs)
}

{+  [ Code snippet   |  Product screenshot ] }

{#  [Trusted by:  ◯  ◯  ◯  ◯  ◯ ] }

{*
  {T "How it works"}
  [1 Upload/Stream] | [2 Process] | [3 Download/Webhook]
}

{*
  {T "Why choose us"}
  [ Low-latency STT ] | [ Accurate OCR tables ] | [ Simple pricing ] | [ Privacy-first ]
}

{*
  {T "Pricing (USD)"}
  [ Starter  $19  — CTA ] | [ Pro  $59  — CTA ] | [ Business  $199  — CTA ]
  (Includes usage; overages enabled.)
}

{*
  {T "Testimonials"}
  [ "Got to production in a weekend." — M. Patel ]
  [ "OCR tables just worked." — L. Gomez ]
}

{*
  {T "FAQ"}
  [ What's included? ] [ How are overages billed? ] [ Can I cancel anytime? ] [ Data retention? ]
}

{#  [ © YourCo ]  [Privacy] [Terms] [Contact]  [Twitter] [GitHub] }
}
@endsalt
```

### Mobile (PlantUML Salt)
```plantuml
@startsalt
{^ Landing Page (Mobile)
[≡]  [LOGO]                         (Get API Key)
{*
  {T "Voice & Document AI for Builders"}
  [ Get started ]
}
[ Code snippet ]
[ Screenshot ]
[ Trusted by: ◯ ◯ ◯ ]
[ How it works: 1▶2▶3 ]
[ Features: • Low latency • Accurate OCR • Simple pricing • Privacy ]
[ Pricing: Starter $19 | Pro $59 | Business $199 ]  [ Compare plans ]
[ Testimonials ]
[ FAQ ]
{# [© YourCo] [Privacy] [Terms] }
}
@endsalt
```

**Section copy & CTAs:** Hero H1, subhead, “Get API Key”, “View API”, “Run demo”.  
**Tracking events:** `lp_view`, `cta_get_started_click`, `pricing_card_click(plan)`, `faq_expand(item)`, `demo_run`  
**SEO basics:** Title “Voice & Document AI (STT, OCR, TTS) – YourCo”, concise meta, OG image.

## Artifacts & Downloads
- **OpenAPI 3.1 spec (YAML):** voice-doc-ai-openapi.yaml
- **AWS CDK v2 skeleton (ZIP):** voice-doc-ai-cdk-skeleton.zip

## Need Professional Help in Developing Your Architecture?
Please contact me at https://sammuti.com :)
