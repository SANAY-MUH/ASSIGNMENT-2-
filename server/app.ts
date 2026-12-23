import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import type {
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  SystemStatusReport,
} from '../src/types.ts';
import { FLAT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from './seedData.ts';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_PAYMENT_METHODS,
  calculateOrderTotals,
  generateOrderReference,
  hashPassword,
  isSessionSecretConfigured,
  isValidEmail,
  isValidImageUrl,
  resolveSafeFilePath,
  safeCompareString,
  signSessionToken,
  slugify,
  validateCustomerInfo,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './security.ts';
import {
  getPersistenceMode,
  isVercelServerless,
  loadStore,
  saveStore,
  toPublicUser,
  UPLOADS_DIR,
} from './store.ts';
import {
  deleteUploadedImage,
  getStorageConfig,
  isAllowedImageMime,
  uploadProductImage,
} from './storage.ts';

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function getOptionalSession(req: Request): SessionPayload | null {
  return verifySessionToken(extractBearerToken(req));
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const session = getOptionalSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { session: SessionPayload }).session = session;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = getOptionalSession(req);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  (req as Request & { session: SessionPayload }).session = session;
  next();
}

function getAdminEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getAllowedOrigins(): Set<string> {
  const raw = (process.env.CLIENT_URL || '').trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );
}

const VALID_ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = getAllowedOrigins();

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const origin = req.headers.origin;
    if (origin) {
      const normalizedOrigin = origin.replace(/\/+$/, '');
      const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
      let sameHost = false;
      try {
        sameHost = Boolean(requestHost) && new URL(normalizedOrigin).host === requestHost;
      } catch {
        sameHost = false;
      }

      if (sameHost || allowedOrigins.has(normalizedOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      }
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }

    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!isAllowedImageMime(file.mimetype)) {
        cb(new Error('Only JPEG, PNG, and WebP images are supported.'));
        return;
      }
      cb(null, true);
    },
  });

  // ---------- Health ----------
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'kestrel-goods',
      runtime: isVercelServerless ? 'vercel-serverless' : 'node-server',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // ---------- Safe Local Uploaded Image Serving (non-serverless fallback) ----------
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const rawName = String(req.params.filename || '');
    const targetPath = resolveSafeFilePath(UPLOADS_DIR, rawName);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  // ---------- Auth ----------
  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const store = loadStore();
    const envConfigured = Boolean(getAdminEnvPasscode());
    const claimed = Boolean(store.adminPasswordHash);
    res.json({
      configured: envConfigured || claimed,
      mode: envConfigured ? 'env-passcode' : claimed ? 'claimed-password' : 'setup-required',
    });
  });

  app.post('/api/auth/admin-setup', (req: Request, res: Response) => {
    const store = loadStore();
    if (getAdminEnvPasscode()) {
      res.status(409).json({ error: 'Admin passcode is managed via server environment.' });
      return;
    }
    if (store.adminPasswordHash) {
      res.status(409).json({ error: 'Admin password has already been configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    store.adminPasswordHash = hashPassword(password);
    saveStore(store);

    const token = signSessionToken({
      userId: 'admin',
      role: 'admin',
      email: 'admin@kestrelgoods.local',
      name: 'Store Administrator',
    });
    res.status(201).json({
      token,
      user: {
        id: 'admin',
        name: 'Store Administrator',
        email: 'admin@kestrelgoods.local',
        role: 'admin',
        createdAt: new Date().toISOString(),
      },
    });
  });

  app.post('/api/auth/admin-login', (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }
    const store = loadStore();
    const envPasscode = getAdminEnvPasscode();
    const valid = envPasscode
      ? safeCompareString(password, envPasscode)
      : store.adminPasswordHash
        ? verifyPassword(password, store.adminPasswordHash)
        : false;

    if (!valid) {
      res.status(401).json({ error: 'Invalid administrator password.' });
      return;
    }

    const token = signSessionToken({
      userId: 'admin',
      role: 'admin',
      email: 'admin@kestrelgoods.local',
      name: 'Store Administrator',
    });
    res.json({
      token,
      user: {
        id: 'admin',
        name: 'Store Administrator',
        email: 'admin@kestrelgoods.local',
        role: 'admin',
        createdAt: new Date().toISOString(),
      },
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user = {
      id: `usr-${crypto.randomUUID()}`,
      name,
      email,
      role: 'customer' as const,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    store.users.push(user);
    saveStore(store);

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.status(201).json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    // Stateless HMAC tokens are cleared from client memory on sign-out.
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
    const session = (req as Request & { session: SessionPayload }).session;
    if (session.role === 'admin') {
      res.json({
        user: {
          id: 'admin',
          name: session.name,
          email: session.email,
          role: 'admin',
          createdAt: new Date(session.iat).toISOString(),
        },
      });
      return;
    }
    const store = loadStore();
    const user = store.users.find((u) => u.id === session.userId);
    if (!user) {
      res.status(401).json({ error: 'Session no longer valid.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // ---------- Public Products ----------
  app.get('/api/products', (req: Request, res: Response) => {
    const store = loadStore();
    let list = [...store.products];
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

    if (category && category !== 'All') {
      list = list.filter((p) => p.category === category);
    }
    if (search) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.shortDescription.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search),
      );
    }

    switch (sort) {
      case 'price-asc':
        list.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'newest':
        list.sort(
          (a, b) => Number(b.newArrival) - Number(a.newArrival) || b.createdAt.localeCompare(a.createdAt),
        );
        break;
      default:
        list.sort(
          (a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestSeller) - Number(a.bestSeller),
        );
        break;
    }

    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json({
      products: list,
      shipping: {
        freeThreshold: FREE_SHIPPING_THRESHOLD,
        flatFee: FLAT_SHIPPING_FEE,
      },
    });
  });

  app.get('/api/products/:idOrSlug', (req: Request, res: Response) => {
    const store = loadStore();
    const key = String(req.params.idOrSlug || '');
    const product = store.products.find((p) => p.id === key || p.slug === key);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const related = store.products
      .filter((p) => p.id !== product.id && (p.category === product.category || p.featured))
      .slice(0, 3);
    res.json({ product, related });
  });

  // ---------- Orders ----------
  app.post('/api/orders', (req: Request, res: Response) => {
    const customerCheck = validateCustomerInfo(req.body?.customer);
    if (!customerCheck.valid || !customerCheck.data) {
      res.status(400).json({ error: customerCheck.error || 'Invalid customer information.' });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ error: 'Your bag must contain at least one item.' });
      return;
    }

    const paymentMethod = req.body?.paymentMethod as PaymentMethod;
    if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400).json({ error: 'Please select a valid payment method.' });
      return;
    }

    const store = loadStore();
    const requestedQtyByProduct = new Map<string, number>();

    for (const entry of rawItems) {
      const productId = typeof entry?.productId === 'string' ? entry.productId : '';
      const quantity = Number(entry?.quantity);
      if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        res.status(400).json({ error: 'Invalid cart item quantity.' });
        return;
      }
      const nextQty = (requestedQtyByProduct.get(productId) || 0) + quantity;
      if (nextQty > 99) {
        res.status(400).json({ error: 'Maximum quantity per item is 99.' });
        return;
      }
      requestedQtyByProduct.set(productId, nextQty);
    }

    const orderItems: OrderItem[] = [];
    for (const [productId, quantity] of requestedQtyByProduct.entries()) {
      const product = store.products.find((p) => p.id === productId);
      if (!product) {
        res.status(404).json({ error: 'One or more products in your bag are no longer available.' });
        return;
      }
      if (product.stock < quantity) {
        res.status(409).json({
          error: `Only ${product.stock} unit(s) remaining for ${product.name}.`,
        });
        return;
      }
      orderItems.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        unitPrice: product.price,
        quantity,
        lineTotal: Number((product.price * quantity).toFixed(2)),
        imageUrl: product.imageUrl,
      });
    }

    for (const item of orderItems) {
      const product = store.products.find((p) => p.id === item.productId);
      if (product) {
        product.stock -= item.quantity;
        product.updatedAt = new Date().toISOString();
      }
    }

    const { subtotal, shippingFee, total } = calculateOrderTotals(
      orderItems,
      FREE_SHIPPING_THRESHOLD,
      FLAT_SHIPPING_FEE,
    );
    const session = getOptionalSession(req);
    const now = new Date();
    const order: Order = {
      id: `ord-${crypto.randomUUID()}`,
      reference: generateOrderReference(now),
      userId: session && session.role === 'customer' ? session.userId : undefined,
      customer: customerCheck.data,
      items: orderItems,
      subtotal,
      shippingFee,
      total,
      paymentMethod,
      paymentStatus:
        paymentMethod === 'cash_on_delivery'
          ? 'Simulated — Pending COD'
          : 'Simulated — Authorized',
      status: 'Confirmed',
      createdAt: now.toISOString(),
    };

    store.orders.unshift(order);
    saveStore(store);

    res.status(201).json({ order });
  });

  app.get('/api/my-orders', requireAuth, (req: Request, res: Response) => {
    const session = (req as Request & { session: SessionPayload }).session;
    const store = loadStore();
    const orders = store.orders.filter(
      (o) =>
        o.userId === session.userId ||
        o.customer.email.toLowerCase() === session.email.toLowerCase(),
    );
    res.json({ orders });
  });

  app.post('/api/orders/lookup', (req: Request, res: Response) => {
    const reference =
      typeof req.body?.reference === 'string' ? req.body.reference.trim().toUpperCase() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!reference || !isValidEmail(email)) {
      res.status(400).json({ error: 'Order reference and valid email are required.' });
      return;
    }
    const store = loadStore();
    const order = store.orders.find(
      (o) => o.reference.toUpperCase() === reference && o.customer.email.toLowerCase() === email,
    );
    if (!order) {
      res.status(404).json({ error: 'No matching order found for that reference and email.' });
      return;
    }
    res.json({ order });
  });

  // ---------- Admin Routes ----------
  app.post('/api/admin/upload', requireAdmin, (req: Request, res: Response) => {
    upload.single('image')(req, res, async (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ error: msg });
        return;
      }
      const file = (req as Request & { file?: Express.Multer.File }).file;
      if (!file) {
        res.status(400).json({ error: 'Please select an image file to upload.' });
        return;
      }
      try {
        const result = await uploadProductImage({
          buffer: file.buffer,
          originalName: file.originalname,
          mimeType: file.mimetype,
        });
        res.status(201).json(result);
      } catch (uploadErr) {
        const msg = uploadErr instanceof Error ? uploadErr.message : 'Unable to store image.';
        res.status(400).json({ error: msg });
      }
    });
  });

  app.post('/api/admin/products', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const category = body?.category as Product['category'];
    const shortDescription =
      typeof body?.shortDescription === 'string' ? body.shortDescription.trim() : '';
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    const price = Number(body?.price);
    const stock = Number(body?.stock);
    const sku = typeof body?.sku === 'string' ? body.sku.trim().toUpperCase() : '';
    const imageUrl = typeof body?.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const allowedSources: Product['imageSource'][] = [
      'cloudinary',
      'external-url',
      'local-upload',
      'local-asset',
      'svg-illustration',
    ];
    const requestedSource = body?.imageSource as Product['imageSource'];
    const imageSource: Product['imageSource'] =
      allowedSources.includes(requestedSource) && (imageUrl || requestedSource === 'svg-illustration')
        ? requestedSource
        : imageUrl
          ? imageUrl.startsWith('/')
            ? 'local-asset'
            : 'external-url'
          : 'svg-illustration';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Product name must be 2–100 characters.' });
      return;
    }
    if (!ALLOWED_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Please select a valid category.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 100000) {
      res.status(400).json({ error: 'Please enter a valid positive price.' });
      return;
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      res.status(400).json({ error: 'Stock must be a non-negative integer.' });
      return;
    }
    if (!isValidImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Image URL must use http://, https://, or a relative path.' });
      return;
    }

    const store = loadStore();
    const now = new Date().toISOString();
    const newProduct: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      slug: slugify(name) || `product-${Date.now()}`,
      name,
      category,
      shortDescription: shortDescription || name,
      description: description || shortDescription || name,
      price: Number(price.toFixed(2)),
      stock,
      imageUrl,
      gallery: imageUrl ? [imageUrl] : [],
      imageSource,
      svgVariant: imageUrl ? undefined : 'tray',
      featured: Boolean(body?.featured),
      newArrival: body?.newArrival !== false,
      bestSeller: Boolean(body?.bestSeller),
      sku:
        sku ||
        `KG-${category.slice(0, 3).toUpperCase()}-${String(store.products.length + 1).padStart(3, '0')}`,
      specs: Array.isArray(body?.specs)
        ? body.specs
            .filter(
              (s): s is { label: string; value: string } =>
                Boolean(s) &&
                typeof (s as { label?: unknown }).label === 'string' &&
                typeof (s as { value?: unknown }).value === 'string',
            )
            .slice(0, 8)
        : [],
      createdAt: now,
      updatedAt: now,
    };

    store.products.unshift(newProduct);
    saveStore(store);
    res.status(201).json({ product: newProduct });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req: Request, res: Response) => {
    const store = loadStore();
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (typeof body.name === 'string' && body.name.trim().length >= 2) {
      product.name = body.name.trim().slice(0, 100);
    }
    if (
      typeof body.category === 'string' &&
      ALLOWED_CATEGORIES.includes(body.category as Product['category'])
    ) {
      product.category = body.category as Product['category'];
    }
    if (typeof body.shortDescription === 'string') {
      product.shortDescription = body.shortDescription.trim().slice(0, 240);
    }
    if (typeof body.description === 'string') {
      product.description = body.description.trim().slice(0, 2000);
    }
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0 || price > 100000) {
        res.status(400).json({ error: 'Price must be a valid positive number.' });
        return;
      }
      product.price = Number(price.toFixed(2));
    }
    if (body.stock !== undefined) {
      const stock = Number(body.stock);
      if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
        res.status(400).json({ error: 'Stock must be a non-negative integer.' });
        return;
      }
      product.stock = stock;
    }
    if (typeof body.imageUrl === 'string') {
      const nextUrl = body.imageUrl.trim();
      if (!isValidImageUrl(nextUrl)) {
        res.status(400).json({ error: 'Invalid image URL.' });
        return;
      }
      product.imageUrl = nextUrl;
      product.gallery = nextUrl ? [nextUrl] : [];
      if (
        body.imageSource === 'cloudinary' ||
        body.imageSource === 'external-url' ||
        body.imageSource === 'local-upload' ||
        body.imageSource === 'local-asset'
      ) {
        product.imageSource = body.imageSource;
      }
    }
    if (typeof body.featured === 'boolean') product.featured = body.featured;
    if (typeof body.newArrival === 'boolean') product.newArrival = body.newArrival;
    if (typeof body.bestSeller === 'boolean') product.bestSeller = body.bestSeller;

    product.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const store = loadStore();
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const [removed] = store.products.splice(idx, 1);
    saveStore(store);
    if (removed.imageUrl && removed.imageSource === 'local-upload') {
      try {
        await deleteUploadedImage(removed.imageUrl);
      } catch {
        // Non-fatal cleanup error.
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/orders', requireAdmin, (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({ orders: store.orders });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req: Request, res: Response) => {
    const status = req.body?.status as OrderStatus;
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const store = loadStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = status;
    saveStore(store);
    res.json({ order });
  });

  app.get('/api/admin/system-status', requireAdmin, (_req: Request, res: Response) => {
    const store = loadStore();
    const storageCfg = getStorageConfig();
    const persistenceMode = getPersistenceMode();
    const totalMemMb = Math.round(os.totalmem() / 1024 / 1024);
    const usedMemMb = Math.round((os.totalmem() - os.freemem()) / 1024 / 1024);

    const report: SystemStatusReport = {
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      deploymentTarget: isVercelServerless ? 'vercel-serverless' : 'node-server',
      storage: {
        provider: storageCfg.provider,
        configured: storageCfg.configured,
        cloudName: storageCfg.cloudName,
        folder: storageCfg.folder,
        message: storageCfg.configured
          ? `Cloudinary signed uploads enabled for cloud "${storageCfg.cloudName}" (folder: ${storageCfg.folder}).`
          : isVercelServerless
            ? 'Cloudinary env vars are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on Vercel for dynamic uploads, or paste direct https:// image URLs.'
            : 'Cloudinary is not configured. Using local upload fallback (/api/uploads) during development.',
      },
      persistence: {
        mode: persistenceMode,
        durableAcrossRestarts: persistenceMode === 'file-json',
        sessionSecretConfigured: isSessionSecretConfigured(),
        message:
          persistenceMode === 'file-json'
            ? 'Persisting products, orders, and accounts to local data/store.json.'
            : 'Running on Vercel serverless read-only filesystem: changes stay in warm-instance memory only. Connect a hosted database (e.g. MongoDB Atlas, Neon Postgres, or Upstash KV) for permanent order history across cold starts.',
      },
      runtime: {
        nodeVersion: process.version,
        platform: `${os.platform()} ${os.arch()}`,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryUsedMb: usedMemMb,
        memoryTotalMb: totalMemMb,
        region: process.env.VERCEL_REGION || 'local',
      },
      totals: {
        products: store.products.length,
        lowStockProducts: store.products.filter((p) => p.stock <= 10).length,
        orders: store.orders.length,
        registeredCustomers: store.users.length,
        totalOrderValue: Number(store.orders.reduce((sum, o) => sum + o.total, 0).toFixed(2)),
      },
    };

    res.json(report);
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[api] Unhandled error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
