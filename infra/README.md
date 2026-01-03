# Infrastructure

AWS CDK v2 infrastructure for Voice & Document AI platform.

## Stacks

### Security Stack
- KMS keys for S3 and database encryption
- Secrets Manager for database credentials

### VPC Stack
- VPC with 3 AZs, public/private/isolated subnets
- NAT Gateways, VPC endpoints for S3, DynamoDB, ECR, Secrets Manager
- VPC Flow Logs

### Storage Stack
- S3 buckets: raw uploads, processed files, access logs
- SSE-KMS encryption, lifecycle policies (30-day auto-delete, Glacier transition)

### Database Stack
- Aurora PostgreSQL Serverless v2 (0.5-4 ACU)
- RDS Proxy for connection pooling
- DynamoDB single-table with GSIs
- Custom resource to initialize database schema

### API Stack
- API Gateway REST API with Lambda authorizer
- Lambda handlers for /v1/jobs, /v1/files, /v1/tts, /v1/webhooks
- SQS queue for async job processing

### Realtime Stack
- ECS Fargate service for WebSocket gateway
- Application Load Balancer (HTTPS)
- Auto-scaling based on CPU and request count

### Workers Stack
- Step Functions state machines for OCR and batch STT
- Lambda workers for Textract, Bedrock, webhook delivery

## Deployment

```bash
# Bootstrap (first time only)
cdk bootstrap aws://ACCOUNT-ID/us-east-1

# Synthesize CloudFormation templates
npm run synth

# Preview changes
npm run diff

# Deploy all stacks
npm run deploy

# Destroy (caution!)
npm run destroy
```

## Environment Variables

Set `STAGE` environment variable to control deployment stage:

```bash
export STAGE=dev
npm run deploy
```

Supported stages: `dev`, `staging`, `prod`

## Stack Dependencies

```
SecurityStack
    ├── StorageStack
    └── DatabaseStack

VpcStack
    ├── DatabaseStack
    ├── ApiStack
    ├── RealtimeStack
    └── WorkersStack

DatabaseStack
    ├── ApiStack
    ├── RealtimeStack
    └── WorkersStack

StorageStack
    ├── ApiStack
    └── WorkersStack
```

## Outputs

Each stack exports key values for cross-stack references:

- `VoiceDocAI-VpcId`
- `VoiceDocAI-DatabaseProxyEndpoint`
- `VoiceDocAI-DynamoTableName`
- `VoiceDocAI-ApiEndpoint`
- `VoiceDocAI-RealtimeDNS`
- `VoiceDocAI-OcrStateMachineArn`

## Cost Optimization

- Use VPC endpoints to avoid NAT Gateway data transfer costs
- Aurora Serverless v2 scales down to 0.5 ACU when idle
- DynamoDB on-demand billing
- S3 Glacier transition after 7 days
- Lambda provisioned concurrency only for critical paths

## Security Best Practices

- All secrets in Secrets Manager (no hardcoded credentials)
- KMS customer-managed keys for encryption at-rest
- Least-privilege IAM roles
- VPC isolation for databases
- TLS 1.2+ enforced
- WAF for API protection (optional)
