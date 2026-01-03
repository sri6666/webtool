import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getDbConnection } from '../shared/db';

const s3Client = new S3Client({});

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const fileId = event.pathParameters?.id;
    const orgId = event.requestContext.authorizer?.orgId;

    if (!fileId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing file ID' }),
      };
    }

    // Get file metadata from database
    const db = await getDbConnection();
    const result = await db.query(
      `SELECT id, s3_bucket, s3_key FROM files WHERE id = $1 AND org_id = $2`,
      [fileId, orgId]
    );

    if (result.rows.length === 0) {
      return {
        statusCode: 404,
        body: JSON.stringify({ error: 'File not found' }),
      };
    }

    const file = result.rows[0];

    // Generate presigned URL for download
    const command = new GetObjectCommand({
      Bucket: file.s3_bucket,
      Key: file.s3_key,
    });

    const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 600 }); // 10 minutes

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileId: file.id,
        downloadUrl,
        expiresIn: 600,
      }),
    };
  } catch (error) {
    console.error('Error getting file:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
