import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { getDbConnection } from '../shared/db';

const s3Client = new S3Client({});

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { kind, fileName, contentType } = body;
    const orgId = event.requestContext.authorizer?.orgId;

    if (!orgId) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Unauthorized' }),
      };
    }

    if (!['audio', 'image', 'pdf'].includes(kind)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Invalid file kind' }),
      };
    }

    const fileId = uuidv4();
    const bucketName = process.env.RAW_BUCKET_NAME!;
    const key = `${orgId}/${fileId}/${fileName}`;

    // Generate presigned URL for upload
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 600 }); // 10 minutes

    // Insert file record into database
    const db = await getDbConnection();
    await db.query(
      `INSERT INTO files (id, org_id, kind, s3_bucket, s3_key, bytes, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [fileId, orgId, kind, bucketName, key, 0] // bytes updated after upload
    );

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileId,
        uploadUrl,
        expiresIn: 600,
      }),
    };
  } catch (error) {
    console.error('Error creating file:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
