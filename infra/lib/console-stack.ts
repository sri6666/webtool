import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import { Construct } from 'constructs';

export interface ConsoleStackProps extends cdk.StackProps {
  domainName?: string;
  certificate?: acm.Certificate;
}

export class ConsoleStack extends cdk.Stack {
  public readonly distribution: cloudfront.Distribution;
  public readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props?: ConsoleStackProps) {
    super(scope, id, props);

    // S3 bucket for console static assets
    this.bucket = new s3.Bucket(this, 'ConsoleBucket', {
      bucketName: `voice-doc-ai-console-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      autoDeleteObjects: false,
      versioned: true,
    });

    // CloudFront distribution
    this.distribution = new cloudfront.Distribution(this, 'ConsoleDistribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(this.bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
      ],
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      enableLogging: true,
      comment: 'Voice & Document AI Console',
      domainNames: props?.domainName ? [props.domainName] : undefined,
      certificate: props?.certificate,
    });

    // Grant CloudFront access to S3 bucket
    this.bucket.addToResourcePolicy(
      new cdk.aws_iam.PolicyStatement({
        actions: ['s3:GetObject'],
        resources: [`${this.bucket.bucketArn}/*`],
        principals: [new cdk.aws_iam.ServicePrincipal('cloudfront.amazonaws.com')],
        conditions: {
          StringEquals: {
            'AWS:SourceArn': `arn:aws:cloudfront::${this.account}:distribution/${this.distribution.distributionId}`,
          },
        },
      })
    );

    // Deploy console assets
    new s3deploy.BucketDeployment(this, 'DeployConsole', {
      sources: [s3deploy.Source.asset('../console/dist')],
      destinationBucket: this.bucket,
      distribution: this.distribution,
      distributionPaths: ['/*'],
      prune: false,
    });

    // Outputs
    new cdk.CfnOutput(this, 'ConsoleUrl', {
      value: `https://${this.distribution.distributionDomainName}`,
      description: 'Console CloudFront URL',
      exportName: 'VoiceDocAI-ConsoleUrl',
    });

    new cdk.CfnOutput(this, 'ConsoleBucketName', {
      value: this.bucket.bucketName,
      description: 'Console S3 bucket name',
      exportName: 'VoiceDocAI-ConsoleBucketName',
    });

    new cdk.CfnOutput(this, 'ConsoleDistributionId', {
      value: this.distribution.distributionId,
      description: 'CloudFront distribution ID for console',
      exportName: 'VoiceDocAI-ConsoleDistributionId',
    });
  }
}
