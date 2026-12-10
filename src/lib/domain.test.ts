import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  filterAndSortProducts,
  formatIDR,
  generateOrderNumber,
  slugify,
  validateCheckoutForm,
  validateStockAvailability,
} from './domain.ts';
import type { Product } from '../types/index.ts';

test('formatIDR formats Indonesian Rupiah with dot separators', () => {
  assert.equal(formatIDR(685000), 'Rp 685.000');
  assert.equal(formatIDR(0), 'Rp 0');
  assert.equal(formatIDR(1250000), 'Rp 1.250.000');
});

test('calculateCartTotals applies shipping fee below Rp 750.000 and waives it at or above', () => {
  const below = calculateCartTotals([{ price: 300000, quantity: 2 }]);
  assert.equal(below.subtotal, 600000);
  assert.equal(below.shippingCost, 25000);
  assert.equal(below.total, 625000);
  assert.equal(below.qualifiesForFreeShipping, false);
  assert.equal(below.amountToFreeShipping, 150000);

  const above = calculateCartTotals([{ price: 400000, quantity: 2 }]);
  assert.equal(above.subtotal, 800000);
  assert.equal(above.shippingCost, 0);
  assert.equal(above.total, 800000);
  assert.equal(above.qualifiesForFreeShipping, true);
  assert.equal(above.amountToFreeShipping, 0);
});

test('validateStockAvailability catches out-of-stock and over-requested quantities', () => {
  const map = new Map([
    ['p1', { id: 'p1', title: 'Moanin LP', stock: 3, is_active: true }],
    ['p2', { id: 'p2', title: 'City Pop LP', stock: 0, is_active: true }],
  ]);

  const ok = validateStockAvailability([{ product_id: 'p1', quantity: 2 }], map);
  assert.equal(ok.valid, true);
  assert.equal(ok.errors.length, 0);

  const over = validateStockAvailability([{ product_id: 'p1', quantity: 5 }], map);
  assert.equal(over.valid, false);
  assert.match(over.errors[0], /Only 3 unit/);

  const empty = validateStockAvailability([{ product_id: 'p2', quantity: 1 }], map);
  assert.equal(empty.valid, false);
  assert.match(empty.errors[0], /out of stock/);
});

test('generateOrderNumber formats GA-YYYYMMDD-XXXX consistently', () => {
  const num = generateOrderNumber(new Date('2026-12-09T10:00:00Z'), '4821');
  assert.equal(num, 'GA-20261209-4821');
});

test('validateCheckoutForm rejects incomplete fields and accepts valid input', () => {
  const bad = validateCheckoutForm({
    customerName: 'A',
    customerPhone: '123',
    shippingAddress: 'Short',
    shippingCity: '',
    postalCode: 'abc',
    paymentMethod: 'bank_transfer',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.fieldErrors.customerName);
  assert.ok(bad.fieldErrors.customerPhone);
  assert.ok(bad.fieldErrors.shippingAddress);
  assert.ok(bad.fieldErrors.shippingCity);
  assert.ok(bad.fieldErrors.postalCode);

  const good = validateCheckoutForm({
    customerName: 'Budi Santoso',
    customerPhone: '081234567890',
    shippingAddress: 'Jl. Kemang Raya No. 45, Jakarta Selatan',
    shippingCity: 'Jakarta Selatan',
    postalCode: '12730',
    paymentMethod: 'cod',
  });
  assert.equal(good.valid, true);
});

test('filterAndSortProducts filters by format, category, search, price, and sorts', () => {
  const sample: Product[] = [
    {
      id: '1',
      title: 'Midnight Jazz LP',
      slug: 'midnight-jazz',
      catalog_number: 'GA-LP-001',
      artist_id: 'a1',
      category_id: 'c1',
      format: 'vinyl',
      edition: '180g',
      release_year: 1960,
      label: 'Blue Note',
      price: 685000,
      stock: 5,
      description: '',
      tracklist: [],
      is_featured: true,
      is_new_arrival: false,
      is_best_seller: true,
      is_active: true,
      created_at: '2026-12-01T00:00:00Z',
      category: { id: 'c1', name: 'Jazz', slug: 'jazz', description: '' },
      artist: { id: 'a1', name: 'Art Blakey', slug: 'art-blakey', country: 'US', bio: '' },
    },
    {
      id: '2',
      title: 'Tokyo Cassette',
      slug: 'tokyo-cassette',
      catalog_number: 'GA-CS-002',
      artist_id: 'a2',
      category_id: 'c2',
      format: 'cassette',
      edition: 'C-60',
      release_year: 1984,
      label: 'Mellow',
      price: 195000,
      stock: 10,
      description: '',
      tracklist: [],
      is_featured: false,
      is_new_arrival: true,
      is_best_seller: false,
      is_active: true,
      created_at: '2026-12-05T00:00:00Z',
      category: { id: 'c2', name: 'City Pop', slug: 'city-pop', description: '' },
      artist: { id: 'a2', name: 'Tatsuro', slug: 'tatsuro', country: 'JP', bio: '' },
    },
  ];

  const vinylOnly = filterAndSortProducts(sample, {
    search: '',
    categorySlug: 'all',
    format: 'vinyl',
    minPrice: null,
    maxPrice: null,
    sort: 'featured',
  });
  assert.equal(vinylOnly.length, 1);
  assert.equal(vinylOnly[0].id, '1');

  const sortedAsc = filterAndSortProducts(sample, {
    search: '',
    categorySlug: 'all',
    format: 'all',
    minPrice: null,
    maxPrice: null,
    sort: 'price_asc',
  });
  assert.equal(sortedAsc[0].id, '2');
  assert.equal(slugify('Moanin — Archival Pressing!'), 'moanin-archival-pressing');
});

test('normalizeSupabaseUrl strips /rest/v1/ and trailing slashes safely', async () => {
  const { normalizeSupabaseUrl } = await import('./domain.ts');
  assert.equal(
    normalizeSupabaseUrl('https://abcxyz.supabase.co/rest/v1/'),
    'https://abcxyz.supabase.co',
  );
  assert.equal(
    normalizeSupabaseUrl('https://abcxyz.supabase.co/rest/v1'),
    'https://abcxyz.supabase.co',
  );
  assert.equal(
    normalizeSupabaseUrl(' https://abcxyz.supabase.co/ '),
    'https://abcxyz.supabase.co',
  );
});

test('order history helpers sort newest first, aggregate quantities, and validate persisted receipts', async () => {
  const {
    sortOrdersByNewest,
    getOrderTotalQuantity,
    isPersistedOrderReceipt,
    formatOrderDate,
  } = await import('./domain.ts');

  const older = {
    id: 'ord-1',
    order_number: 'GA-20261201-1001',
    user_id: 'user-1',
    customer_name: 'Nadia',
    customer_phone: '08123456789',
    shipping_address: 'Jl. Kemang No. 1',
    shipping_city: 'Jakarta',
    postal_code: '12730',
    payment_method: 'bank_transfer' as const,
    status: 'awaiting_payment' as const,
    subtotal: 500000,
    shipping_cost: 25000,
    total_amount: 525000,
    notes: '',
    created_at: '2026-12-01T10:00:00Z',
    items: [
      {
        id: 'oi-1',
        order_id: 'ord-1',
        product_id: 'p-1',
        product_title: 'Moanin LP',
        product_format: 'vinyl',
        unit_price: 500000,
        quantity: 1,
        line_total: 500000,
      },
    ],
  };

  const newer = {
    ...older,
    id: 'ord-2',
    order_number: 'GA-20261209-2002',
    created_at: '2026-12-09T12:00:00Z',
    items: [
      {
        id: 'oi-2',
        order_id: 'ord-2',
        product_id: 'p-2',
        product_title: 'Plastic Love LP',
        product_format: 'vinyl',
        unit_price: 450000,
        quantity: 2,
        line_total: 900000,
      },
    ],
  };

  const sorted = sortOrdersByNewest([older, newer]);
  assert.equal(sorted[0].id, 'ord-2');
  assert.equal(sorted[1].id, 'ord-1');
  assert.equal(getOrderTotalQuantity(newer.items), 2);
  assert.equal(getOrderTotalQuantity(undefined), 0);
  assert.equal(isPersistedOrderReceipt(newer), true);
  assert.equal(isPersistedOrderReceipt({ ...newer, items: [] }), false);
  assert.equal(isPersistedOrderReceipt(null), false);
  assert.ok(formatOrderDate('2026-12-09T12:00:00Z').length > 4);
});
