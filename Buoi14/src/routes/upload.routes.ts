import { Router } from 'express';
import { uploadController } from '../controllers/upload.controller';
import { uploadSingleImage, uploadMultipleDocuments } from '../middlewares/multer';

const router = Router();

// Single image upload
router.post('/upload/image', uploadSingleImage, (req, res, next) =>
  uploadController.uploadImage(req, res, next)
);

// Multiple document upload (up to 5 files)
router.post('/upload/documents', uploadMultipleDocuments, (req, res, next) =>
  uploadController.uploadDocuments(req, res, next)
);

// Presigned URL generation for direct client-to-R2 upload
router.post('/upload/presigned-url', (req, res, next) =>
  uploadController.getPresignedUrl(req, res, next)
);

// Confirm presigned upload & save to DB
router.post('/upload/confirm-presigned', (req, res, next) =>
  uploadController.confirmPresigned(req, res, next)
);

// Mock Presigned PUT handler (local testing fallback)
router.put('/upload/mock-presigned-put', (req, res, next) =>
  uploadController.mockPresignedPut(req, res, next)
);

// List files with pagination & filter
router.get('/files', (req, res, next) => uploadController.listFiles(req, res, next));

// Get file detail
router.get('/files/:id', (req, res, next) => uploadController.getFileById(req, res, next));

// Delete file (both R2 and DB)
router.delete('/files/:id', (req, res, next) => uploadController.deleteFile(req, res, next));

export default router;
