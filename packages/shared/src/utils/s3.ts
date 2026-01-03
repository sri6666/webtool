import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const client = new S3Client({});

export async function generatePresignedUploadUrl(
  bucket: string,
  key: string,
  contentType?: string,
  expiresIn = 600
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  return getSignedUrl(client, command, { expiresIn });
}

export async function generatePresignedDownloadUrl(
  bucket: string,
  key: string,
  expiresIn = 600
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  return getSignedUrl(client, command, { expiresIn });
}

export function parseS3Url(url: string): { bucket: string; key: string } {
  const match = url.match(/^s3:\/\/([^/]+)\/(.+)$/);
  if (!match) {
    throw new Error('Invalid S3 URL format');
  }
  return {
    bucket: match[1],
    key: match[2],
  };
}
