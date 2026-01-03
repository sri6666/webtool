import * as cdk from 'aws-cdk-lib';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';

export class SecurityStack extends cdk.Stack {
  public readonly s3EncryptionKey: kms.Key;
  public readonly databaseEncryptionKey: kms.Key;
  public readonly databaseSecret: secretsmanager.Secret;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // KMS key for S3 bucket encryption
    this.s3EncryptionKey = new kms.Key(this, 'S3EncryptionKey', {
      description: 'KMS key for S3 bucket encryption (raw, processed, logs)',
      enableKeyRotation: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      alias: 'voice-doc-ai/s3',
    });

    // KMS key for database encryption
    this.databaseEncryptionKey = new kms.Key(this, 'DatabaseEncryptionKey', {
      description: 'KMS key for Aurora PostgreSQL and DynamoDB encryption',
      enableKeyRotation: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      alias: 'voice-doc-ai/database',
    });

    // Secret for database credentials
    this.databaseSecret = new secretsmanager.Secret(this, 'DatabaseSecret', {
      description: 'Master credentials for Aurora PostgreSQL',
      secretName: 'voice-doc-ai/database/master',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: 'dbadmin' }),
        generateStringKey: 'password',
        excludeCharacters: '"@/\\',
        passwordLength: 32,
      },
      encryptionKey: this.databaseEncryptionKey,
    });

    // Outputs
    new cdk.CfnOutput(this, 'S3EncryptionKeyArn', {
      value: this.s3EncryptionKey.keyArn,
      description: 'ARN of KMS key for S3 encryption',
      exportName: 'VoiceDocAI-S3EncryptionKeyArn',
    });

    new cdk.CfnOutput(this, 'DatabaseEncryptionKeyArn', {
      value: this.databaseEncryptionKey.keyArn,
      description: 'ARN of KMS key for database encryption',
      exportName: 'VoiceDocAI-DatabaseEncryptionKeyArn',
    });

    new cdk.CfnOutput(this, 'DatabaseSecretArn', {
      value: this.databaseSecret.secretArn,
      description: 'ARN of database master secret',
      exportName: 'VoiceDocAI-DatabaseSecretArn',
    });
  }
}
