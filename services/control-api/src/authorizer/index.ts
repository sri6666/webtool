import { APIGatewayTokenAuthorizerEvent, APIGatewayAuthorizerResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import * as crypto from 'crypto';

const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);

export const handler = async (
  event: APIGatewayTokenAuthorizerEvent
): Promise<APIGatewayAuthorizerResult> => {
  const tableName = process.env.DYNAMO_TABLE_NAME!;
  const apiKey = event.authorizationToken;

  try {
    // Hash the API key
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    // Look up the API key in DynamoDB
    const result = await docClient.send(
      new GetCommand({
        TableName: tableName,
        Key: {
          pk: `APIKEY#${keyHash}`,
          sk: `APIKEY#${keyHash}`,
        },
      })
    );

    if (!result.Item) {
      throw new Error('Unauthorized');
    }

    const { orgId, rateLimit, revoked } = result.Item;

    if (revoked) {
      throw new Error('API key revoked');
    }

    // Check rate limit
    const now = Math.floor(Date.now() / 1000);
    const minute = Math.floor(now / 60);
    const rateLimitKey = `RATELIMIT#${keyHash}:${minute}`;

    // TODO: Implement rate limit check using DynamoDB atomic counter

    // Generate policy
    return generatePolicy(orgId, 'Allow', event.methodArn, {
      orgId,
      apiKeyHash: keyHash,
    });
  } catch (error) {
    console.error('Authorization error:', error);
    throw new Error('Unauthorized');
  }
};

function generatePolicy(
  principalId: string,
  effect: 'Allow' | 'Deny',
  resource: string,
  context: Record<string, string>
): APIGatewayAuthorizerResult {
  return {
    principalId,
    policyDocument: {
      Version: '2012-10-17',
      Statement: [
        {
          Action: 'execute-api:Invoke',
          Effect: effect,
          Resource: resource,
        },
      ],
    },
    context,
  };
}
