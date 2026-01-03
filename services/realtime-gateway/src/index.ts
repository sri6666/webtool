import uWS from 'uWebSockets.js';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { TranscribeStreamingClient, StartStreamTranscriptionCommand } from '@aws-sdk/client-transcribe-streaming';
import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';

const PORT = parseInt(process.env.PORT || '8080', 10);
const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const transcribeClient = new TranscribeStreamingClient({ region: 'us-east-1' });

interface WebSocketData {
  sessionId: string;
  orgId: string;
  transcribeStream?: AsyncIterable<any>;
}

const app = uWS.App({});

app
  .ws<WebSocketData>('/*', {
    compression: uWS.SHARED_COMPRESSOR,
    maxPayloadLength: 16 * 1024 * 1024,
    idleTimeout: 60,

    async open(ws) {
      try {
        const url = ws.getUrl();
        console.log('WebSocket connection opened:', url);

        // Extract API key from query params or headers
        const query = ws.getQuery();
        const apiKey = new URLSearchParams(query).get('api_key');

        if (!apiKey) {
          ws.close();
          return;
        }

        // Validate API key
        const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
        const tableName = process.env.DYNAMO_TABLE_NAME!;

        const result = await docClient.send(
          new GetCommand({
            TableName: tableName,
            Key: {
              pk: `APIKEY#${keyHash}`,
              sk: `APIKEY#${keyHash}`,
            },
          })
        );

        if (!result.Item || result.Item.revoked) {
          ws.close();
          return;
        }

        const { orgId } = result.Item;
        const sessionId = uuidv4();

        // Store session in DynamoDB
        await docClient.send(
          new PutCommand({
            TableName: tableName,
            Item: {
              pk: `WSSESSION#${sessionId}`,
              sk: `WSSESSION#${sessionId}`,
              orgId,
              connectedAt: new Date().toISOString(),
              ttl: Math.floor(Date.now() / 1000) + 3600, // 1 hour
            },
          })
        );

        ws.getUserData().sessionId = sessionId;
        ws.getUserData().orgId = orgId;

        ws.send(
          JSON.stringify({
            type: 'connected',
            sessionId,
          })
        );
      } catch (error) {
        console.error('Error in open handler:', error);
        ws.close();
      }
    },

    async message(ws, message, isBinary) {
      try {
        if (isBinary) {
          // Binary audio data - forward to Transcribe
          // TODO: Implement Transcribe streaming integration
          console.log('Received binary audio chunk:', message.byteLength);
        } else {
          // Text message - control commands
          const data = JSON.parse(Buffer.from(message).toString());
          console.log('Received text message:', data);

          if (data.type === 'start') {
            // Start transcription
            const { language = 'en-US', sampleRate = 16000 } = data;

            // TODO: Initialize Transcribe streaming session
            ws.send(
              JSON.stringify({
                type: 'started',
                language,
                sampleRate,
              })
            );
          } else if (data.type === 'stop') {
            // Stop transcription
            ws.send(
              JSON.stringify({
                type: 'stopped',
              })
            );
          }
        }
      } catch (error) {
        console.error('Error in message handler:', error);
        ws.send(
          JSON.stringify({
            type: 'error',
            error: 'Failed to process message',
          })
        );
      }
    },

    async close(ws, code, message) {
      try {
        const userData = ws.getUserData();
        console.log('WebSocket closed:', userData.sessionId, code);

        // Clean up session
        if (userData.sessionId) {
          const tableName = process.env.DYNAMO_TABLE_NAME!;
          // Session will auto-expire via TTL
        }
      } catch (error) {
        console.error('Error in close handler:', error);
      }
    },
  })
  .get('/health', (res, req) => {
    res.writeStatus('200 OK').end('OK');
  })
  .any('/*', (res, req) => {
    res.writeStatus('404 Not Found').end('Not Found');
  })
  .listen(PORT, (token) => {
    if (token) {
      console.log(`Realtime Gateway listening on port ${PORT}`);
    } else {
      console.error('Failed to start server');
      process.exit(1);
    }
  });

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down...');
  process.exit(0);
});
