import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import { r2Service } from '../services/r2.service';
import { fileService } from '../services/file.service';

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export class UploadController {
  /**
   * Upload single image
   * POST /api/upload/image
   */
  async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: 'FILE_MISSING',
          message: 'Vui lòng chọn 1 file ảnh để upload (field name: "file").',
        });
        return;
      }

      const file = req.file;
      const folder = (req.body.folder || 'images').replace(/^\/+|\/+$/g, '');
      const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const ext = path.extname(file.originalname);
      const baseName = path.basename(file.originalname, ext);
      const safeName = sanitizeFilename(baseName);
      const key = `${folder}/${uniqueSuffix}-${safeName}${ext}`;

      // Upload directly to Cloudflare R2
      const publicUrl = await r2Service.uploadFile({
        buffer: file.buffer,
        key,
        contentType: file.mimetype,
      });

      // Save metadata and public URL to database
      const record = await fileService.saveFileRecord({
        originalName: file.originalname,
        storedKey: key,
        fileType: 'image',
        mimeType: file.mimetype,
        fileSize: file.size,
        publicUrl,
        uploadMethod: 'DIRECT_SERVER',
        category: req.body.category,
      });

      res.status(201).json({
        success: true,
        message: 'Upload ảnh lên Cloudflare R2 thành công.',
        data: record,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Upload multiple documents (max 5 files)
   * POST /api/upload/documents
   */
  async uploadDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[];

      if (!files || files.length === 0) {
        res.status(400).json({
          success: false,
          error: 'FILES_MISSING',
          message: 'Vui lòng chọn ít nhất 1 file tài liệu để upload (field name: "files").',
        });
        return;
      }

      if (files.length > 5) {
        res.status(400).json({
          success: false,
          error: 'MAX_FILES_EXCEEDED',
          message: 'Chỉ được phép upload tối đa 5 file tài liệu cùng lúc.',
        });
        return;
      }

      const folder = (req.body.folder || 'documents').replace(/^\/+|\/+$/g, '');

      // Upload all documents in parallel to Cloudflare R2
      const uploadTasks = files.map(async (file) => {
        const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        const ext = path.extname(file.originalname);
        const baseName = path.basename(file.originalname, ext);
        const safeName = sanitizeFilename(baseName);
        const key = `${folder}/${uniqueSuffix}-${safeName}${ext}`;

        const publicUrl = await r2Service.uploadFile({
          buffer: file.buffer,
          key,
          contentType: file.mimetype || 'application/octet-stream',
        });

        return {
          originalName: file.originalname,
          storedKey: key,
          fileType: 'document' as const,
          mimeType: file.mimetype || 'application/octet-stream',
          fileSize: file.size,
          publicUrl,
          uploadMethod: 'DIRECT_SERVER' as const,
          category: req.body.category,
        };
      });

      const preparedRecords = await Promise.all(uploadTasks);

      // Save all records to DB transaction
      const savedRecords = await fileService.saveMultipleFileRecords(preparedRecords);

      res.status(201).json({
        success: true,
        message: `Upload thành công ${savedRecords.length} tài liệu lên Cloudflare R2.`,
        total: savedRecords.length,
        data: savedRecords,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Generate Presigned PUT URL for client-direct upload
   * POST /api/upload/presigned-url
   */
  async getPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fileName, mimeType, folder = 'uploads', expiresIn = 3600 } = req.body;

      if (!fileName || !mimeType) {
        res.status(400).json({
          success: false,
          error: 'MISSING_FIELDS',
          message: 'fileName và mimeType là các trường bắt buộc.',
        });
        return;
      }

      const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
      const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const ext = path.extname(fileName);
      const baseName = path.basename(fileName, ext);
      const safeName = sanitizeFilename(baseName);
      const key = `${cleanFolder}/${uniqueSuffix}-${safeName}${ext}`;

      const presignedData = await r2Service.generatePresignedPutUrl({
        key,
        contentType: mimeType,
        expiresIn: Number(expiresIn) || 3600,
      });

      res.status(200).json({
        success: true,
        message: 'Tạo Presigned URL thành công.',
        data: presignedData,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Confirm presigned upload & record metadata into DB
   * POST /api/upload/confirm-presigned
   */
  async confirmPresigned(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        originalName,
        storedKey,
        fileType = 'document',
        mimeType = 'application/octet-stream',
        fileSize = 0,
        publicUrl,
        category,
      } = req.body;

      if (!storedKey || !originalName || !publicUrl) {
        res.status(400).json({
          success: false,
          error: 'MISSING_FIELDS',
          message: 'storedKey, originalName và publicUrl là bắt buộc.',
        });
        return;
      }

      const record = await fileService.saveFileRecord({
        originalName,
        storedKey,
        fileType: fileType === 'image' ? 'image' : 'document',
        mimeType,
        fileSize: Number(fileSize) || 0,
        publicUrl,
        uploadMethod: 'PRESIGNED_URL',
        category,
      });

      res.status(201).json({
        success: true,
        message: 'Lưu thông tin file tải qua Presigned URL thành công.',
        data: record,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * List files
   * GET /api/files
   */
  async listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fileType, page, limit } = req.query;
      const result = await fileService.listFiles({
        fileType: fileType ? String(fileType) : undefined,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get file by ID
   * GET /api/files/:id
   */
  async getFileById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const record = await fileService.getFileById(id);

      if (!record) {
        res.status(404).json({
          success: false,
          error: 'FILE_NOT_FOUND',
          message: 'Không tìm thấy file.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: record,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete file
   * DELETE /api/files/:id
   */
  async deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const deleted = await fileService.deleteFile(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: 'FILE_NOT_FOUND',
          message: 'Không tìm thấy file để xóa.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Đã xóa file thành công khỏi Cloudflare R2 và Database.',
        data: deleted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Local Mock handler for testing PUT uploads when USE_MOCK_R2 is enabled
   * PUT /api/upload/mock-presigned-put
   */
  async mockPresignedPut(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const key = String(req.query.key || 'temp-upload');
      const chunks: Buffer[] = [];

      req.on('data', (chunk) => {
        chunks.push(chunk);
      });

      req.on('end', async () => {
        const buffer = Buffer.concat(chunks);
        const contentType = req.headers['content-type'] || 'application/octet-stream';

        await r2Service.uploadFile({
          buffer,
          key,
          contentType: String(contentType),
        });

        res.status(200).json({
          success: true,
          message: 'Mock Presigned PUT upload thành công.',
        });
      });
    } catch (error) {
      next(error);
    }
  }
}

export const uploadController = new UploadController();
