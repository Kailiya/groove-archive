import type {
  CartItem,
  CatalogFilters,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductFormat,
} from '../types/index.ts';

export const FREE_SHIPPING_THRESHOLD_IDR = 750_000;
export const FLAT_SHIPPING_FEE_IDR = 25_000;

/**
 * Format integer amount in Indonesian Rupiah (e.g. Rp 685.000)
 */
export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(safe);
  return `Rp ${formatted}`;
}

/**
 * Format display label for product media formats
 */
export function formatMediaLabel(format: ProductFormat | string): string {
  switch (format) {
    case 'vinyl':
      return 'Vinyl LP';
    case 'cd':
      return 'Compact Disc';
    case 'cassette':
      return 'Cassette Tape';
    case 'merch':
      return 'Merchandise';
    default:
      return String(format);
  }
}

/**
 * Calculate cart subtotal, shipping cost, and grand total
 */
export function calculateCartTotals(
  items: Array<{ price: number; quantity: number }>,
): {
  subtotal: number;
  shippingCost: number;
  total: number;
  amountToFreeShipping: number;
  qualifiesForFreeShipping: boolean;
} {
  const subtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, Math.round(item.price));
    return sum + price * qty;
  }, 0);

  if (subtotal === 0) {
    return {
      subtotal: 0,
      shippingCost: 0,
      total: 0,
      amountToFreeShipping: FREE_SHIPPING_THRESHOLD_IDR,
      qualifiesForFreeShipping: false,
    };
  }

  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD_IDR;
  const shippingCost = qualifiesForFreeShipping ? 0 : FLAT_SHIPPING_FEE_IDR;
  const total = subtotal + shippingCost;
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_IDR - subtotal);

  return {
    subtotal,
    shippingCost,
    total,
    amountToFreeShipping,
    qualifiesForFreeShipping,
  };
}

/**
 * Validate requested cart quantities against live product stock
 */
export function validateStockAvailability(
  requestedItems: Array<{ product_id: string; quantity: number }>,
  productsById: Map<string, Pick<Product, 'id' | 'title' | 'stock' | 'is_active'>>,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (requestedItems.length === 0) {
    return { valid: false, errors: ['Your cart is empty.'] };
  }

  for (const item of requestedItems) {
    const product = productsById.get(item.product_id);
    if (!product || !product.is_active) {
      errors.push('One or more items in your cart are no longer available.');
      continue;
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      errors.push(`Invalid quantity requested for "${product.title}".`);
      continue;
    }
    if (product.stock < item.quantity) {
      errors.push(
        product.stock === 0
          ? `"${product.title}" is currently out of stock.`
          : `Only ${product.stock} unit(s) available for "${product.title}".`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Generate a unique deterministic-format order number (e.g. GA-20261209-4821)
 */
export function generateOrderNumber(
  date: Date = new Date(),
  randomSuffix?: string,
): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const suffix =
    randomSuffix ??
    String(Math.floor(1000 + Math.random() * 9000));
  return `GA-${year}${month}${day}-${suffix}`;
}

/**
 * Validate checkout customer fields
 */
export interface CheckoutInput {
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
}

export function validateCheckoutForm(input: CheckoutInput): {
  valid: boolean;
  fieldErrors: Partial<Record<keyof CheckoutInput, string>>;
} {
  const fieldErrors: Partial<Record<keyof CheckoutInput, string>> = {};

  if (!input.customerName || input.customerName.trim().length < 2) {
    fieldErrors.customerName = 'Please enter your full name (at least 2 characters).';
  }

  const digits = (input.customerPhone || '').replace(/[^0-9+]/g, '');
  if (digits.length < 8 || digits.length > 16) {
    fieldErrors.customerPhone = 'Please enter a valid phone number (8–16 digits).';
  }

  if (!input.shippingAddress || input.shippingAddress.trim().length < 8) {
    fieldErrors.shippingAddress = 'Please enter a complete street address.';
  }

  if (!input.shippingCity || input.shippingCity.trim().length < 2) {
    fieldErrors.shippingCity = 'Please enter your city or regency.';
  }

  if (!input.postalCode || !/^[0-9]{4,6}$/.test(input.postalCode.trim())) {
    fieldErrors.postalCode = 'Please enter a valid 4–6 digit postal code.';
  }

  if (input.paymentMethod !== 'bank_transfer' && input.paymentMethod !== 'cod') {
    fieldErrors.paymentMethod = 'Please choose Bank Transfer or Cash on Delivery.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Filter and sort product list consistently across client and server
 */
export function filterAndSortProducts(
  products: Product[],
  filters: CatalogFilters,
): Product[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (!p.is_active) return false;

    if (query) {
      const hay = [
        p.title,
        p.catalog_number,
        p.edition,
        p.label,
        p.artist?.name ?? '',
        p.category?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }

    if (filters.categorySlug && filters.categorySlug !== 'all') {
      if (p.category?.slug !== filters.categorySlug) return false;
    }

    if (filters.format && filters.format !== 'all') {
      if (p.format !== filters.format) return false;
    }

    if (filters.minPrice !== null && p.price < filters.minPrice) {
      return false;
    }

    if (filters.maxPrice !== null && p.price > filters.maxPrice) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case 'price_asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      sorted.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => {
        const scoreA = (a.is_featured ? 4 : 0) + (a.is_best_seller ? 2 : 0) + (a.is_new_arrival ? 1 : 0);
        const scoreB = (b.is_featured ? 4 : 0) + (b.is_best_seller ? 2 : 0) + (b.is_new_arrival ? 1 : 0);
        return scoreB - scoreA;
      });
      break;
  }

  return sorted;
}

/**
 * Generate URL-friendly slug from a title
 */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

/**
 * Valid human-readable order status labels
 */
export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending':
      return 'Order Confirmed';
    case 'awaiting_payment':
      return 'Awaiting Bank Transfer';
    case 'paid':
      return 'Payment Verified';
    case 'processing':
      return 'Packing Archive';
    case 'shipped':
      return 'In Transit';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function getCartTotalsFromCartItems(items: CartItem[]) {
  return calculateCartTotals(
    items.map((item) => ({
      price: item.product.price,
      quantity: item.quantity,
    })),
  );
}

/**
 * Sort orders newest-first by created_at timestamp
 */
export function sortOrdersByNewest(orders: Order[]): Order[] {
  return [...orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

/**
 * Count total physical units in an order's line items
 */
export function getOrderTotalQuantity(items?: OrderItem[]): number {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + Math.max(0, Math.floor(item.quantity || 0)), 0);
}

/**
 * Verify that an order returned by checkout is persisted with ID, order number, owner, and line items
 */
export function isPersistedOrderReceipt(order: Order | null | undefined): order is Order {
  return Boolean(
    order &&
      order.id &&
      order.order_number &&
      order.user_id &&
      Array.isArray(order.items) &&
      order.items.length > 0,
  );
}

/**
 * Format order date consistently in Indonesian locale
 */
export function formatOrderDate(isoDate: string, includeTime = false): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  if (includeTime) {
    return d.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Normalize a Supabase Project URL to its origin so users who paste
 * /rest/v1/ or trailing slashes still connect cleanly.
 */
export function normalizeSupabaseUrl(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.pathname === '/' ||
      parsed.pathname.startsWith('/rest/v1') ||
      parsed.pathname.startsWith('/auth/v1') ||
      parsed.pathname.startsWith('/storage/v1')
    ) {
      return parsed.origin;
    }
    return trimmed.replace(/\/+$/, '');
  } catch {
    return trimmed.replace(/\/(rest|auth|storage)\/v1\/?$/i, '').replace(/\/+$/, '');
  }
}
