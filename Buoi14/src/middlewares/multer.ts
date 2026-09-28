import multer from 'multer';
import path from 'path';
import { Request } from 'express';

// Use memory storage so files are NOT saved to local disk
const storage = multer.memoryStorage();

// Allowed image MIME types and extensions
const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
];

const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'];

// Allowed document MIME types and extensions
const ALLOWED_DOC_EXTS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
  '.zip',
  '.rar',
  '.7z',
];

export const uploadSingleImage = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1,
  },
  fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = file.mimetype.toLowerCase();

    if (ALLOWED_IMAGE_MIMES.includes(mime) || ALLOWED_IMAGE_EXTS.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Định dạng ảnh không hợp lệ. Chỉ chấp nhận các định dạng: ${ALLOWED_IMAGE_EXTS.join(', ')}`
        )
      );
    }
  },
}).single('file');

export const uploadMultipleDocuments = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB per file
    files: 5, // Maximum 5 files
  },
  fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();

    if (ALLOWED_DOC_EXTS.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Định dạng file "${file.originalname}" không được hỗ trợ. Chỉ chấp nhận tài liệu: ${ALLOWED_DOC_EXTS.join(', ')}`
        )
      );
    }
  },
}).array('files', 5);
