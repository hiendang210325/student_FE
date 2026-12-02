import { apiClient } from '@/services/api/apiClient';
import { ApiResponse } from '@/types/common.types';

export type DirectUploadPurpose = 'homework-attachment' | 'submission' | 'avatar';

export interface CloudUploadedFile {
  url: string;
  publicId: string;
  resourceType: 'image' | 'raw';
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

interface SignResponse {
  enabled: boolean;
  cloudName?: string;
  apiKey?: string;
  uploads?: Array<{
    resourceType: 'image' | 'raw';
    folder: string;
    publicId: string;
    timestamp: number;
    signature: string;
  }>;
}

/**
 * Tải tệp THẲNG từ trình duyệt lên Cloudinary bằng chữ ký do Backend cấp.
 * - Tệp không đi qua Backend nên không bị giới hạn 4,5 MB của Vercel.
 * - Trả về null nếu Backend chưa bật Cloudinary => nơi gọi quay về cách gửi tệp qua Backend như cũ.
 */
export const uploadFilesDirect = async (
  files: File[],
  purpose: DirectUploadPurpose
): Promise<CloudUploadedFile[] | null> => {
  if (!files || files.length === 0) return [];

  const signRes = (await apiClient.post('/uploads/sign', {
    purpose,
    files: files.map((f) => ({ name: f.name, size: f.size, type: f.type })),
  })) as ApiResponse<SignResponse>;

  const sign = signRes.data;
  if (!sign?.enabled || !sign.cloudName || !sign.apiKey || !sign.uploads) {
    return null;
  }

  const results: CloudUploadedFile[] = [];

  // Tải tuần tự để không làm nghẽn mạng điện thoại và dễ báo lỗi đúng tệp
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const meta = sign.uploads[i];

    const form = new FormData();
    form.append('file', file);
    form.append('api_key', sign.apiKey);
    form.append('timestamp', String(meta.timestamp));
    form.append('folder', meta.folder);
    form.append('public_id', meta.publicId);
    form.append('signature', meta.signature);

    // Dùng fetch thuần (không qua axios) để không gắn header xác thực của hệ thống gửi sang Cloudinary
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${sign.cloudName}/${meta.resourceType}/upload`,
      { method: 'POST', body: form }
    );

    if (!response.ok) {
      let detail = '';
      try {
        const err = await response.json();
        detail = err?.error?.message || '';
      } catch {
        // bỏ qua
      }
      throw new Error(
        `Không thể tải tệp "${file.name}" lên kho lưu trữ${detail ? `: ${detail}` : '.'}`
      );
    }

    const data = (await response.json()) as {
      secure_url: string;
      public_id: string;
      bytes?: number;
    };

    results.push({
      url: data.secure_url,
      publicId: data.public_id,
      resourceType: meta.resourceType,
      originalName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: data.bytes || file.size,
    });
  }

  return results;
};
