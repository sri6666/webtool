import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getDbConnection } from '../shared/db';

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const jobId = event.pathParameters?.id;
    const orgId = event.requestContext.authorizer?.orgId;

    if (!jobId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing job ID' }),
      };
    }

    const db = await getDbConnection();
    const result = await db.query(
      `SELECT id, org_id, type, status, params, result, error, created_at, updated_at
       FROM jobs
       WHERE id = $1 AND org_id = $2`,
      [jobId, orgId]
    );

    if (result.rows.length === 0) {
      return {
        statusCode: 404,
        body: JSON.stringify({ error: 'Job not found' }),
      };
    }

    const job = result.rows[0];

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: job.id,
        type: job.type,
        status: job.status,
        params: job.params,
        result: job.result,
        error: job.error,
        createdAt: job.created_at,
        updatedAt: job.updated_at,
      }),
    };
  } catch (error) {
    console.error('Error getting job:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
