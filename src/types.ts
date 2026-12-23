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
  imageSource: 'local-asset' | 's3' | 'local-upload' | 'svg-illustration';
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

export interface AwsStatusReport {
  timestamp: string;
  environment: string;
  s3: {
    configured: boolean;
    mode: 's3' | 'local-fallback';
    region: string;
    bucketName: string | null;
    keyPrefix: string;
    publicBaseUrl: string | null;
    connectivity: 'verified' | 'unconfigured' | 'error';
    message: string;
  };
  cloudwatch: {
    enabled: boolean;
    namespace: string;
    region: string;
    message: string;
  };
  server: {
    nodeVersion: string;
    platform: string;
    uptimeSeconds: number;
    hostname: string;
    memoryUsedMb: number;
    memoryTotalMb: number;
    loadAverage1m: number;
    cpuCount: number;
  };
  totals: {
    products: number;
    lowStockProducts: number;
    orders: number;
    registeredCustomers: number;
    totalOrderValue: number;
  };
}
