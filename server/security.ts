import crypto from 'node:crypto';
import path from 'node:path';
import type { CustomerInfo, PaymentMethod, ProductCategory } from '../src/types.ts';

export const ALLOWED_CATEGORIES: ProductCategory[] = [
  'Lighting',
  'Audio',
  'Tableware',
  'Carry',
  'Objects',
];

export const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = [
  'cash_on_delivery',
  'simulated_card',
  'simulated_bank_transfer',
];

// Ephemeral fallback strictly for local dev when SESSION_SECRET is unset.
// Always configure SESSION_SECRET in Vercel environment variables for production.
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface SessionPayload {
  userId: string;
  role: 'customer' | 'admin';
  email: string;
  name: string;
  iat: number;
  exp: number;
}

function getSigningSecret(): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  return configured || EPHEMERAL_SESSION_SECRET;
}

export function isSessionSecretConfigured(): boolean {
  return Boolean((process.env.SESSION_SECRET || '').trim());
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function safeCompareString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signSessionToken(
  user: Omit<SessionPayload, 'iat' | 'exp'>,
  ttlMs = TOKEN_TTL_MS,
): string {
  const now = Date.now();
  const payload: SessionPayload = {
    ...user,
    iat: now,
    exp: now + ttlMs,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  if (!safeCompareString(signature, expectedSig)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as SessionPayload;
    if (
      !payload ||
      typeof payload.userId !== 'string' ||
      (payload.role !== 'customer' && payload.role !== 'admin') ||
      typeof payload.exp !== 'number' ||
      Date.now() > payload.exp
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function generateOrderReference(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `KG-${y}${m}${d}-${rand}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizeStorageKeySegment(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 64);
}

export function resolveSafeFilePath(baseDir: string, filename: string): string | null {
  const resolvedBase = path.resolve(baseDir);
  const safeName = path.basename(filename);
  const resolvedTarget = path.resolve(resolvedBase, safeName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export function isValidImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 160;
}

export function validateCustomerInfo(input: unknown): {
  valid: boolean;
  data?: CustomerInfo;
  error?: string;
} {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Customer information is required.' };
  }
  const obj = input as Record<string, unknown>;
  const fullName = typeof obj.fullName === 'string' ? obj.fullName.trim() : '';
  const email = typeof obj.email === 'string' ? obj.email.trim().toLowerCase() : '';
  const phone = typeof obj.phone === 'string' ? obj.phone.trim() : '';
  const address = typeof obj.address === 'string' ? obj.address.trim() : '';
  const city = typeof obj.city === 'string' ? obj.city.trim() : '';
  const postalCode = typeof obj.postalCode === 'string' ? obj.postalCode.trim() : '';
  const country = typeof obj.country === 'string' ? obj.country.trim() : '';
  const notes = typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 500) : '';

  if (fullName.length < 2 || fullName.length > 100) {
    return { valid: false, error: 'Please enter a valid full name.' };
  }
  if (!isValidEmail(email)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (phone.length < 7 || phone.length > 30) {
    return { valid: false, error: 'Please enter a valid phone number.' };
  }
  if (address.length < 5 || address.length > 240) {
    return { valid: false, error: 'Please enter a complete shipping address.' };
  }
  if (city.length < 2 || city.length > 100) {
    return { valid: false, error: 'Please enter a valid city.' };
  }
  if (postalCode.length < 3 || postalCode.length > 20) {
    return { valid: false, error: 'Please enter a valid postal code.' };
  }
  if (country.length < 2 || country.length > 80) {
    return { valid: false, error: 'Please enter a valid country.' };
  }

  return {
    valid: true,
    data: { fullName, email, phone, address, city, postalCode, country, notes },
  };
}

export function calculateOrderTotals(
  items: Array<{ unitPrice: number; quantity: number }>,
  freeShippingThreshold: number,
  flatShippingFee: number,
): { subtotal: number; shippingFee: number; total: number } {
  const subtotal = Number(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2),
  );
  const shippingFee = subtotal >= freeShippingThreshold || subtotal === 0 ? 0 : flatShippingFee;
  const total = Number((subtotal + shippingFee).toFixed(2));
  return { subtotal, shippingFee, total };
}

export function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}
