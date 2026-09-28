import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';
import { s3Client } from '../config/r2';
import { config } from '../config/env';

export interface UploadOptions {
  buffer: Buffer;
  key: string;
  contentType: string;
}

export interface PresignedOptions {
  key: string;
  contentType: string;
  expiresIn?: number; // seconds, default 3600 (1 hour)
}

export class R2Service {
  /**
   * Upload buffer directly to Cloudflare R2
   */
  async uploadFile({ buffer, key, contentType }: UploadOptions): Promise<string> {
    if (config.useMockR2) {
      // Mock mode: save to mock folder for local testing without active R2 account
      const mockDir = path.join(process.cwd(), 'uploads', 'mock-r2');
      const targetPath = path.join(mockDir, key);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, buffer);
      return `${config.r2.publicUrl}/${key}`;
    }

    const command = new PutObjectCommand({
      Bucket: config.r2.bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await s3Client.send(command);
    return `${config.r2.publicUrl}/${key}`;
  }

  /**
   * Delete file from Cloudflare R2
   */
  async deleteFile(key: string): Promise<void> {
    if (config.useMockR2) {
      const mockPath = path.join(process.cwd(), 'uploads', 'mock-r2', key);
      if (fs.existsSync(mockPath)) {
        fs.unlinkSync(mockPath);
      }
      return;
    }

    const command = new DeleteObjectCommand({
      Bucket: config.r2.bucketName,
      Key: key,
    });

    await s3Client.send(command);
  }

  /**
   * Generate Presigned PUT URL for client direct upload to R2
   */
  async generatePresignedPutUrl({
    key,
    contentType,
    expiresIn = 3600,
  }: PresignedOptions): Promise<{
    uploadUrl: string;
    publicUrl: string;
    storedKey: string;
    expiresInSeconds: number;
  }> {
    const publicUrl = `${config.r2.publicUrl}/${key}`;

    if (config.useMockR2) {
      // Return local endpoint for presigned mock upload
      return {
        uploadUrl: `http://localhost:${config.port}/api/upload/mock-presigned-put?key=${encodeURIComponent(key)}`,
        publicUrl,
        storedKey: key,
        expiresInSeconds: expiresIn,
      };
    }

    const command = new PutObjectCommand({
      Bucket: config.r2.bucketName,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn });

    return {
      uploadUrl,
      publicUrl,
      storedKey: key,
      expiresInSeconds: expiresIn,
    };
  }
}

export const r2Service = new R2Service();
