import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveSafeFilePath,
  sanitizeStorageKeySegment,
  signCloudinaryParams,
} from './security.ts';
import { isVercelServerless, UPLOADS_DIR } from './store.ts';

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface StorageConfigSnapshot {
  provider: 'cloudinary' | 'local-fallback' | 'url-only';
  configured: boolean;
  cloudName: string | null;
  apiKey: string | null;
  apiSecret: string | null;
  folder: string;
}

export function getStorageConfig(): StorageConfigSnapshot {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim() || null;
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim() || null;
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim() || null;
  const folder = sanitizeStorageKeySegment(process.env.CLOUDINARY_FOLDER || 'kestrel-goods') || 'kestrel-goods';
  const configured = Boolean(cloudName && apiKey && apiSecret);

  return {
    provider: configured ? 'cloudinary' : isVercelServerless ? 'url-only' : 'local-fallback',
    configured,
    cloudName,
    apiKey,
    apiSecret,
    folder,
  };
}

export function isAllowedImageMime(mimeType: string): boolean {
  return Object.prototype.hasOwnProperty.call(ALLOWED_IMAGE_MIME_TYPES, mimeType);
}

export interface UploadedImageResult {
  url: string;
  storage: 'cloudinary' | 'local-upload';
  key: string;
}

export async function uploadProductImage(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
}): Promise<UploadedImageResult> {
  const ext = ALLOWED_IMAGE_MIME_TYPES[params.mimeType];
  if (!ext) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }

  const baseName =
    sanitizeStorageKeySegment(path.parse(params.originalName).name) || 'product-image';
  const uniqueSuffix = crypto.randomBytes(6).toString('hex');
  const publicId = `${Date.now()}-${uniqueSuffix}-${baseName}`;
  const config = getStorageConfig();

  if (config.configured && config.cloudName && config.apiKey && config.apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = {
      folder: config.folder,
      public_id: publicId,
      timestamp,
    };
    const signature = signCloudinaryParams(paramsToSign, config.apiSecret);

    const form = new FormData();
    const blob = new Blob([new Uint8Array(params.buffer)], { type: params.mimeType });
    form.append('file', blob, `${publicId}.${ext}`);
    form.append('api_key', config.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', config.folder);
    form.append('public_id', publicId);
    form.append('signature', signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
      {
        method: 'POST',
        body: form,
      },
    );

    const body = (await response.json().catch(() => ({}))) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    };

    if (!response.ok || !body.secure_url) {
      throw new Error(body.error?.message || 'Cloudinary upload failed.');
    }

    return {
      url: body.secure_url,
      storage: 'cloudinary',
      key: body.public_id || `${config.folder}/${publicId}`,
    };
  }

  if (isVercelServerless) {
    throw new Error(
      'Dynamic file uploads on Vercel require CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables — or paste a direct https:// image URL instead.',
    );
  }

  // Local fallback during development when Cloudinary env vars are not configured.
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `${publicId}.${ext}`;
  const targetPath = resolveSafeFilePath(UPLOADS_DIR, filename);
  if (!targetPath) {
    throw new Error('Invalid upload filename.');
  }
  fs.writeFileSync(targetPath, params.buffer);
  return {
    url: `/api/uploads/${filename}`,
    storage: 'local-upload',
    key: filename,
  };
}

export async function deleteUploadedImage(imageUrl: string): Promise<void> {
  if (imageUrl.startsWith('/api/uploads/')) {
    if (isVercelServerless) return;
    const name = imageUrl.replace('/api/uploads/', '');
    const targetPath = resolveSafeFilePath(UPLOADS_DIR, name);
    if (targetPath && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  }
}
