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

export interface SessionRecord {
  userId: string;
  role: 'customer' | 'admin';
  email: string;
  name: string;
  createdAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const sessions = new Map<string, SessionRecord>();

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createInitialData(): PersistedData {
  return {
    products: INITIAL_PRODUCTS,
    orders: [],
    users: [],
    adminPasswordHash: null,
  };
}

let cachedData: PersistedData | null = null;

export function loadStore(): PersistedData {
  if (cachedData) return cachedData;
  ensureDirs();
  if (!fs.existsSync(STORE_PATH)) {
    const fresh = createInitialData();
    saveStore(fresh);
    cachedData = fresh;
    return fresh;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const normalized: PersistedData = {
      products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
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
    cachedData = fresh;
    return fresh;
  }
}

export function saveStore(data: PersistedData): void {
  ensureDirs();
  const tempPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
  cachedData = data;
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

export function createSession(token: string, record: Omit<SessionRecord, 'createdAt'>): void {
  sessions.set(token, { ...record, createdAt: Date.now() });
}

export function getSession(token: string | null): SessionRecord | null {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() - session.createdAt > SESSION_TTL_MS) {
    sessions.delete(token);
    return null;
  }
  return session;
}

export function deleteSession(token: string | null): void {
  if (!token) return;
  sessions.delete(token);
}
