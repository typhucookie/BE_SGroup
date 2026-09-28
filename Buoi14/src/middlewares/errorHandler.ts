import { Request, Response, NextFunction } from 'express';
import multer from 'multer';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({
        success: false,
        error: 'FILE_TOO_LARGE',
        message: 'Dung lượng file vượt quá giới hạn cho phép.',
      });
      return;
    }
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      res.status(400).json({
        success: false,
        error: 'MAX_FILES_EXCEEDED',
        message: 'Chỉ được phép upload tối đa 5 file tài liệu cùng lúc.',
      });
      return;
    }
    res.status(400).json({
      success: false,
      error: err.code,
      message: err.message,
    });
    return;
  }

  if (err && err.message) {
    res.status(400).json({
      success: false,
      error: 'BAD_REQUEST',
      message: err.message,
    });
    return;
  }

  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    success: false,
    error: 'INTERNAL_SERVER_ERROR',
    message: 'Đã có lỗi xảy ra trên máy chủ.',
  });
};
