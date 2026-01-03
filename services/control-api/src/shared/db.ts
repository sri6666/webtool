import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { Pool } from 'pg';

let pool: Pool | null = null;

export async function getDbConnection(): Promise<Pool> {
  if (pool) {
    return pool;
  }

  const secretArn = process.env.DATABASE_SECRET_ARN!;
  const endpoint = process.env.DATABASE_ENDPOINT!;

  // Get database credentials from Secrets Manager
  const secretsClient = new SecretsManagerClient({});
  const response = await secretsClient.send(
    new GetSecretValueCommand({ SecretId: secretArn })
  );

  const secret = JSON.parse(response.SecretString!);

  pool = new Pool({
    host: endpoint,
    port: 5432,
    database: 'voicedocai',
    user: secret.username,
    password: secret.password,
    ssl: { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  return pool;
}
