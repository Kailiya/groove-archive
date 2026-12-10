export type UserRole = 'customer' | 'admin';

export type ProductFormat = 'vinyl' | 'cd' | 'cassette' | 'merch';

export type PaymentMethod = 'bank_transfer' | 'cod';

export type OrderStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  address: string;
  city: string;
  postal_code: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at?: string;
}

export interface Artist {
  id: string;
  name: string;
  slug: string;
  country: string;
  bio: string;
  created_at?: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  storage_path: string;
  alt_text: string;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  catalog_number: string;
  artist_id: string;
  category_id: string;
  format: ProductFormat;
  edition: string;
  release_year: number | null;
  label: string;
  price: number;
  stock: number;
  description: string;
  tracklist: string[];
  is_featured: boolean;
  is_new_arrival: boolean;
  is_best_seller: boolean;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
  artist?: Artist;
  category?: Category;
  images?: ProductImage[];
}

export interface CartItem {
  id: string;
  user_id?: string;
  product_id: string;
  quantity: number;
  product: Product;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_title: string;
  product_format: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at?: string;
  product?: Pick<Product, 'id' | 'slug' | 'catalog_number' | 'images'> | null;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  shipping_city: string;
  postal_code: string;
  payment_method: PaymentMethod;
  status: OrderStatus;
  subtotal: number;
  shipping_cost: number;
  total_amount: number;
  notes: string;
  created_at: string;
  updated_at?: string;
  items?: OrderItem[];
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  comment: string;
  created_at: string;
  profile?: {
    full_name: string;
  };
}

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: Product;
}

export interface AdminStats {
  totalRevenue: number;
  totalProducts: number;
  totalOrders: number;
  totalCustomers: number;
  recentTransactions: Order[];
  lowStockProducts: Product[];
}

export interface CatalogFilters {
  search: string;
  categorySlug: string;
  format: ProductFormat | 'all';
  minPrice: number | null;
  maxPrice: number | null;
  sort: 'featured' | 'newest' | 'price_asc' | 'price_desc';
}
