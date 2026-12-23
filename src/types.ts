export type ProductCategory =
  | 'Lighting'
  | 'Audio'
  | 'Tableware'
  | 'Carry'
  | 'Objects';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  shortDescription: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string;
  gallery: string[];
  imageSource:
    | 'local-asset'
    | 'cloudinary'
    | 'external-url'
    | 'local-upload'
    | 'svg-illustration';
  svgVariant?: 'tray' | 'stand' | 'notebooks';
  featured: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  specs: ProductSpec[];
  sku: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type OrderStatus =
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod =
  | 'cash_on_delivery'
  | 'simulated_card'
  | 'simulated_bank_transfer';

export interface OrderItem {
  productId: string;
  name: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string;
}

export interface CustomerInfo {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  notes?: string;
}

export interface Order {
  id: string;
  reference: string;
  userId?: string;
  customer: CustomerInfo;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'Simulated — Pending COD' | 'Simulated — Authorized';
  status: OrderStatus;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface SystemStatusReport {
  timestamp: string;
  environment: string;
  deploymentTarget: 'vercel-serverless' | 'node-server';
  storage: {
    provider: 'cloudinary' | 'local-fallback' | 'url-only';
    configured: boolean;
    cloudName: string | null;
    folder: string;
    message: string;
  };
  persistence: {
    mode: 'file-json' | 'ephemeral-memory';
    durableAcrossRestarts: boolean;
    sessionSecretConfigured: boolean;
    message: string;
  };
  runtime: {
    nodeVersion: string;
    platform: string;
    uptimeSeconds: number;
    memoryUsedMb: number;
    memoryTotalMb: number;
    region: string;
  };
  totals: {
    products: number;
    lowStockProducts: number;
    orders: number;
    registeredCustomers: number;
    totalOrderValue: number;
  };
}
