import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';

export interface DatabaseStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
  databaseSecret: secretsmanager.Secret;
  encryptionKey: kms.Key;
}

export class DatabaseStack extends cdk.Stack {
  public readonly database: rds.DatabaseCluster;
  public readonly databaseProxy: rds.DatabaseProxy;
  public readonly dynamoTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props: DatabaseStackProps) {
    super(scope, id, props);

    // Security group for Aurora
    const dbSecurityGroup = new ec2.SecurityGroup(this, 'DatabaseSecurityGroup', {
      vpc: props.vpc,
      description: 'Security group for Aurora PostgreSQL cluster',
      allowAllOutbound: true,
    });

    dbSecurityGroup.addIngressRule(
      ec2.Peer.ipv4(props.vpc.vpcCidrBlock),
      ec2.Port.tcp(5432),
      'Allow PostgreSQL access from VPC'
    );

    // Aurora PostgreSQL Serverless v2 Cluster
    this.database = new rds.DatabaseCluster(this, 'AuroraCluster', {
      engine: rds.DatabaseClusterEngine.auroraPostgres({
        version: rds.AuroraPostgresEngineVersion.VER_16_4,
      }),
      credentials: rds.Credentials.fromSecret(props.databaseSecret),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
      },
      securityGroups: [dbSecurityGroup],
      serverlessV2MinCapacity: 0.5,
      serverlessV2MaxCapacity: 4,
      writer: rds.ClusterInstance.serverlessV2('writer', {
        publiclyAccessible: false,
        enablePerformanceInsights: true,
        performanceInsightEncryptionKey: props.encryptionKey,
        performanceInsightRetention: rds.PerformanceInsightRetention.DEFAULT,
      }),
      readers: [
        rds.ClusterInstance.serverlessV2('reader1', {
          scaleWithWriter: true,
          publiclyAccessible: false,
          enablePerformanceInsights: true,
          performanceInsightEncryptionKey: props.encryptionKey,
        }),
      ],
      defaultDatabaseName: 'voicedocai',
      storageEncrypted: true,
      storageEncryptionKey: props.encryptionKey,
      backup: {
        retention: cdk.Duration.days(7),
        preferredWindow: '03:00-04:00',
      },
      preferredMaintenanceWindow: 'sun:04:00-sun:05:00',
      cloudwatchLogsExports: ['postgresql'],
      cloudwatchLogsRetention: cdk.aws_logs.RetentionDays.ONE_MONTH,
      deletionProtection: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // RDS Proxy for connection pooling
    this.databaseProxy = new rds.DatabaseProxy(this, 'DatabaseProxy', {
      proxyTarget: rds.ProxyTarget.fromCluster(this.database),
      secrets: [props.databaseSecret],
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [dbSecurityGroup],
      requireTLS: true,
      maxConnectionsPercent: 100,
      maxIdleConnectionsPercent: 50,
      sessionPinningFilters: [rds.SessionPinningFilter.EXCLUDE_VARIABLE_SETS],
      debugLogging: false,
    });

    // DynamoDB table for API keys, sessions, rate limits, idempotency
    this.dynamoTable = new dynamodb.Table(this, 'DynamoTable', {
      tableName: 'voice-doc-ai',
      partitionKey: {
        name: 'pk',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'sk',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey: props.encryptionKey,
      pointInTimeRecovery: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      timeToLiveAttribute: 'ttl',
      stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,
    });

    // GSI for querying by organization
    this.dynamoTable.addGlobalSecondaryIndex({
      indexName: 'gsi1',
      partitionKey: {
        name: 'gsi1pk',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'gsi1sk',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // GSI for reverse lookups
    this.dynamoTable.addGlobalSecondaryIndex({
      indexName: 'gsi2',
      partitionKey: {
        name: 'gsi2pk',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'gsi2sk',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Custom resource to initialize database schema
    const initDbFunction = new cdk.aws_lambda.Function(this, 'InitDbFunction', {
      runtime: cdk.aws_lambda.Runtime.PYTHON_3_12,
      handler: 'index.handler',
      code: cdk.aws_lambda.Code.fromInline(`
import json
import boto3
import psycopg2
import cfnresponse

def handler(event, context):
    try:
        if event['RequestType'] == 'Delete':
            cfnresponse.send(event, context, cfnresponse.SUCCESS, {})
            return

        # Get database credentials from Secrets Manager
        secret_arn = event['ResourceProperties']['SecretArn']
        proxy_endpoint = event['ResourceProperties']['ProxyEndpoint']
        database_name = event['ResourceProperties']['DatabaseName']

        secrets_client = boto3.client('secretsmanager')
        secret_response = secrets_client.get_secret_value(SecretId=secret_arn)
        secret = json.loads(secret_response['SecretString'])

        # Connect to database via RDS Proxy
        conn = psycopg2.connect(
            host=proxy_endpoint,
            port=5432,
            database=database_name,
            user=secret['username'],
            password=secret['password'],
            sslmode='require'
        )

        cur = conn.cursor()

        # Create schema from spec
        schema_sql = """
        -- Enable UUID extension
        CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
        CREATE EXTENSION IF NOT EXISTS "citext";

        -- Organizations
        CREATE TABLE IF NOT EXISTS organizations (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name text NOT NULL,
          created_at timestamptz DEFAULT now()
        );

        -- Users
        CREATE TABLE IF NOT EXISTS users (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
          email citext UNIQUE NOT NULL,
          role text CHECK (role IN ('owner','admin','member')) NOT NULL,
          created_at timestamptz DEFAULT now()
        );

        -- API Keys
        CREATE TABLE IF NOT EXISTS api_keys (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
          name text NOT NULL,
          key_hash bytea NOT NULL,
          rate_limit_per_min int DEFAULT 60,
          created_at timestamptz DEFAULT now(),
          revoked_at timestamptz
        );

        -- Files
        CREATE TABLE IF NOT EXISTS files (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
          kind text CHECK (kind IN ('audio','image','pdf','text','audio_tts')),
          s3_bucket text NOT NULL,
          s3_key text NOT NULL,
          bytes bigint NOT NULL,
          sha256 bytea,
          created_at timestamptz DEFAULT now()
        );

        -- Jobs
        CREATE TABLE IF NOT EXISTS jobs (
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

        -- Usage events
        CREATE TABLE IF NOT EXISTS usage_events (
          id bigserial PRIMARY KEY,
          org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
          api_key uuid REFERENCES api_keys(id),
          kind text CHECK (kind IN ('stt_min','ocr_page','tts_char')),
          quantity int NOT NULL,
          job_id uuid REFERENCES jobs(id),
          created_at timestamptz DEFAULT now()
        );

        -- Webhooks
        CREATE TABLE IF NOT EXISTS webhooks (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
          url text NOT NULL,
          secret bytea NOT NULL,
          created_at timestamptz DEFAULT now()
        );

        -- Indexes
        CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id);
        CREATE INDEX IF NOT EXISTS idx_api_keys_org_id ON api_keys(org_id);
        CREATE INDEX IF NOT EXISTS idx_files_org_id ON files(org_id);
        CREATE INDEX IF NOT EXISTS idx_jobs_org_id ON jobs(org_id);
        CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
        CREATE INDEX IF NOT EXISTS idx_usage_events_org_id ON usage_events(org_id);
        CREATE INDEX IF NOT EXISTS idx_usage_events_created_at ON usage_events(created_at);
        """

        cur.execute(schema_sql)
        conn.commit()
        cur.close()
        conn.close()

        cfnresponse.send(event, context, cfnresponse.SUCCESS, {})
    except Exception as e:
        print(f"Error: {str(e)}")
        cfnresponse.send(event, context, cfnresponse.FAILED, {'Error': str(e)})
`),
      timeout: cdk.Duration.minutes(5),
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [dbSecurityGroup],
      environment: {
        SECRET_ARN: props.databaseSecret.secretArn,
      },
    });

    // Grant permissions to Lambda
    props.databaseSecret.grantRead(initDbFunction);
    this.database.grantConnect(initDbFunction);

    // Layer for psycopg2
    const psycopg2Layer = new cdk.aws_lambda.LayerVersion(this, 'Psycopg2Layer', {
      code: cdk.aws_lambda.Code.fromAsset('layers/psycopg2'),
      compatibleRuntimes: [cdk.aws_lambda.Runtime.PYTHON_3_12],
      description: 'PostgreSQL adapter for Python',
    });
    initDbFunction.addLayers(psycopg2Layer);

    // Custom resource to initialize schema
    const dbInit = new cdk.CustomResource(this, 'DatabaseInit', {
      serviceToken: initDbFunction.functionArn,
      properties: {
        SecretArn: props.databaseSecret.secretArn,
        ProxyEndpoint: this.databaseProxy.endpoint,
        DatabaseName: 'voicedocai',
        Timestamp: Date.now(), // Force update on every deployment
      },
    });

    dbInit.node.addDependency(this.databaseProxy);

    // Outputs
    new cdk.CfnOutput(this, 'DatabaseClusterEndpoint', {
      value: this.database.clusterEndpoint.hostname,
      description: 'Aurora PostgreSQL cluster endpoint',
      exportName: 'VoiceDocAI-DatabaseEndpoint',
    });

    new cdk.CfnOutput(this, 'DatabaseProxyEndpoint', {
      value: this.databaseProxy.endpoint,
      description: 'RDS Proxy endpoint',
      exportName: 'VoiceDocAI-DatabaseProxyEndpoint',
    });

    new cdk.CfnOutput(this, 'DynamoTableName', {
      value: this.dynamoTable.tableName,
      description: 'DynamoDB table name',
      exportName: 'VoiceDocAI-DynamoTableName',
    });

    new cdk.CfnOutput(this, 'DynamoTableArn', {
      value: this.dynamoTable.tableArn,
      description: 'DynamoDB table ARN',
      exportName: 'VoiceDocAI-DynamoTableArn',
    });
  }
}
