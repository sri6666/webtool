import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export interface WorkersStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
  database: rds.DatabaseCluster;
  databaseSecret: secretsmanager.Secret;
  dynamoTable: dynamodb.Table;
  rawBucket: s3.Bucket;
  processedBucket: s3.Bucket;
}

export class WorkersStack extends cdk.Stack {
  public readonly ocrStateMachine: sfn.StateMachine;
  public readonly batchSTTStateMachine: sfn.StateMachine;

  constructor(scope: Construct, id: string, props: WorkersStackProps) {
    super(scope, id, props);

    // Lambda execution role
    const lambdaRole = new iam.Role(this, 'WorkerLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant permissions
    props.databaseSecret.grantRead(lambdaRole);
    props.database.grantConnect(lambdaRole);
    props.dynamoTable.grantReadWriteData(lambdaRole);
    props.rawBucket.grantRead(lambdaRole);
    props.processedBucket.grantReadWrite(lambdaRole);

    // Grant AI service permissions
    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'textract:StartDocumentAnalysis',
          'textract:GetDocumentAnalysis',
          'textract:AnalyzeDocument',
          'transcribe:StartTranscriptionJob',
          'transcribe:GetTranscriptionJob',
          'bedrock:InvokeModel',
        ],
        resources: ['*'],
      })
    );

    // Security group for Lambda
    const lambdaSG = new ec2.SecurityGroup(this, 'WorkerLambdaSG', {
      vpc: props.vpc,
      description: 'Security group for worker Lambda functions',
      allowAllOutbound: true,
    });

    // Common Lambda environment
    const lambdaEnvironment = {
      DATABASE_SECRET_ARN: props.databaseSecret.secretArn,
      DATABASE_ENDPOINT: props.database.clusterEndpoint.hostname,
      DYNAMO_TABLE_NAME: props.dynamoTable.tableName,
      RAW_BUCKET_NAME: props.rawBucket.bucketName,
      PROCESSED_BUCKET_NAME: props.processedBucket.bucketName,
    };

    // OCR Worker Lambdas
    const ocrStartFunction = new lambda.Function(this, 'OcrStartFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/start'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
    });

    const ocrPollFunction = new lambda.Function(this, 'OcrPollFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/poll'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
    });

    const ocrProcessFunction = new lambda.Function(this, 'OcrProcessFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/process'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(5),
      memorySize: 1024,
    });

    const summarizeFunction = new lambda.Function(this, 'SummarizeFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/summarize'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(2),
      memorySize: 512,
    });

    const notifyFunction = new lambda.Function(this, 'NotifyFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/notify'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
    });

    // OCR Step Functions State Machine
    const startOcrTask = new tasks.LambdaInvoke(this, 'StartTextract', {
      lambdaFunction: ocrStartFunction,
      resultPath: '$.textractJobId',
    });

    const waitForTextract = new sfn.Wait(this, 'WaitForTextract', {
      time: sfn.WaitTime.duration(cdk.Duration.seconds(10)),
    });

    const pollTextractTask = new tasks.LambdaInvoke(this, 'PollTextract', {
      lambdaFunction: ocrPollFunction,
      resultPath: '$.textractStatus',
    });

    const checkTextractStatus = new sfn.Choice(this, 'CheckTextractStatus')
      .when(sfn.Condition.stringEquals('$.textractStatus.Payload.status', 'IN_PROGRESS'), waitForTextract)
      .when(sfn.Condition.stringEquals('$.textractStatus.Payload.status', 'SUCCEEDED'), new tasks.LambdaInvoke(this, 'ProcessResults', {
        lambdaFunction: ocrProcessFunction,
        resultPath: '$.processedResults',
      }))
      .otherwise(new sfn.Fail(this, 'TextractFailed', {
        error: 'TextractJobFailed',
        cause: 'Textract job failed or timed out',
      }));

    const summarizeTask = new tasks.LambdaInvoke(this, 'Summarize', {
      lambdaFunction: summarizeFunction,
      resultPath: '$.summary',
    });

    const notifyTask = new tasks.LambdaInvoke(this, 'NotifyWebhook', {
      lambdaFunction: notifyFunction,
    });

    // OCR workflow definition
    const ocrDefinition = startOcrTask
      .next(waitForTextract)
      .next(pollTextractTask)
      .next(checkTextractStatus);

    this.ocrStateMachine = new sfn.StateMachine(this, 'OcrStateMachine', {
      stateMachineName: 'voice-doc-ai-ocr-pipeline',
      definition: ocrDefinition,
      timeout: cdk.Duration.minutes(30),
      tracingEnabled: true,
    });

    // Batch STT Worker Lambda
    const sttStartFunction = new lambda.Function(this, 'SttStartFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/stt-start'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
    });

    const sttPollFunction = new lambda.Function(this, 'SttPollFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/stt-poll'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
    });

    const sttProcessFunction = new lambda.Function(this, 'SttProcessFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../services/workers/ocr/dist/stt-process'),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSG],
      role: lambdaRole,
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(5),
      memorySize: 1024,
    });

    // Batch STT State Machine
    const startSttTask = new tasks.LambdaInvoke(this, 'StartTranscribe', {
      lambdaFunction: sttStartFunction,
      resultPath: '$.transcribeJobId',
    });

    const waitForTranscribe = new sfn.Wait(this, 'WaitForTranscribe', {
      time: sfn.WaitTime.duration(cdk.Duration.seconds(10)),
    });

    const pollTranscribeTask = new tasks.LambdaInvoke(this, 'PollTranscribe', {
      lambdaFunction: sttPollFunction,
      resultPath: '$.transcribeStatus',
    });

    const checkTranscribeStatus = new sfn.Choice(this, 'CheckTranscribeStatus')
      .when(sfn.Condition.stringEquals('$.transcribeStatus.Payload.status', 'IN_PROGRESS'), waitForTranscribe)
      .when(sfn.Condition.stringEquals('$.transcribeStatus.Payload.status', 'COMPLETED'), new tasks.LambdaInvoke(this, 'ProcessTranscript', {
        lambdaFunction: sttProcessFunction,
        resultPath: '$.processedTranscript',
      }))
      .otherwise(new sfn.Fail(this, 'TranscribeFailed', {
        error: 'TranscribeJobFailed',
        cause: 'Transcribe job failed or timed out',
      }));

    const sttDefinition = startSttTask
      .next(waitForTranscribe)
      .next(pollTranscribeTask)
      .next(checkTranscribeStatus);

    this.batchSTTStateMachine = new sfn.StateMachine(this, 'BatchSttStateMachine', {
      stateMachineName: 'voice-doc-ai-batch-stt-pipeline',
      definition: sttDefinition,
      timeout: cdk.Duration.hours(2),
      tracingEnabled: true,
    });

    // Outputs
    new cdk.CfnOutput(this, 'OcrStateMachineArn', {
      value: this.ocrStateMachine.stateMachineArn,
      description: 'OCR pipeline State Machine ARN',
      exportName: 'VoiceDocAI-OcrStateMachineArn',
    });

    new cdk.CfnOutput(this, 'BatchSttStateMachineArn', {
      value: this.batchSTTStateMachine.stateMachineArn,
      description: 'Batch STT pipeline State Machine ARN',
      exportName: 'VoiceDocAI-BatchSttStateMachineArn',
    });
  }
}
