import http from 'http';
import fs from 'fs';
import path from 'path';
import { createApp } from '../src/app';
import { config } from '../src/config/env';

async function runTests() {
  console.log('🚀 [TEST-API] Starting automated test suite for File Upload Hub...\n');

  const app = createApp();
  const testPort = 3055;
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(testPort, () => {
      console.log(`✅ Test server running on http://localhost:${testPort}`);
      resolve();
    });
  });

  const baseUrl = `http://localhost:${testPort}`;
  let passedCount = 0;
  let failedCount = 0;

  async function testStep(name: string, fn: () => Promise<void>) {
    try {
      process.stdout.write(`⏳ Testing: ${name}... `);
      await fn();
      console.log('✅ PASSED');
      passedCount++;
    } catch (err: any) {
      console.log('❌ FAILED');
      console.error(`   Error: ${err.message}`);
      failedCount++;
    }
  }

  let uploadedImageId = '';
  let uploadedDocId = '';
  let presignedKey = '';
  let presignedPublicUrl = '';
  let presignedUploadUrl = '';

  try {
    // 1. Health check
    await testStep('GET /api/health', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const data = await res.json();
      if (data.status !== 'OK') throw new Error('Status not OK');
    });

    // 2. Upload single image
    await testStep('POST /api/upload/image (Single Image Upload)', async () => {
      // 1x1 transparent PNG buffer
      const dummyPng = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );
      const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
      const body = Buffer.concat([
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="folder"\r\n\r\ntest-images\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="category"\r\n\r\ntesting\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="test-pixel.png"\r\nContent-Type: image/png\r\n\r\n`
        ),
        dummyPng,
        Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);

      const res = await fetch(`${baseUrl}/api/upload/image`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
        },
        body,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Upload failed with status ${res.status}: ${text}`);
      }
      const json = await res.json();
      if (!json.success || !json.data?.id) throw new Error('Invalid response structure');
      uploadedImageId = json.data.id;
    });

    // 3. Upload multiple documents
    await testStep('POST /api/upload/documents (Multiple Documents Upload)', async () => {
      const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
      const docContent1 = Buffer.from('Document content sample 1 for testing.');
      const docContent2 = Buffer.from('Document content sample 2 for testing.');

      const body = Buffer.concat([
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="folder"\r\n\r\ntest-docs\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="category"\r\n\r\nreports\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="sample1.txt"\r\nContent-Type: text/plain\r\n\r\n`
        ),
        docContent1,
        Buffer.from(
          `\r\n--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="sample2.txt"\r\nContent-Type: text/plain\r\n\r\n`
        ),
        docContent2,
        Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);

      const res = await fetch(`${baseUrl}/api/upload/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
        },
        body,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Upload failed with status ${res.status}: ${text}`);
      }
      const json = await res.json();
      if (!json.success || !Array.isArray(json.data) || json.data.length !== 2) {
        throw new Error('Expected 2 uploaded documents');
      }
      uploadedDocId = json.data[0].id;
    });

    // 4. Generate Presigned URL
    await testStep('POST /api/upload/presigned-url', async () => {
      const res = await fetch(`${baseUrl}/api/upload/presigned-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: 'direct-large-file.pdf',
          mimeType: 'application/pdf',
          folder: 'test-presigned',
        }),
      });

      if (!res.ok) throw new Error(`Status ${res.status}`);
      const json = await res.json();
      if (!json.success || !json.data?.uploadUrl) throw new Error('No uploadUrl returned');
      presignedUploadUrl = json.data.uploadUrl;
      presignedKey = json.data.storedKey;
      presignedPublicUrl = json.data.publicUrl;
    });

    // 5. Mock PUT upload if using local mock endpoint
    await testStep('PUT to Presigned Upload URL', async () => {
      const dummyPdfData = Buffer.from('%PDF-1.4 Mock PDF Content');
      const targetUrl = presignedUploadUrl.replace(`:${config.port}`, `:${testPort}`);
      const res = await fetch(targetUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/pdf',
        },
        body: dummyPdfData,
      });

      if (!res.ok) throw new Error(`PUT upload failed with status ${res.status}`);
    });

    // 6. Confirm Presigned Upload
    await testStep('POST /api/upload/confirm-presigned', async () => {
      const res = await fetch(`${baseUrl}/api/upload/confirm-presigned`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalName: 'direct-large-file.pdf',
          storedKey: presignedKey,
          fileType: 'document',
          mimeType: 'application/pdf',
          fileSize: 26,
          publicUrl: presignedPublicUrl,
          category: 'contracts',
        }),
      });

      if (!res.ok) throw new Error(`Status ${res.status}`);
      const json = await res.json();
      if (!json.success || !json.data?.id) throw new Error('Confirm failed');
    });

    // 7. List Files
    await testStep('GET /api/files (Pagination & Filter)', async () => {
      const res = await fetch(`${baseUrl}/api/files?page=1&limit=10`);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const json = await res.json();
      if (!json.success || !Array.isArray(json.data) || json.data.length < 3) {
        throw new Error(`Expected at least 3 records, got ${json.data?.length}`);
      }
    });

    // 8. Get File by ID
    await testStep('GET /api/files/:id', async () => {
      if (!uploadedImageId) throw new Error('No uploadedImageId');
      const res = await fetch(`${baseUrl}/api/files/${uploadedImageId}`);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const json = await res.json();
      if (!json.success || json.data?.id !== uploadedImageId) {
        throw new Error('Record mismatch');
      }
    });

    // 9. Delete File
    await testStep('DELETE /api/files/:id', async () => {
      if (!uploadedImageId) throw new Error('No uploadedImageId');
      const res = await fetch(`${baseUrl}/api/files/${uploadedImageId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const json = await res.json();
      if (!json.success) throw new Error('Delete failed');

      // Verify 404 on get
      const verifyRes = await fetch(`${baseUrl}/api/files/${uploadedImageId}`);
      if (verifyRes.status !== 404) throw new Error('File still exists after deletion');
    });

  } finally {
    server.close();
  }

  console.log(`\n=========================================`);
  console.log(`📊 Test Summary: ${passedCount} Passed, ${failedCount} Failed`);
  console.log(`=========================================`);

  if (failedCount > 0) {
    process.exit(1);
  } else {
    console.log('🎉 All API and upload workflow tests passed successfully!');
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
