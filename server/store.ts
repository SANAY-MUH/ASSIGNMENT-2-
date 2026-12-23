import fs from 'node:fs';
import path from 'node:path';
import type { AuthUser, Order, Product } from '../src/types.ts';
import { INITIAL_PRODUCTS } from './seedData.ts';

export interface StoredUser extends AuthUser {
  passwordHash: string;
}

export interface PersistedData {
  products: Product[];
  orders: Order[];
  users: StoredUser[];
  adminPasswordHash: string | null;
}

export const isVercelServerless = process.env.VERCEL === '1';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function createInitialData(): PersistedData {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    orders: [],
    users: [],
    adminPasswordHash: null,
  };
}

let cachedData: PersistedData | null = null;
let writableFileStorage = !isVercelServerless;

function ensureDirs(): boolean {
  if (isVercelServerless) return false;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    return true;
  } catch {
    writableFileStorage = false;
    return false;
  }
}

export function getPersistenceMode(): 'file-json' | 'ephemeral-memory' {
  return writableFileStorage && !isVercelServerless ? 'file-json' : 'ephemeral-memory';
}

export function loadStore(): PersistedData {
  if (cachedData) return cachedData;

  if (ensureDirs() && fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      const normalized: PersistedData = {
        products: Array.isArray(parsed.products)
          ? parsed.products
          : structuredClone(INITIAL_PRODUCTS),
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        adminPasswordHash:
          typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
      };
      cachedData = normalized;
      return normalized;
    } catch {
      const fresh = createInitialData();
      saveStore(fresh);
      return fresh;
    }
  }

  const fresh = createInitialData();
  saveStore(fresh);
  return fresh;
}

export function saveStore(data: PersistedData): void {
  cachedData = data;
  if (!ensureDirs()) {
    // On Vercel serverless runtimes, the bundle filesystem is read-only.
    // Keep updates in warm instance memory without crashing checkout/admin flows.
    return;
  }
  try {
    const tempPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, STORE_PATH);
  } catch {
    writableFileStorage = false;
  }
}

export function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}
