import { prisma } from '../config/db';
import { r2Service } from './r2.service';

export interface CreateFileRecordInput {
  originalName: string;
  storedKey: string;
  fileType: 'image' | 'document';
  mimeType: string;
  fileSize: number;
  publicUrl: string;
  uploadMethod: 'DIRECT_SERVER' | 'PRESIGNED_URL';
  category?: string;
}

export class FileService {
  async saveFileRecord(data: CreateFileRecordInput) {
    return prisma.fileRecord.create({
      data,
    });
  }

  async saveMultipleFileRecords(records: CreateFileRecordInput[]) {
    // SQLite supports createMany in Prisma
    const created = await prisma.$transaction(
      records.map((record) => prisma.fileRecord.create({ data: record }))
    );
    return created;
  }

  async listFiles(params: { fileType?: string; page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (params.fileType) {
      where.fileType = params.fileType;
    }

    const [items, total] = await Promise.all([
      prisma.fileRecord.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.fileRecord.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getFileById(id: string) {
    return prisma.fileRecord.findUnique({
      where: { id },
    });
  }

  async deleteFile(id: string) {
    const record = await prisma.fileRecord.findUnique({
      where: { id },
    });

    if (!record) {
      return null;
    }

    // Delete from R2 / storage
    await r2Service.deleteFile(record.storedKey);

    // Delete from database
    await prisma.fileRecord.delete({
      where: { id },
    });

    return record;
  }
}

export const fileService = new FileService();
