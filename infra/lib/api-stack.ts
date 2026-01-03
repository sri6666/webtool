import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export interface ApiStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
  database: rds.DatabaseCluster;
  databaseSecret: secretsmanager.Secret;
  dynamoTable: dynamodb.Table;
  rawBucket: s3.Bucket;
  processedBucket: s3.Bucket;
}

export class ApiStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;
  public readonly jobsQueue: cdk.aws_sqs.Queue;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    // SQS queue for async job processing
    const deadLetterQueue = new cdk.aws_sqs.Queue(this, 'JobsDLQ', {
      queueName: 'voice-doc-ai-jobs-dlq',
      retentionPeriod: cdk.Duration.days(14),
    });

    this.jobsQueue = new cdk.aws_sqs.Queue(this, 'JobsQueue', {
      queueName: 'voice-doc-ai-jobs',
      visibilityTimeout: cdk.Duration.minutes(15),
      receiveMessageWaitTime: cdk.Duration.seconds(20),
      deadLetterQueue: {
        queue: deadLetterQueue,
        maxReceiveCount: 3,
      },
    });

    // Lambda execution role
    const lambdaRole = new iam.Role(this, 'LambdaExecutionRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant permissions
    props.databaseSecret.grantRead(lambdaRole);
    props.database.grantConnect(lambdaRole);
    props.dynamoTable.grantReadWriteData(lambdaRole);
    props.rawBucket.grantReadWrite(lambdaRole);
    props.processedBucket.grantReadWrite(lambdaRole);
    this.jobsQueue.grantSendMessages(lambdaRole);

    // Grant AWS AI service permissions
    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'transcribe:StartTranscriptionJob',
          'transcribe:GetTranscriptionJob',
          'textract:StartDocumentAnalysis',
          'textract:GetDocumentAnalysis',
          'polly:SynthesizeSpeech',
          'bedrock:InvokeModel',
        ],
        resources: ['*'],
      })
    );

    // Security group for Lambda
    const lambdaSG = new ec2.SecurityGroup(this, 'LambdaSecurityGroup', {
      vpc: props.vpc,
      description: 'Security group for API Lambda functions',
      allowAllOutbound: true,
    });

    // Common Lambda environment variables
    const lambdaEnvironment = {
      DATABASE_SECRET_ARN: props.databaseSecret.secretArn,
      DATABASE_ENDPOINT: props.database.clusterEndpoint.hostname,
      DYNAMO_TABLE_NAME: props.dynamoTable.tableName,
      RAW_BUCKET_NAME: props.rawBucket.bucketName,
      PROCESSED_BUCKET_NAME: props.processedBucket.bucketName,
      JOBS_QUEUE_URL: this.jobsQueue.queueUrl,
    };

    // Lambda function for creating jobs
    const createJobFunction = new lambda.Function(this, 'CreateJobFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/create-job'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
    });

    // Lambda function for getting job status
    const getJobFunction = new lambda.Function(this, 'GetJobFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/get-job'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
    });

    // Lambda function for file upload presigned URLs
    const createFileFunction = new lambda.Function(this, 'CreateFileFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/create-file'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
    });

    // Lambda function for file download presigned URLs
    const getFileFunction = new lambda.Function(this, 'GetFileFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/get-file'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
    });

    // Lambda function for TTS synthesis
    const createTTSFunction = new lambda.Function(this, 'CreateTTSFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/create-tts'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(1),
      memorySize: 512,
    });

    // Lambda function for webhooks
    const createWebhookFunction = new lambda.Function(this, 'CreateWebhookFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/create-webhook'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
    });

    // Lambda authorizer for API key validation
    const authorizerFunction = new lambda.Function(this, 'AuthorizerFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/control-api/dist/authorizer'),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: {
        DYNAMO_TABLE_NAME: props.dynamoTable.tableName,
      },
      timeout: cdk.Duration.seconds(5),
      memorySize: 256,
    });

    // API Gateway REST API
    this.api = new apigateway.RestApi(this, 'VoiceDocAIApi', {
      restApiName: 'Voice & Document AI',
      description: 'REST API for TTS, STT, and OCR services',
      deployOptions: {
        stageName: 'v1',
        throttlingRateLimit: 1000,
        throttlingBurstLimit: 2000,
        metricsEnabled: true,
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
        dataTraceEnabled: true,
      },
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS, // TODO: Restrict in production
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'X-Api-Key', 'Authorization', 'Idempotency-Key'],
        allowCredentials: true,
      },
    });

    // Lambda authorizer
    const authorizer = new apigateway.TokenAuthorizer(this, 'ApiAuthorizer', {
      handler: authorizerFunction,
      identitySource: 'method.request.header.X-Api-Key',
      resultsCacheTtl: cdk.Duration.minutes(5),
    });

    // API resources and methods
    const v1 = this.api.root.addResource('v1');

    // /v1/jobs
    const jobs = v1.addResource('jobs');
    jobs.addMethod('POST', new apigateway.LambdaIntegration(createJobFunction), {
      authorizer,
    });

    const job = jobs.addResource('{id}');
    job.addMethod('GET', new apigateway.LambdaIntegration(getJobFunction), {
      authorizer,
    });

    // /v1/files
    const files = v1.addResource('files');
    files.addMethod('POST', new apigateway.LambdaIntegration(createFileFunction), {
      authorizer,
    });

    const file = files.addResource('{id}');
    file.addMethod('GET', new apigateway.LambdaIntegration(getFileFunction), {
      authorizer,
    });

    // /v1/tts
    const tts = v1.addResource('tts');
    tts.addMethod('POST', new apigateway.LambdaIntegration(createTTSFunction), {
      authorizer,
    });

    // /v1/webhooks
    const webhooks = v1.addResource('webhooks');
    webhooks.addMethod('POST', new apigateway.LambdaIntegration(createWebhookFunction), {
      authorizer,
    });

    // Outputs
    new cdk.CfnOutput(this, 'ApiEndpoint', {
      value: this.api.url,
      description: 'API Gateway endpoint URL',
      exportName: 'VoiceDocAI-ApiEndpoint',
    });

    new cdk.CfnOutput(this, 'JobsQueueUrl', {
      value: this.jobsQueue.queueUrl,
      description: 'SQS queue URL for async jobs',
      exportName: 'VoiceDocAI-JobsQueueUrl',
    });
  }
}
