import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';

export class VpcStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // VPC with 3 AZs, public and private subnets
    this.vpc = new ec2.Vpc(this, 'VoiceDocAIVpc', {
      vpcName: 'voice-doc-ai-vpc',
      maxAzs: 3,
      natGateways: 3, // One NAT per AZ for high availability
      ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
      subnetConfiguration: [
        {
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: 24,
        },
        {
          name: 'Private',
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
          cidrMask: 24,
        },
        {
          name: 'Isolated',
          subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
          cidrMask: 24,
        },
      ],
      enableDnsHostnames: true,
      enableDnsSupport: true,
    });

    // VPC Endpoints for cost optimization and security
    // S3 Gateway Endpoint (no charge)
    this.vpc.addGatewayEndpoint('S3Endpoint', {
      service: ec2.GatewayVpcEndpointAwsService.S3,
      subnets: [
        {
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
        {
          subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
        },
      ],
    });

    // DynamoDB Gateway Endpoint (no charge)
    this.vpc.addGatewayEndpoint('DynamoDBEndpoint', {
      service: ec2.GatewayVpcEndpointAwsService.DYNAMODB,
      subnets: [
        {
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
      ],
    });

    // Interface endpoints for AWS services (reduce NAT data transfer costs)
    const interfaceEndpoints = [
      { name: 'ECR', service: ec2.InterfaceVpcEndpointAwsService.ECR },
      { name: 'ECR-Docker', service: ec2.InterfaceVpcEndpointAwsService.ECR_DOCKER },
      { name: 'SecretsManager', service: ec2.InterfaceVpcEndpointAwsService.SECRETS_MANAGER },
      { name: 'CloudWatch', service: ec2.InterfaceVpcEndpointAwsService.CLOUDWATCH_LOGS },
      { name: 'STS', service: ec2.InterfaceVpcEndpointAwsService.STS },
    ];

    interfaceEndpoints.forEach(({ name, service }) => {
      this.vpc.addInterfaceEndpoint(`${name}Endpoint`, {
        service,
        subnets: {
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
        privateDnsEnabled: true,
      });
    });

    // Security group for VPC endpoints
    const vpceSecurityGroup = new ec2.SecurityGroup(this, 'VPCEndpointSecurityGroup', {
      vpc: this.vpc,
      description: 'Security group for VPC endpoints',
      allowAllOutbound: true,
    });

    vpceSecurityGroup.addIngressRule(
      ec2.Peer.ipv4(this.vpc.vpcCidrBlock),
      ec2.Port.tcp(443),
      'Allow HTTPS from VPC'
    );

    // Flow logs for network monitoring and troubleshooting
    new ec2.FlowLog(this, 'VpcFlowLog', {
      resourceType: ec2.FlowLogResourceType.fromVpc(this.vpc),
      trafficType: ec2.FlowLogTrafficType.ALL,
      destination: ec2.FlowLogDestination.toCloudWatchLogs(),
    });

    // Outputs
    new cdk.CfnOutput(this, 'VpcId', {
      value: this.vpc.vpcId,
      description: 'VPC ID',
      exportName: 'VoiceDocAI-VpcId',
    });

    new cdk.CfnOutput(this, 'VpcCidr', {
      value: this.vpc.vpcCidrBlock,
      description: 'VPC CIDR block',
      exportName: 'VoiceDocAI-VpcCidr',
    });

    new cdk.CfnOutput(this, 'AvailabilityZones', {
      value: cdk.Fn.join(',', this.vpc.availabilityZones),
      description: 'Availability Zones',
      exportName: 'VoiceDocAI-AvailabilityZones',
    });
  }
}
