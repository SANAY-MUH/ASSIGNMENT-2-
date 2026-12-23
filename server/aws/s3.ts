import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DeleteObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { resolveSafeFilePath, sanitizeS3KeySegment } from '../security.ts';
import { UPLOADS_DIR } from '../store.ts';

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface S3ConfigSnapshot {
  configured: boolean;
  region: string;
  bucketName: string | null;
  keyPrefix: string;
  publicBaseUrl: string | null;
}

export function getS3Config(): S3ConfigSnapshot {
  const region = (process.env.AWS_REGION || 'us-east-1').trim();
  const bucketName = (process.env.S3_BUCKET_NAME || '').trim() || null;
  const keyPrefix = sanitizeS3KeySegment(process.env.S3_KEY_PREFIX || 'products') || 'products';
  const publicBaseUrlRaw = (process.env.S3_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  const publicBaseUrl = publicBaseUrlRaw || null;

  return {
    configured: Boolean(bucketName),
    region,
    bucketName,
    keyPrefix,
    publicBaseUrl,
  };
}

let cachedClient: S3Client | null = null;
let cachedRegion: string | null = null;

function getClient(region: string): S3Client {
  if (!cachedClient || cachedRegion !== region) {
    // Uses the official AWS SDK default credential provider chain:
    // 1. EC2 IAM Instance Profile role (recommended for production)
    // 2. Environment variables (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)
    // 3. Shared AWS credentials file
    cachedClient = new S3Client({ region });
    cachedRegion = region;
  }
  return cachedClient;
}

export function isAllowedImageMime(mimeType: string): boolean {
  return Object.prototype.hasOwnProperty.call(ALLOWED_IMAGE_MIME_TYPES, mimeType);
}

export function buildPublicS3Url(config: S3ConfigSnapshot, key: string): string {
  if (config.publicBaseUrl) {
    return `${config.publicBaseUrl}/${key}`;
  }
  return `https://${config.bucketName}.s3.${config.region}.amazonaws.com/${key}`;
}

export interface UploadedImageResult {
  url: string;
  storage: 's3' | 'local-upload';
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
    sanitizeS3KeySegment(path.parse(params.originalName).name) || 'product-image';
  const uniqueSuffix = crypto.randomBytes(6).toString('hex');
  const filename = `${Date.now()}-${uniqueSuffix}-${baseName}.${ext}`;
  const config = getS3Config();

  if (config.configured && config.bucketName) {
    const key = `${config.keyPrefix}/${filename}`;
    const client = getClient(config.region);
    await client.send(
      new PutObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        Body: params.buffer,
        ContentType: params.mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return {
      url: buildPublicS3Url(config, key),
      storage: 's3',
      key,
    };
  }

  // Local fallback when AWS S3 is not configured in preview/dev.
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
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
  const config = getS3Config();
  if (imageUrl.startsWith('/api/uploads/')) {
    const name = imageUrl.replace('/api/uploads/', '');
    const targetPath = resolveSafeFilePath(UPLOADS_DIR, name);
    if (targetPath && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return;
  }

  if (config.configured && config.bucketName) {
    const expectedPrefix = buildPublicS3Url(config, '');
    if (imageUrl.startsWith(expectedPrefix)) {
      const key = imageUrl.slice(expectedPrefix.length);
      if (key.startsWith(`${config.keyPrefix}/`)) {
        const client = getClient(config.region);
        await client.send(
          new DeleteObjectCommand({
            Bucket: config.bucketName,
            Key: key,
          }),
        );
      }
    }
  }
}

export async function checkS3Connectivity(): Promise<{
  connectivity: 'verified' | 'unconfigured' | 'error';
  message: string;
}> {
  const config = getS3Config();
  if (!config.configured || !config.bucketName) {
    return {
      connectivity: 'unconfigured',
      message:
        'S3_BUCKET_NAME is not configured. Using local asset and upload fallback until deployed with an S3 bucket and IAM role.',
    };
  }

  try {
    const client = getClient(config.region);
    await client.send(new HeadBucketCommand({ Bucket: config.bucketName }));
    return {
      connectivity: 'verified',
      message: `Connected to Amazon S3 bucket "${config.bucketName}" in ${config.region}.`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach S3 bucket.';
    return {
      connectivity: 'error',
      message: `Bucket "${config.bucketName}" configured, but connectivity check failed: ${message}`,
    };
  }
}
