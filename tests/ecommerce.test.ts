import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateOrderTotals,
  generateOrderReference,
  hashPassword,
  isValidEmail,
  isValidImageUrl,
  resolveSafeFilePath,
  safeCompareString,
  sanitizeStorageKeySegment,
  signCloudinaryParams,
  signSessionToken,
  slugify,
  validateCustomerInfo,
  verifyPassword,
  verifySessionToken,
} from '../server/security.ts';
import { FLAT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD, INITIAL_PRODUCTS } from '../server/seedData.ts';

test('password hashing uses random salt and verifies accurately', () => {
  const hash1 = hashPassword('StrongPass#2026');
  const hash2 = hashPassword('StrongPass#2026');
  assert.notEqual(hash1, hash2, 'Hashes for the same password should differ due to unique salt');
  assert.equal(verifyPassword('StrongPass#2026', hash1), true);
  assert.equal(verifyPassword('WrongPass#2026', hash1), false);
  assert.equal(verifyPassword('StrongPass#2026', 'malformed'), false);
});

test('stateless HMAC session tokens verify, detect tampering, and expire', () => {
  const token = signSessionToken({
    userId: 'usr-123',
    role: 'customer',
    email: 'buyer@example.com',
    name: 'Test Buyer',
  });
  const verified = verifySessionToken(token);
  assert.equal(verified?.userId, 'usr-123');
  assert.equal(verified?.role, 'customer');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered), null);

  const expired = signSessionToken(
    {
      userId: 'usr-expired',
      role: 'customer',
      email: 'old@example.com',
      name: 'Expired User',
    },
    -1000,
  );
  assert.equal(verifySessionToken(expired), null);
});

test('Cloudinary signature generator produces deterministic SHA-1 digest', () => {
  const sig = signCloudinaryParams(
    { timestamp: 1700000000, folder: 'kestrel-goods', public_id: 'lamp-01' },
    'test-secret',
  );
  assert.match(sig, /^[0-9a-f]{40}$/);
  assert.equal(
    sig,
    signCloudinaryParams(
      { public_id: 'lamp-01', timestamp: 1700000000, folder: 'kestrel-goods' },
      'test-secret',
    ),
  );
});

test('safeCompareString compares equal and unequal strings securely', () => {
  assert.equal(safeCompareString('secret-pass', 'secret-pass'), true);
  assert.equal(safeCompareString('secret-pass', 'secret-fail'), false);
  assert.equal(safeCompareString('short', 'much-longer-string'), false);
});

test('order reference matches KG-YYYYMMDD-XXXX format', () => {
  const ref = generateOrderReference(new Date('2026-12-23T10:00:00.000Z'));
  assert.match(ref, /^KG-20261223-[0-9A-F]{4}$/);
});

test('calculateOrderTotals applies shipping threshold accurately', () => {
  const below = calculateOrderTotals(
    [{ unitPrice: 88, quantity: 1 }],
    FREE_SHIPPING_THRESHOLD,
    FLAT_SHIPPING_FEE,
  );
  assert.equal(below.subtotal, 88);
  assert.equal(below.shippingFee, FLAT_SHIPPING_FEE);
  assert.equal(below.total, 100);

  const above = calculateOrderTotals(
    [{ unitPrice: 245, quantity: 1 }],
    FREE_SHIPPING_THRESHOLD,
    FLAT_SHIPPING_FEE,
  );
  assert.equal(above.subtotal, 245);
  assert.equal(above.shippingFee, 0);
  assert.equal(above.total, 245);

  const empty = calculateOrderTotals([], FREE_SHIPPING_THRESHOLD, FLAT_SHIPPING_FEE);
  assert.equal(empty.total, 0);
});

test('validateCustomerInfo accepts valid input and rejects invalid fields', () => {
  const valid = validateCustomerInfo({
    fullName: 'Sara Khan',
    email: 'sara@example.edu',
    phone: '+92 300 5550192',
    address: '14 University Road',
    city: 'Lahore',
    postalCode: '54000',
    country: 'Pakistan',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.email, 'sara@example.edu');

  const badEmail = validateCustomerInfo({
    fullName: 'Sara Khan',
    email: 'not-an-email',
    phone: '+92 300 5550192',
    address: '14 University Road',
    city: 'Lahore',
    postalCode: '54000',
    country: 'Pakistan',
  });
  assert.equal(badEmail.valid, false);
});

test('storage key sanitization and path traversal defense block unsafe names', () => {
  assert.equal(sanitizeStorageKeySegment('../../etc/passwd'), 'etc-passwd');
  assert.equal(sanitizeStorageKeySegment('Lamp Photo (Final).JPG'), 'lamp-photo-final-.jpg');
  const resolved = resolveSafeFilePath('/tmp/uploads', '../secret.env');
  assert.equal(resolved, '/tmp/uploads/secret.env');
  assert.equal(isValidImageUrl('javascript:alert(1)'), false);
  assert.equal(isValidImageUrl('https://res.cloudinary.com/demo/image/upload/lamp.jpg'), true);
  assert.equal(isValidImageUrl('/api/uploads/sample.jpg'), true);
  assert.equal(isValidEmail('student@cs439.edu'), true);
  assert.equal(slugify('K1 Pivot Task Lamp'), 'k1-pivot-task-lamp');
});

test('seed catalogue contains at least 3 valid products with positive pricing and stock', () => {
  assert.ok(INITIAL_PRODUCTS.length >= 3);
  for (const product of INITIAL_PRODUCTS) {
    assert.ok(product.id.length > 0);
    assert.ok(product.name.length > 0);
    assert.ok(product.price > 0);
    assert.ok(product.stock >= 0);
  }
});
