import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import { getDbConnection } from '../shared/db';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { url } = body;
    const orgId = event.requestContext.authorizer?.orgId;

    if (!orgId) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Unauthorized' }),
      };
    }

    if (!url || !url.startsWith('https://')) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Invalid webhook URL (must be HTTPS)' }),
      };
    }

    const webhookId = uuidv4();
    const secret = crypto.randomBytes(32);

    // Insert webhook into database
    const db = await getDbConnection();
    await db.query(
      `INSERT INTO webhooks (id, org_id, url, secret, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [webhookId, orgId, url, secret]
    );

    return {
      statusCode: 201,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: webhookId,
        url,
        secret: secret.toString('hex'),
      }),
    };
  } catch (error) {
    console.error('Error creating webhook:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
