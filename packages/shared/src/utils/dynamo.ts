import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export interface DynamoTableConfig {
  tableName: string;
}

export class DynamoHelper {
  constructor(private config: DynamoTableConfig) {}

  async getApiKey(keyHash: string) {
    const result = await docClient.send(
      new GetCommand({
        TableName: this.config.tableName,
        Key: {
          pk: `APIKEY#${keyHash}`,
          sk: `APIKEY#${keyHash}`,
        },
      })
    );
    return result.Item;
  }

  async putSession(sessionId: string, data: Record<string, any>) {
    await docClient.send(
      new PutCommand({
        TableName: this.config.tableName,
        Item: {
          pk: `WSSESSION#${sessionId}`,
          sk: `WSSESSION#${sessionId}`,
          ...data,
          ttl: Math.floor(Date.now() / 1000) + 3600, // 1 hour
        },
      })
    );
  }

  async checkRateLimit(apiKeyHash: string, limit: number): Promise<boolean> {
    const now = Math.floor(Date.now() / 1000);
    const minute = Math.floor(now / 60);
    const key = `RATELIMIT#${apiKeyHash}:${minute}`;

    try {
      const result = await docClient.send(
        new UpdateCommand({
          TableName: this.config.tableName,
          Key: {
            pk: key,
            sk: key,
          },
          UpdateExpression: 'ADD #count :inc SET #ttl = :ttl',
          ExpressionAttributeNames: {
            '#count': 'count',
            '#ttl': 'ttl',
          },
          ExpressionAttributeValues: {
            ':inc': 1,
            ':ttl': now + 120, // 2 minutes TTL
            ':limit': limit,
          },
          ConditionExpression: 'attribute_not_exists(#count) OR #count < :limit',
          ReturnValues: 'ALL_NEW',
        })
      );

      return true;
    } catch (error: any) {
      if (error.name === 'ConditionalCheckFailedException') {
        return false; // Rate limit exceeded
      }
      throw error;
    }
  }

  async putIdempotencyKey(key: string, result: any): Promise<void> {
    await docClient.send(
      new PutCommand({
        TableName: this.config.tableName,
        Item: {
          pk: `IDEMPOTENCY#${key}`,
          sk: `IDEMPOTENCY#${key}`,
          result,
          ttl: Math.floor(Date.now() / 1000) + 86400, // 24 hours
        },
      })
    );
  }

  async getIdempotencyKey(key: string) {
    const result = await docClient.send(
      new GetCommand({
        TableName: this.config.tableName,
        Key: {
          pk: `IDEMPOTENCY#${key}`,
          sk: `IDEMPOTENCY#${key}`,
        },
      })
    );
    return result.Item?.result;
  }
}
