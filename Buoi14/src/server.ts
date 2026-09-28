import { createApp } from './app';
import { config } from './config/env';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`=======================================================`);
  console.log(`🚀 File Upload Service is running on http://localhost:${config.port}`);
  console.log(`📁 Environment: ${config.nodeEnv}`);
  console.log(`☁️  R2 Bucket: ${config.r2.bucketName}`);
  console.log(`🌐 Public URL: ${config.r2.publicUrl}`);
  console.log(
    `⚙️  R2 Mode: ${config.useMockR2 ? 'MOCK / LOCAL FALLBACK' : 'LIVE CLOUDFLARE R2'}`
  );
  console.log(`💻 Web Tester: http://localhost:${config.port}`);
  console.log(`=======================================================`);
});

process.on('SIGTERM', () => {
  server.close(() => {
    console.log('Server stopped.');
  });
});
