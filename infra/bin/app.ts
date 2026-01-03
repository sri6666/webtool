#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { VpcStack } from '../lib/vpc-stack';
import { SecurityStack } from '../lib/security-stack';
import { StorageStack } from '../lib/storage-stack';
import { DatabaseStack } from '../lib/database-stack';
import { ApiStack } from '../lib/api-stack';
import { RealtimeStack } from '../lib/realtime-stack';
import { WorkersStack } from '../lib/workers-stack';
import { LandingPageStack } from '../lib/landing-page-stack';
import { ConsoleStack } from '../lib/console-stack';

const app = new cdk.App();

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
};

const projectName = 'voice-doc-ai';
const stage = process.env.STAGE || 'dev';

// Tags applied to all resources
const tags = {
  Project: projectName,
  Stage: stage,
  ManagedBy: 'CDK',
};

// Security Stack - KMS, Secrets Manager
const securityStack = new SecurityStack(app, `${projectName}-security-${stage}`, {
  env,
  description: 'KMS keys and Secrets Manager for Voice & Document AI',
});

// VPC Stack - Networking foundation
const vpcStack = new VpcStack(app, `${projectName}-vpc-${stage}`, {
  env,
  description: 'VPC with public/private subnets, NAT, and VPC endpoints',
});

// Storage Stack - S3 buckets
const storageStack = new StorageStack(app, `${projectName}-storage-${stage}`, {
  env,
  description: 'S3 buckets for raw uploads, processed files, and logs',
  encryptionKey: securityStack.s3EncryptionKey,
});

// Database Stack - Aurora PostgreSQL Serverless v2 & DynamoDB
const databaseStack = new DatabaseStack(app, `${projectName}-database-${stage}`, {
  env,
  description: 'Aurora PostgreSQL Serverless v2 and DynamoDB table',
  vpc: vpcStack.vpc,
  databaseSecret: securityStack.databaseSecret,
  encryptionKey: securityStack.databaseEncryptionKey,
});

// API Stack - API Gateway + Lambda handlers
const apiStack = new ApiStack(app, `${projectName}-api-${stage}`, {
  env,
  description: 'API Gateway REST API with Lambda handlers',
  vpc: vpcStack.vpc,
  database: databaseStack.database,
  databaseSecret: securityStack.databaseSecret,
  dynamoTable: databaseStack.dynamoTable,
  rawBucket: storageStack.rawBucket,
  processedBucket: storageStack.processedBucket,
});

// Realtime Stack - ECS Fargate WebSocket gateway
const realtimeStack = new RealtimeStack(app, `${projectName}-realtime-${stage}`, {
  env,
  description: 'ECS Fargate WebSocket gateway for realtime STT',
  vpc: vpcStack.vpc,
  dynamoTable: databaseStack.dynamoTable,
  database: databaseStack.database,
  databaseSecret: securityStack.databaseSecret,
});

// Workers Stack - Step Functions for OCR pipeline
const workersStack = new WorkersStack(app, `${projectName}-workers-${stage}`, {
  env,
  description: 'Step Functions and Lambda workers for OCR and batch processing',
  vpc: vpcStack.vpc,
  database: databaseStack.database,
  databaseSecret: securityStack.databaseSecret,
  dynamoTable: databaseStack.dynamoTable,
  rawBucket: storageStack.rawBucket,
  processedBucket: storageStack.processedBucket,
});

// Landing Page Stack - CloudFront + S3
const landingPageStack = new LandingPageStack(app, `${projectName}-landing-${stage}`, {
  env,
  description: 'Landing page hosted on CloudFront + S3',
});

// Console Stack - CloudFront + S3
const consoleStack = new ConsoleStack(app, `${projectName}-console-${stage}`, {
  env,
  description: 'Web console for managing AI jobs',
});

// Apply tags to all stacks
[
  securityStack,
  vpcStack,
  storageStack,
  databaseStack,
  apiStack,
  realtimeStack,
  workersStack,
  landingPageStack,
  consoleStack,
].forEach((stack) => {
  Object.entries(tags).forEach(([key, value]) => {
    cdk.Tags.of(stack).add(key, value);
  });
});
