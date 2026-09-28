import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import uploadRoutes from './routes/upload.routes';
import { errorHandler } from './middlewares/errorHandler';
import { config } from './config/env';

export const createApp = (): Application => {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Static web tester UI
  app.use(express.static(path.join(process.cwd(), 'public')));

  // Static route for local mock files if mock mode is on
  app.use('/mock-r2', express.static(path.join(process.cwd(), 'uploads', 'mock-r2')));

  // Health check
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      r2Config: {
        bucketName: config.r2.bucketName,
        publicUrl: config.r2.publicUrl,
        mode: config.useMockR2 ? 'MOCK_LOCAL_R2' : 'CLOUDFLARE_R2_LIVE',
      },
    });
  });

  // API Routes
  app.use('/api', uploadRoutes);

  // Centralized Error Handling
  app.use(errorHandler);

  return app;
};
