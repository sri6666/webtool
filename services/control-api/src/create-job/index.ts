import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { v4 as uuidv4 } from 'uuid';
import { getDbConnection } from '../shared/db';

const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const sqsClient = new SQSClient({});

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { type, params, inputFileId } = body;
    const orgId = event.requestContext.authorizer?.orgId;

    if (!orgId) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Unauthorized' }),
      };
    }

    if (!['stt', 'ocr', 'tts'].includes(type)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Invalid job type' }),
      };
    }

    const jobId = uuidv4();

    // Insert job into PostgreSQL
    const db = await getDbConnection();
    await db.query(
      `INSERT INTO jobs (id, org_id, type, status, input_file, params, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
      [jobId, orgId, type, 'queued', inputFileId || null, JSON.stringify(params)]
    );

    // Send to SQS for async processing
    const queueUrl = process.env.JOBS_QUEUE_URL!;
    await sqsClient.send(
      new SendMessageCommand({
        QueueUrl: queueUrl,
        MessageBody: JSON.stringify({
          jobId,
          orgId,
          type,
          params,
          inputFileId,
        }),
      })
    );

    return {
      statusCode: 201,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: jobId,
        type,
        status: 'queued',
        createdAt: new Date().toISOString(),
      }),
    };
  } catch (error) {
    console.error('Error creating job:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
