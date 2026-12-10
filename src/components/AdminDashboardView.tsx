import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Disc,
  ImagePlus,
  Layers,
  Mic2,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatIDR, formatMediaLabel, getOrderStatusLabel } from '../lib/domain.ts';
import { storeService } from '../services/storeService.ts';
import type {
  AdminStats,
  Order,
  OrderStatus,
  Product,
  ProductFormat,
  Profile,
} from '../types/index.ts';

type AdminTab = 'overview' | 'products' | 'categories' | 'artists' | 'orders' | 'customers';

export function AdminDashboardView() {
  const { profile, products, categories, artists, navigate, refreshAll, notify } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  // Product Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pCatalog, setPCatalog] = useState('');
  const [pArtistId, setPArtistId] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pFormat, setPFormat] = useState<ProductFormat>('vinyl');
  const [pEdition, setPEdition] = useState('180g Pressing');
  const [pYear, setPYear] = useState('2024');
  const [pLabel, setPLabel] = useState('');
  const [pPrice, setPPrice] = useState('450000');
  const [pStock, setPStock] = useState('10');
  const [pDescription, setPDescription] = useState('');
  const [pTracklist, setPTracklist] = useState('');
  const [pFeatured, setPFeatured] = useState(false);
  const [pNewArrival, setPNewArrival] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);

  // Category & Artist forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newArtistName, setNewArtistName] = useState('');
  const [newArtistCountry, setNewArtistCountry] = useState('');
  const [newArtistBio, setNewArtistBio] = useState('');

  // Image Storage Manager selection
  const [imageTargetProduct, setImageTargetProduct] = useState<Product | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!profile || profile.role !== 'admin') return;
    setLoading(true);
    try {
      const [statsRes, ordersRes, custRes] = await Promise.all([
        storeService.fetchAdminStats(),
        storeService.fetchAdminOrders(),
        storeService.fetchAdminCustomers(),
      ]);
      setStats(statsRes);
      setOrders(ordersRes);
      setCustomers(custRes);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to fetch admin analytics.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, profile]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  // Strict RBAC guard: Customers must NEVER access admin controls
  if (!profile || profile.role !== 'admin') {
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 text-center sm:px-8">
        <div className="border border-[#B8332A]/60 bg-[#1A1918] p-10">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#B8332A]" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-[#F3EDE2]">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#B0A79A]">
            This route is restricted to GROOVE ARCHIVE administrators. Customer accounts do not have permission to view store analytics or inventory controls.
          </p>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="mt-6 bg-[#B8332A] px-6 py-3 text-xs font-semibold text-[#F3EDE2]"
          >
            Return to Storefront
          </button>
        </div>
      </main>
    );
  }

  const openNewProductForm = () => {
    setEditingId(null);
    setPTitle('');
    setPCatalog(`GA-LP-${Math.floor(100 + Math.random() * 900)}`);
    setPArtistId(artists[0]?.id || '');
    setPCategoryId(categories[0]?.id || '');
    setPFormat('vinyl');
    setPEdition('180g Pressing');
    setPYear('2025');
    setPLabel('Groove Archive Press');
    setPPrice('485000');
    setPStock('10');
    setPDescription('');
    setPTracklist('');
    setPFeatured(false);
    setPNewArrival(true);
    setPBestSeller(false);
    setShowProductForm(true);
  };

  const openEditProductForm = (prod: Product) => {
    setEditingId(prod.id);
    setPTitle(prod.title);
    setPCatalog(prod.catalog_number);
    setPArtistId(prod.artist_id);
    setPCategoryId(prod.category_id);
    setPFormat(prod.format);
    setPEdition(prod.edition);
    setPYear(prod.release_year ? String(prod.release_year) : '');
    setPLabel(prod.label);
    setPPrice(String(prod.price));
    setPStock(String(prod.stock));
    setPDescription(prod.description);
    setPTracklist((prod.tracklist ?? []).join('\n'));
    setPFeatured(prod.is_featured);
    setPNewArrival(prod.is_new_arrival);
    setPBestSeller(prod.is_best_seller);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Partial<Product> = {
        title: pTitle,
        catalog_number: pCatalog,
        artist_id: pArtistId,
        category_id: pCategoryId,
        format: pFormat,
        edition: pEdition,
        release_year: pYear ? Number(pYear) : null,
        label: pLabel,
        price: Number(pPrice),
        stock: Number(pStock),
        description: pDescription,
        tracklist: pTracklist
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean),
        is_featured: pFeatured,
        is_new_arrival: pNewArrival,
        is_best_seller: pBestSeller,
      };
      if (editingId) {
        await storeService.updateProduct(editingId, payload);
        notify('Product updated.', 'success');
      } else {
        await storeService.createProduct(payload);
        notify('Product created.', 'success');
      }
      setShowProductForm(false);
      await Promise.all([refreshAll(), loadAdminData()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed saving product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await storeService.deleteProduct(id);
      notify('Product removed.', 'info');
      await Promise.all([refreshAll(), loadAdminData()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete product.', 'error');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !imageTargetProduct) return;
    setUploadingImage(true);
    try {
      await storeService.uploadProductImage(imageTargetProduct.id, file, true);
      await refreshAll();
      notify('Artwork uploaded to storage.', 'success');
      setImageTargetProduct(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteImage = async (productId: string, imageId: string) => {
    try {
      await storeService.deleteProductImage(productId, imageId);
      await refreshAll();
      notify('Image deleted.', 'info');
      const updated = products.find((p) => p.id === productId);
      if (updated) setImageTargetProduct({ ...updated, images: (updated.images ?? []).filter((i) => i.id !== imageId) });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete image.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await storeService.createCategory({ name: newCatName, description: newCatDesc });
      setNewCatName('');
      setNewCatDesc('');
      await refreshAll();
      notify('Genre category added.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed adding category.', 'error');
    }
  };

  const handleCreateArtist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newArtistName.trim()) return;
    try {
      await storeService.createArtist({
        name: newArtistName,
        country: newArtistCountry,
        bio: newArtistBio,
      });
      setNewArtistName('');
      setNewArtistCountry('');
      setNewArtistBio('');
      await refreshAll();
      notify('Artist added.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed adding artist.', 'error');
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      const updated = await storeService.updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      await loadAdminData();
      notify(`Order ${updated.order_number} marked ${getOrderStatusLabel(status)}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update order status.', 'error');
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'products', label: `Products (${products.length})`, icon: <Disc className="h-3.5 w-3.5" /> },
    { id: 'categories', label: `Categories (${categories.length})`, icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'artists', label: `Artists (${artists.length})`, icon: <Mic2 className="h-3.5 w-3.5" /> },
    { id: 'orders', label: `Orders (${orders.length})`, icon: <Package className="h-3.5 w-3.5" /> },
    { id: 'customers', label: `Customers (${customers.length})`, icon: <Users className="h-3.5 w-3.5" /> },
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8">
      <div className="border-b border-[#F3EDE2]/10 pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
          Store Operations &amp; Inventory
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
          GROOVE ARCHIVE Admin Dashboard
        </h1>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#F3EDE2]/10 pb-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#B8332A] text-[#F3EDE2]'
                : 'border border-[#F3EDE2]/15 bg-[#1A1918] text-[#B0A79A] hover:text-[#F3EDE2]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-8 space-y-10">
          {loading || !stats ? (
            <p className="text-sm text-[#B0A79A]">Loading database metrics...</p>
          ) : (
            <>
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
                  <p className="text-xs uppercase tracking-wider text-[#B0A79A]">
                    Total Revenue
                  </p>
                  <p className="mt-3 font-mono text-2xl font-semibold text-[#F3EDE2] tabular-nums">
                    {formatIDR(stats.totalRevenue)}
                  </p>
                </div>
                <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
                  <p className="text-xs uppercase tracking-wider text-[#B0A79A]">
                    Total Products
                  </p>
                  <p className="mt-3 font-mono text-2xl font-semibold text-[#F3EDE2] tabular-nums">
                    {stats.totalProducts}
                  </p>
                </div>
                <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
                  <p className="text-xs uppercase tracking-wider text-[#B0A79A]">
                    Total Orders
                  </p>
                  <p className="mt-3 font-mono text-2xl font-semibold text-[#F3EDE2] tabular-nums">
                    {stats.totalOrders}
                  </p>
                </div>
                <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
                  <p className="text-xs uppercase tracking-wider text-[#B0A79A]">
                    Total Customers
                  </p>
                  <p className="mt-3 font-mono text-2xl font-semibold text-[#F3EDE2] tabular-nums">
                    {stats.totalCustomers}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Recent Transactions */}
                <section className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6 lg:col-span-7">
                  <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
                    Recent Transactions
                  </h2>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#F3EDE2]/10 text-[#B0A79A]">
                          <th className="py-2.5 pr-3">Order #</th>
                          <th className="py-2.5 pr-3">Customer</th>
                          <th className="py-2.5 pr-3">Status</th>
                          <th className="py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.recentTransactions.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-[#B0A79A]">
                              No transactions recorded yet.
                            </td>
                          </tr>
                        ) : (
                          stats.recentTransactions.map((tx) => (
                            <tr key={tx.id} className="border-b border-[#F3EDE2]/5">
                              <td className="py-3 pr-3 font-mono text-[#F3EDE2]">
                                {tx.order_number}
                              </td>
                              <td className="py-3 pr-3 text-[#B0A79A]">{tx.customer_name}</td>
                              <td className="py-3 pr-3 text-[#F3EDE2]">
                                {getOrderStatusLabel(tx.status)}
                              </td>
                              <td className="py-3 text-right font-mono text-[#F3EDE2] tabular-nums">
                                {formatIDR(tx.total_amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Low Stock Notifications */}
                <section className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6 lg:col-span-5">
                  <div className="flex items-center gap-2 text-[#B8332A]">
                    <AlertTriangle className="h-4 w-4" />
                    <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
                      Low Stock Notifications
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-[#B0A79A]">
                    Releases with 5 or fewer copies remaining.
                  </p>
                  <ul className="mt-4 space-y-3">
                    {stats.lowStockProducts.length === 0 ? (
                      <li className="text-sm text-[#B0A79A]">
                        All active releases have healthy stock levels.
                      </li>
                    ) : (
                      stats.lowStockProducts.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between border-b border-[#F3EDE2]/10 pb-3 text-xs"
                        >
                          <div>
                            <p className="font-medium text-[#F3EDE2]">{p.title}</p>
                            <p className="text-[#B0A79A]">{p.catalog_number}</p>
                          </div>
                          <span className="font-mono font-semibold text-[#CD3D33] tabular-nums">
                            {p.stock} left
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: PRODUCTS + IMAGE STORAGE */}
      {tab === 'products' && (
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
              Inventory &amp; Supabase Storage Artwork
            </h2>
            <button
              type="button"
              onClick={openNewProductForm}
              className="inline-flex items-center gap-2 bg-[#B8332A] px-4 py-2.5 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="border border-[#B8332A]/60 bg-[#1A1918] p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-medium text-[#F3EDE2]">
                {editingId ? 'Edit Product' : 'New Archive Release'}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="p-title" className="block text-xs text-[#B0A79A]">
                    Title
                  </label>
                  <input
                    id="p-title"
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  />
                </div>
                <div>
                  <label htmlFor="p-catno" className="block text-xs text-[#B0A79A]">
                    Catalog Number
                  </label>
                  <input
                    id="p-catno"
                    required
                    value={pCatalog}
                    onChange={(e) => setPCatalog(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  />
                </div>
                <div>
                  <label htmlFor="p-artist" className="block text-xs text-[#B0A79A]">
                    Artist
                  </label>
                  <select
                    id="p-artist"
                    value={pArtistId}
                    onChange={(e) => setPArtistId(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  >
                    {artists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="p-category" className="block text-xs text-[#B0A79A]">
                    Genre / Category
                  </label>
                  <select
                    id="p-category"
                    value={pCategoryId}
                    onChange={(e) => setPCategoryId(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="p-format" className="block text-xs text-[#B0A79A]">
                    Format
                  </label>
                  <select
                    id="p-format"
                    value={pFormat}
                    onChange={(e) => setPFormat(e.target.value as ProductFormat)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  >
                    <option value="vinyl">Vinyl LP</option>
                    <option value="cd">Compact Disc</option>
                    <option value="cassette">Cassette Tape</option>
                    <option value="merch">Merchandise</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="p-edition" className="block text-xs text-[#B0A79A]">
                    Edition
                  </label>
                  <input
                    id="p-edition"
                    value={pEdition}
                    onChange={(e) => setPEdition(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  />
                </div>
                <div>
                  <label htmlFor="p-price" className="block text-xs text-[#B0A79A]">
                    Price (IDR)
                  </label>
                  <input
                    id="p-price"
                    type="number"
                    min={0}
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  />
                </div>
                <div>
                  <label htmlFor="p-stock" className="block text-xs text-[#B0A79A]">
                    Stock Quantity
                  </label>
                  <input
                    id="p-stock"
                    type="number"
                    min={0}
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  />
                </div>
                <div>
                  <label htmlFor="p-year" className="block text-xs text-[#B0A79A]">
                    Release Year
                  </label>
                  <input
                    id="p-year"
                    type="number"
                    value={pYear}
                    onChange={(e) => setPYear(e.target.value)}
                    className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="p-desc" className="block text-xs text-[#B0A79A]">
                  Editorial Notes / Description
                </label>
                <textarea
                  id="p-desc"
                  rows={2}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                />
              </div>

              <div>
                <label htmlFor="p-tracks" className="block text-xs text-[#B0A79A]">
                  Tracklist (one track per line)
                </label>
                <textarea
                  id="p-tracks"
                  rows={3}
                  value={pTracklist}
                  onChange={(e) => setPTracklist(e.target.value)}
                  className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 font-mono text-xs text-[#F3EDE2]"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-xs text-[#F3EDE2]">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={pFeatured}
                    onChange={(e) => setPFeatured(e.target.checked)}
                  />
                  <span>Featured Vinyl</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={pNewArrival}
                    onChange={(e) => setPNewArrival(e.target.checked)}
                  />
                  <span>New Arrival</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={pBestSeller}
                    onChange={(e) => setPBestSeller(e.target.checked)}
                  />
                  <span>Best Seller</span>
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2]"
                >
                  {editingId ? 'Save Product' : 'Create Product'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="border border-[#F3EDE2]/20 px-5 py-2.5 text-xs text-[#B0A79A]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Image Storage Modal Panel */}
          {imageTargetProduct && (
            <div className="border border-[#B8332A]/60 bg-[#1A1918] p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-medium text-[#F3EDE2]">
                    Manage Artwork: {imageTargetProduct.title}
                  </h3>
                  <p className="text-xs text-[#B0A79A]">
                    Uploads to Supabase Storage bucket <span className="font-mono">product-images</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImageTargetProduct(null)}
                  className="border border-[#F3EDE2]/20 px-3 py-1.5 text-xs text-[#B0A79A]"
                >
                  Close
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 bg-[#B8332A] px-4 py-2 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]">
                  <ImagePlus className="h-4 w-4" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Product Image (JPEG/PNG/WebP)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingImage}
                    onChange={(e) => void handleImageUpload(e)}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {(imageTargetProduct.images ?? []).map((img) => (
                  <div key={img.id} className="border border-[#F3EDE2]/15 bg-[#121211] p-2">
                    <img
                      src={img.image_url}
                      alt={img.alt_text}
                      referrerPolicy="no-referrer"
                      className="aspect-square w-full object-cover"
                    />
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="text-[#B0A79A]">
                        {img.is_primary ? 'Primary' : 'Gallery'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleDeleteImage(imageTargetProduct.id, img.id)
                        }
                        aria-label={`Delete image ${img.alt_text}`}
                        className="text-[#CD3D33] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Products Table */}
          <div className="overflow-x-auto border border-[#F3EDE2]/10 bg-[#1A1918]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F3EDE2]/10 text-[#B0A79A]">
                  <th className="p-4">Catalog</th>
                  <th className="p-4">Release</th>
                  <th className="p-4">Format</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((prod) => (
                  <tr key={prod.id} className="border-b border-[#F3EDE2]/5">
                    <td className="p-4 font-mono text-[#B0A79A]">{prod.catalog_number}</td>
                    <td className="p-4">
                      <p className="font-medium text-[#F3EDE2]">{prod.title}</p>
                      <p className="text-[#B0A79A]">{prod.artist?.name}</p>
                    </td>
                    <td className="p-4 text-[#B0A79A]">{formatMediaLabel(prod.format)}</td>
                    <td className="p-4 font-mono text-[#F3EDE2] tabular-nums">
                      {formatIDR(prod.price)}
                    </td>
                    <td className="p-4 font-mono tabular-nums">
                      <span className={prod.stock <= 5 ? 'text-[#CD3D33]' : 'text-[#F3EDE2]'}>
                        {prod.stock}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setImageTargetProduct(prod)}
                          className="border border-[#F3EDE2]/15 px-2.5 py-1.5 text-[11px] text-[#F3EDE2] hover:border-[#B8332A]"
                        >
                          Images ({prod.images?.length ?? 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProductForm(prod)}
                          className="border border-[#F3EDE2]/15 px-2.5 py-1.5 text-[11px] text-[#F3EDE2] hover:border-[#B8332A]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(prod.id)}
                          aria-label={`Delete ${prod.title}`}
                          className="border border-[#F3EDE2]/15 p-1.5 text-[#B0A79A] hover:text-[#CD3D33]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORIES */}
      {tab === 'categories' && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreateCategory}
            className="space-y-4 border border-[#F3EDE2]/10 bg-[#1A1918] p-6 lg:col-span-4 self-start"
          >
            <h2 className="font-display text-lg font-medium text-[#F3EDE2]">
              Add Music Genre
            </h2>
            <div>
              <label htmlFor="cat-name" className="block text-xs text-[#B0A79A]">
                Genre Name
              </label>
              <input
                id="cat-name"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Ambient & Electronic"
                className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
              />
            </div>
            <div>
              <label htmlFor="cat-desc" className="block text-xs text-[#B0A79A]">
                Description
              </label>
              <textarea
                id="cat-desc"
                rows={2}
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#B8332A] py-2.5 text-xs font-semibold text-[#F3EDE2]"
            >
              Add Category
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between border border-[#F3EDE2]/10 bg-[#1A1918] p-4"
              >
                <div>
                  <p className="font-medium text-[#F3EDE2]">{cat.name}</p>
                  <p className="text-xs text-[#B0A79A]">{cat.description}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await storeService.deleteCategory(cat.id);
                      await refreshAll();
                      notify('Category deleted.', 'info');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Cannot delete category in use.', 'error');
                    }
                  }}
                  aria-label={`Delete category ${cat.name}`}
                  className="border border-[#F3EDE2]/15 p-2 text-[#B0A79A] hover:text-[#CD3D33]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ARTISTS */}
      {tab === 'artists' && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreateArtist}
            className="space-y-4 border border-[#F3EDE2]/10 bg-[#1A1918] p-6 lg:col-span-4 self-start"
          >
            <h2 className="font-display text-lg font-medium text-[#F3EDE2]">
              Add Artist
            </h2>
            <div>
              <label htmlFor="art-name" className="block text-xs text-[#B0A79A]">
                Artist Name
              </label>
              <input
                id="art-name"
                required
                value={newArtistName}
                onChange={(e) => setNewArtistName(e.target.value)}
                placeholder="Ryuichi Sakamoto"
                className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
              />
            </div>
            <div>
              <label htmlFor="art-country" className="block text-xs text-[#B0A79A]">
                Country
              </label>
              <input
                id="art-country"
                value={newArtistCountry}
                onChange={(e) => setNewArtistCountry(e.target.value)}
                placeholder="Japan"
                className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
              />
            </div>
            <div>
              <label htmlFor="art-bio" className="block text-xs text-[#B0A79A]">
                Bio
              </label>
              <textarea
                id="art-bio"
                rows={2}
                value={newArtistBio}
                onChange={(e) => setNewArtistBio(e.target.value)}
                className="mt-1 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#B8332A] py-2.5 text-xs font-semibold text-[#F3EDE2]"
            >
              Add Artist
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {artists.map((art) => (
              <div
                key={art.id}
                className="flex items-center justify-between border border-[#F3EDE2]/10 bg-[#1A1918] p-4"
              >
                <div>
                  <p className="font-medium text-[#F3EDE2]">
                    {art.name}{' '}
                    {art.country && (
                      <span className="text-xs text-[#B0A79A]">· {art.country}</span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[#B0A79A]">{art.bio}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await storeService.deleteArtist(art.id);
                      await refreshAll();
                      notify('Artist removed.', 'info');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Cannot delete artist with products.', 'error');
                    }
                  }}
                  aria-label={`Delete artist ${art.name}`}
                  className="border border-[#F3EDE2]/15 p-2 text-[#B0A79A] hover:text-[#CD3D33]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: ORDERS */}
      {tab === 'orders' && (
        <div className="mt-8 overflow-x-auto border border-[#F3EDE2]/10 bg-[#1A1918]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#F3EDE2]/10 text-[#B0A79A]">
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Total</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-[#F3EDE2]/5">
                  <td className="p-4 font-mono text-[#F3EDE2]">{order.order_number}</td>
                  <td className="p-4">
                    <p className="text-[#F3EDE2]">{order.customer_name}</p>
                    <p className="text-[#B0A79A]">{order.shipping_city}</p>
                  </td>
                  <td className="p-4 text-[#B0A79A]">
                    {order.payment_method === 'bank_transfer' ? 'Bank Transfer' : 'COD'}
                  </td>
                  <td className="p-4 font-mono text-[#F3EDE2] tabular-nums">
                    {formatIDR(order.total_amount)}
                  </td>
                  <td className="p-4">
                    <label htmlFor={`order-status-${order.id}`} className="sr-only">
                      Order status for {order.order_number}
                    </label>
                    <select
                      id={`order-status-${order.id}`}
                      value={order.status}
                      onChange={(e) =>
                        void handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                      }
                      className="border border-[#F3EDE2]/15 bg-[#121211] px-2.5 py-1.5 text-xs text-[#F3EDE2]"
                    >
                      <option value="pending">Order Confirmed</option>
                      <option value="awaiting_payment">Awaiting Bank Transfer</option>
                      <option value="paid">Payment Verified</option>
                      <option value="processing">Packing Archive</option>
                      <option value="shipped">In Transit</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 6: CUSTOMERS */}
      {tab === 'customers' && (
        <div className="mt-8 overflow-x-auto border border-[#F3EDE2]/10 bg-[#1A1918]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#F3EDE2]/10 text-[#B0A79A]">
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">City</th>
                <th className="p-4">Role</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((cust) => (
                <tr key={cust.id} className="border-b border-[#F3EDE2]/5">
                  <td className="p-4 font-medium text-[#F3EDE2]">{cust.full_name}</td>
                  <td className="p-4 text-[#B0A79A]">{cust.email}</td>
                  <td className="p-4 text-[#B0A79A]">{cust.city || '—'}</td>
                  <td className="p-4">
                    <label htmlFor={`cust-role-${cust.id}`} className="sr-only">
                      Role for {cust.email}
                    </label>
                    <select
                      id={`cust-role-${cust.id}`}
                      value={cust.role}
                      onChange={async (e) => {
                        const role = e.target.value as 'customer' | 'admin';
                        await storeService.updateCustomerRole(cust.id, role);
                        await loadAdminData();
                        notify('User role updated.', 'success');
                      }}
                      className="border border-[#F3EDE2]/15 bg-[#121211] px-2.5 py-1.5 text-xs text-[#F3EDE2]"
                    >
                      <option value="customer">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
