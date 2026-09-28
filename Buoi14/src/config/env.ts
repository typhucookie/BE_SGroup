import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  r2: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucketName: string;
    publicUrl: string;
    endpoint: string;
  };
  useMockR2: boolean;
}

const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID || '';
const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '';
const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '';
const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME || 'upload-bucket';
const publicUrl = (process.env.CLOUDFLARE_R2_PUBLIC_URL || 'https://pub-demo.r2.dev').replace(/\/$/, '');

// Cloudflare R2 S3-compatible API endpoint format:
// https://<ACCOUNT_ID>.r2.cloudflarestorage.com
const endpoint = accountId
  ? `https://${accountId}.r2.cloudflarestorage.com`
  : 'https://example.r2.cloudflarestorage.com';

const hasRealCredentials = Boolean(accountId && accessKeyId && secretAccessKey);
const useMockR2 = process.env.USE_MOCK_R2 === 'true' || !hasRealCredentials;

export const config: AppConfig = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  r2: {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    endpoint,
  },
  useMockR2,
};
