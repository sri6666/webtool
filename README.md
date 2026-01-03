# Voice & Document AI Platform

A unified SaaS platform delivering **Speech-to-Text (STT)**, **Text-to-Speech (TTS)**, and **Optical Character Recognition (OCR)** via REST API and WebSocket channels.

**Version:** 1.0 · **Date:** January 3, 2026

## Overview

Voice & Document AI provides fast, accurate, privacy-friendly AI processing without requiring you to run AI infrastructure. Built on AWS-native services for quality, compliance, and rapid deployment.

### Core Capabilities

- **STT (Speech-to-Text)**: Batch and realtime transcription with auto-punctuation, word timestamps, and multi-language support
- **OCR (Optical Character Recognition)**: PDF and image processing with table detection and CSV extraction
- **TTS (Text-to-Speech)**: File synthesis and streaming with multiple voices and languages
- **AI Add-ons**: Summarization and translation powered by Amazon Bedrock

### Key Features

- ✅ 99.5% monthly uptime SLO
- ✅ 30-day auto-delete for stored files
- ✅ Webhook delivery for async job completion
- ✅ API keys, rate limiting, idempotency
- ✅ TLS 1.2+, KMS encryption at-rest
- ✅ Full AWS CDK v2 infrastructure-as-code

## Architecture

### Tech Stack

- **AI Services**: Amazon Transcribe, Textract, Polly, Bedrock Claude 3.5+
- **API Layer**: API Gateway (REST) + Lambda, ECS Fargate (WebSocket)
- **Data**: Aurora PostgreSQL Serverless v2, DynamoDB, S3 with SSE-KMS
- **Orchestration**: SQS + Step Functions
- **Infrastructure**: AWS CDK v2 (TypeScript), GitHub Actions OIDC
- **Region**: us-east-1

### High-Level Components

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       ├──────────────────────────────┬─────────────────────┐
       │                              │                     │
┌──────▼───────┐            ┌─────────▼─────────┐  ┌──────▼──────┐
│ API Gateway  │            │  ALB + WebSocket  │  │ CloudFront  │
│   (REST)     │            │   (Realtime STT)  │  │  (S3 CDN)   │
└──────┬───────┘            └─────────┬─────────┘  └─────────────┘
       │                              │
┌──────▼───────┐            ┌─────────▼─────────┐
│   Lambda     │            │   ECS Fargate     │
│  Handlers    │            │   (Node/TS)       │
└──────┬───────┘            └─────────┬─────────┘
       │                              │
       │       ┌──────────────────────┴────────────┐
       │       │                                   │
┌──────▼───────▼───────┐              ┌───────────▼──────────┐
│  Aurora PostgreSQL   │              │ Amazon Transcribe    │
│   Serverless v2      │              │ Textract, Polly      │
└──────────────────────┘              │ Bedrock Claude       │
                                      └──────────────────────┘
┌──────────────────────┐
│   DynamoDB Table     │ (API keys, sessions, rate limits)
└──────────────────────┘

┌──────────────────────┐              ┌──────────────────────┐
│   S3 Buckets         │              │  Step Functions      │
│  raw/processed/logs  │◄─────────────┤  OCR Pipeline        │
└──────────────────────┘              └──────────────────────┘
```

## Repository Structure

```
voice-doc-ai/
├── infra/                          # AWS CDK v2 infrastructure
│   ├── bin/
│   │   └── app.ts                  # CDK app entry point
│   ├── lib/
│   │   ├── security-stack.ts       # KMS, Secrets Manager
│   │   ├── vpc-stack.ts            # VPC, subnets, NAT, endpoints
│   │   ├── storage-stack.ts        # S3 buckets (raw, processed, logs)
│   │   ├── database-stack.ts       # Aurora PostgreSQL + DynamoDB
│   │   ├── api-stack.ts            # API Gateway + Lambda handlers
│   │   ├── realtime-stack.ts       # ECS Fargate WebSocket gateway
│   │   ├── workers-stack.ts        # Step Functions OCR pipeline
│   │   └── landing-page-stack.ts   # Landing page CloudFront + S3
│   └── package.json
│
├── services/
│   ├── control-api/                # Lambda handlers for REST API
│   │   ├── src/
│   │   │   ├── authorizer/         # API key validation
│   │   │   ├── create-job/         # POST /v1/jobs
│   │   │   ├── get-job/            # GET /v1/jobs/:id
│   │   │   ├── create-file/        # POST /v1/files (presigned upload)
│   │   │   ├── get-file/           # GET /v1/files/:id (presigned download)
│   │   │   ├── create-tts/         # POST /v1/tts
│   │   │   ├── create-webhook/     # POST /v1/webhooks
│   │   │   └── shared/             # Database connection utilities
│   │   └── package.json
│   │
│   ├── realtime-gateway/           # ECS WebSocket service
│   │   ├── src/
│   │   │   └── index.ts            # uWebSockets.js server
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── workers/
│       └── ocr/                    # Step Functions workers
│           ├── src/
│           │   ├── start/          # Start Textract job
│           │   ├── poll/           # Poll Textract status
│           │   ├── process/        # Extract tables to CSV
│           │   ├── summarize/      # Bedrock summarization
│           │   └── notify/         # Webhook delivery
│           └── requirements.txt
│
├── packages/
│   ├── sdk-js/                     # JavaScript/TypeScript SDK
│   │   ├── src/
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── sdk-python/                 # Python SDK
│   │   ├── src/voice_doc_ai/
│   │   │   ├── client.py
│   │   │   └── realtime.py
│   │   └── setup.py
│   │
│   └── shared/                     # Shared utilities
│       ├── src/
│       │   ├── types.ts            # TypeScript types
│       │   └── utils/              # DynamoDB, S3 helpers
│       └── package.json
│
├── landing-page/                   # Marketing landing page
│   ├── index.html                  # Main landing page
│   ├── css/
│   │   └── styles.css              # Responsive styling
│   ├── js/
│   │   └── main.js                 # Analytics & interactivity
│   └── images/
│       └── favicon.svg
│
├── .github/workflows/
│   ├── ci.yml                      # Lint, test, build
│   ├── deploy.yml                  # CDK deploy with OIDC
│   └── cdk-diff.yml                # PR diff preview
│
├── SPEC-1-Voice-Document-AI.md     # Full specification
├── package.json                    # Root workspace config
├── tsconfig.json
└── README.md
```

## Getting Started

### Prerequisites

- **Node.js** 20.x+
- **Python** 3.12+
- **AWS CLI** configured
- **AWS CDK** v2 installed globally: `npm install -g aws-cdk`

### Installation

```bash
# Clone the repository
git clone https://github.com/sri6666/webtool.git
cd webtool

# Install dependencies
npm install

# Build all packages
npm run build
```

### Deployment

#### 1. Bootstrap CDK (first time only)

```bash
cdk bootstrap aws://ACCOUNT-ID/us-east-1
```

#### 2. Deploy Infrastructure

```bash
cd infra

# Review changes
npm run diff

# Deploy all stacks
npm run deploy

# Or deploy specific stack
cdk deploy voice-doc-ai-vpc-dev
```

#### 3. Environment Variables

The following environment variables are automatically set by CDK:

- `DATABASE_SECRET_ARN` - Aurora credentials
- `DATABASE_ENDPOINT` - Aurora cluster endpoint
- `DYNAMO_TABLE_NAME` - DynamoDB table name
- `RAW_BUCKET_NAME` - S3 raw uploads bucket
- `PROCESSED_BUCKET_NAME` - S3 processed files bucket
- `JOBS_QUEUE_URL` - SQS queue URL

### API Usage

#### JavaScript/TypeScript

```typescript
import { VoiceDocAIClient } from '@voice-doc-ai/sdk';

const client = new VoiceDocAIClient({
  apiKey: 'your-api-key',
  apiEndpoint: 'https://api.voicedocai.com',
});

// Upload file
const fileId = await client.uploadFile('audio', audioBuffer, 'audio.mp3');

// Create STT job
const job = await client.createJob('stt', { language: 'en-US' }, fileId);

// Get job status
const status = await client.getJob(job.id);

// Realtime transcription
const session = client.connectRealtime({ language: 'en-US', sampleRate: 16000 });
session.on('partial', (data) => console.log('Partial:', data.text));
session.on('final', (data) => console.log('Final:', data.text));
session.sendAudio(audioChunk);
```

#### Python

```python
from voice_doc_ai import VoiceDocAIClient

client = VoiceDocAIClient(api_key="your-api-key")

# Upload file
with open("document.pdf", "rb") as f:
    file_id = client.upload_file("pdf", f, "document.pdf")

# Create OCR job
job = client.create_job("ocr", params={}, input_file_id=file_id)

# Get job status
status = client.get_job(job["id"])

# Synthesize speech
audio_file_id = client.synthesize_speech("Hello, world!")
```

### REST API Endpoints

| Method | Endpoint            | Description                      |
|--------|---------------------|----------------------------------|
| POST   | `/v1/jobs`          | Create async job (STT/OCR/TTS)   |
| GET    | `/v1/jobs/:id`      | Get job status and result        |
| POST   | `/v1/files`         | Request presigned upload URL     |
| GET    | `/v1/files/:id`     | Request presigned download URL   |
| POST   | `/v1/tts`           | On-demand TTS synthesis          |
| POST   | `/v1/webhooks`      | Register webhook endpoint        |

All requests require `X-Api-Key` header.

## Data Model

### PostgreSQL (Aurora Serverless v2)

- **organizations** - Customer organizations
- **users** - Organization users
- **api_keys** - Hashed API keys with rate limits
- **files** - File metadata (S3 bucket/key)
- **jobs** - Job status and results
- **usage_events** - Metered usage for billing
- **webhooks** - Webhook endpoints with HMAC secrets

### DynamoDB (Single-Table Design)

- `APIKEY#{id}` - API key details
- `IDEMPOTENCY#{key}` - Idempotency key cache (24h TTL)
- `WSSESSION#{connId}` - WebSocket session metadata (1h TTL)
- `RATELIMIT#{apiKey}:{minute}` - Token bucket counters (2m TTL)

## Infrastructure Details

### VPC

- **3 Availability Zones** for high availability
- **Public subnets** - ALB, NAT Gateways
- **Private subnets** - ECS, Lambda (with egress)
- **Isolated subnets** - Aurora PostgreSQL
- **VPC Endpoints** - S3, DynamoDB, ECR, Secrets Manager (cost optimization)

### Security

- **KMS** - Customer-managed keys for S3 and database encryption
- **Secrets Manager** - Database credentials
- **IAM** - Least-privilege roles per service
- **TLS 1.2+** - Enforced on all endpoints
- **WAF** (optional) - Rate-based and OWASP rules

### Scaling

- **Aurora Serverless v2** - 0.5-4 ACU auto-scaling
- **ECS Fargate** - 2-10 tasks, CPU-based auto-scaling
- **Lambda** - Concurrent execution limits per function
- **DynamoDB** - On-demand billing mode

### Lifecycle Policies

- **S3 raw/processed** - Auto-delete after 30 days
- **S3 Glacier transition** - After 7 days (optional)
- **CloudWatch Logs** - 30-day retention
- **DynamoDB TTL** - Auto-expire sessions and idempotency keys

## CI/CD

### GitHub Actions Workflows

- **ci.yml** - Lint, build, test on every push/PR
- **deploy.yml** - Deploy to dev/staging/prod via OIDC
- **cdk-diff.yml** - Comment CDK diffs on infrastructure PRs

### OIDC Setup

1. Create IAM OIDC provider for GitHub
2. Create IAM role with trust policy
3. Add `AWS_ROLE_ARN` secret to GitHub repository
4. Workflows assume role without long-lived credentials

## Pricing

| Plan     | Price/mo | STT       | OCR          | TTS       | Summaries |
|----------|----------|-----------|--------------|-----------|-----------|
| Starter  | $19      | 200 min   | 100 pages    | 200k chars| 20 jobs   |
| Pro      | $59      | 600 min   | 300 pages    | 600k chars| 100 jobs  |
| Business | $199     | 1,800 min | 1,000 pages  | 2M chars  | 300 jobs  |

**Overage rates**: STT $0.10/min, OCR $0.10-$0.18/page, TTS $35/1M chars, Summary $0.20/job

## Performance Targets

- **STT WER** ≤ 15% on clean audio
- **STT streaming latency** p50 ≤ 800ms, p95 ≤ 1500ms
- **OCR accuracy** ≥ 95% at 300 DPI
- **TTS TTFA** ≤ 1s (p50)
- **API p95 latency** ≤ 300ms for lightweight calls
- **Availability SLO** 99.5% monthly

## Development

### Running Locally

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Run tests
npm run test

# Lint code
npm run lint
```

### Adding a New Lambda Handler

1. Create handler in `services/control-api/src/my-handler/index.ts`
2. Add Lambda function to `infra/lib/api-stack.ts`
3. Wire up API Gateway route
4. Update IAM permissions

### Adding a New Worker

1. Create Python handler in `services/workers/ocr/src/my-worker/index.py`
2. Add Lambda function to `infra/lib/workers-stack.ts`
3. Update Step Functions state machine definition
4. Grant necessary AWS service permissions

## Troubleshooting

### Lambda Cold Starts

- Enable provisioned concurrency for critical paths
- Use Lambda SnapStart (Java/Python)
- Reduce package size

### Database Connection Pooling

- Use RDS Proxy for Lambda → Aurora connections
- Configure connection pool limits in `pg` client

### WebSocket Connection Issues

- Check ALB target group health checks
- Verify ECS task security group rules
- Review CloudWatch logs for connection errors

## Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature/my-feature`
5. Create Pull Request

## License

MIT License - see [LICENSE](LICENSE) file for details

## Support

- **Documentation**: See [SPEC-1-Voice-Document-AI.md](SPEC-1-Voice-Document-AI.md)
- **Issues**: https://github.com/sri6666/webtool/issues
- **Professional Help**: https://sammuti.com

---

**Built with ❤️ using AWS CDK v2**
