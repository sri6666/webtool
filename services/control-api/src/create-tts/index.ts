import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import { getDbConnection } from '../shared/db';

const pollyClient = new PollyClient({});
const s3Client = new S3Client({});

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { text, voiceId = 'Joanna', engine = 'neural', outputFormat = 'mp3' } = body;
    const orgId = event.requestContext.authorizer?.orgId;

    if (!orgId) {
      return {
        statusCode: 401,
        body: JSON.stringify({ error: 'Unauthorized' }),
      };
    }

    if (!text) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing text' }),
      };
    }

    // Synthesize speech using Polly
    const synthesizeCommand = new SynthesizeSpeechCommand({
      Text: text,
      VoiceId: voiceId,
      Engine: engine,
      OutputFormat: outputFormat,
    });

    const pollyResponse = await pollyClient.send(synthesizeCommand);
    const audioStream = pollyResponse.AudioStream;

    if (!audioStream) {
      throw new Error('No audio stream returned from Polly');
    }

    // Convert stream to buffer
    const chunks: Uint8Array[] = [];
    for await (const chunk of audioStream as any) {
      chunks.push(chunk);
    }
    const audioBuffer = Buffer.concat(chunks);

    // Upload to S3
    const fileId = uuidv4();
    const bucketName = process.env.PROCESSED_BUCKET_NAME!;
    const key = `${orgId}/tts/${fileId}.${outputFormat}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: audioBuffer,
        ContentType: `audio/${outputFormat}`,
      })
    );

    // Insert file record
    const db = await getDbConnection();
    await db.query(
      `INSERT INTO files (id, org_id, kind, s3_bucket, s3_key, bytes, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [fileId, orgId, 'audio_tts', bucketName, key, audioBuffer.length]
    );

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileId,
        characterCount: text.length,
      }),
    };
  } catch (error) {
    console.error('Error creating TTS:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
