import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  calculateCartTotals,
  generateOrderNumber,
  slugify,
  validateCheckoutForm,
} from '../lib/domain.ts';
import {
  getServerSupabaseEnv,
  getSupabaseAdmin,
  isServerSupabaseConfigured,
  requireSupabaseAdmin,
  requireSupabaseAuth,
  type AuthenticatedRequest,
} from './supabaseAdmin.ts';

const STORAGE_BUCKET = 'product-images';

async function resolveMigrationsDir(): Promise<string> {
  const candidates = [path.resolve(process.cwd(), 'supabase', 'migrations')];

  try {
    if (typeof import.meta?.url === 'string' && import.meta.url) {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      candidates.push(
        path.resolve(currentDir, '..', '..', 'supabase', 'migrations'),
        path.resolve(currentDir, 'supabase', 'migrations'),
      );
    }
  } catch {
    // Ignore import.meta.url issues in bundled/CJS runtimes
  }

  for (const dir of candidates) {
    try {
      await fs.access(path.join(dir, '001_initial_schema.sql'));
      return dir;
    } catch {
      // try next candidate
    }
  }

  return candidates[0];
}

export function createApiApp(): Express {
  const app = express();

  app.set('trust proxy', true);
  app.use(express.json({ limit: '10mb' }));

  // ---------------------------------------------------------------------------
  // Health & Configuration Status
  // ---------------------------------------------------------------------------
  app.get('/api/health', async (req, res) => {
    const serverReady = isServerSupabaseConfigured();
    if (req.query['probe'] === '1') {
      const env = getServerSupabaseEnv();
      const admin = getSupabaseAdmin();
      if (!admin) {
        res.status(200).json({
          ok: false,
          connected: false,
          error:
            'Server Supabase credentials (VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured.',
        });
        return;
      }
      try {
        const looksLikePublishableInSecretSlot =
          env.serviceRoleKey.startsWith('sb_publishable_') ||
          env.serviceRoleKey === env.anonKey;

        const [catRes, profRes, prodRes, ordRes, oiRes, cartRes, authRes] = await Promise.all([
          admin.from('categories').select('id').limit(1),
          admin.from('profiles').select('id').limit(1),
          admin.from('products').select('id').limit(1),
          admin.from('orders').select('id').limit(1),
          admin.from('order_items').select('id').limit(1),
          admin.from('cart_items').select('id').limit(1),
          admin.auth.admin.listUsers({ page: 1, perPage: 1 }),
        ]);

        const authAdminOk = !authRes.error;
        const categoriesOk = !catRes.error;
        const profilesOk = !profRes.error;
        const productsOk = !prodRes.error;
        const ordersOk = !ordRes.error;
        const orderItemsOk = !oiRes.error;
        const cartItemsOk = !cartRes.error;

        if (looksLikePublishableInSecretSlot || !authAdminOk) {
          res.status(200).json({
            ok: false,
            connected: false,
            authAdminOk,
            categoriesOk,
            profilesOk,
            productsOk,
            ordersOk,
            orderItemsOk,
            cartItemsOk,
            error: looksLikePublishableInSecretSlot
              ? 'SUPABASE_SERVICE_ROLE_KEY appears to be set to a Publishable/Anon key instead of the Supabase Secret key (sb_secret_... / service_role).'
              : `Auth admin check failed: ${authRes.error?.message || 'Invalid SUPABASE_SERVICE_ROLE_KEY.'}`,
          });
          return;
        }

        if (
          catRes.error ||
          profRes.error ||
          prodRes.error ||
          ordRes.error ||
          oiRes.error ||
          cartRes.error
        ) {
          const errMsg =
            catRes.error?.message ||
            profRes.error?.message ||
            prodRes.error?.message ||
            ordRes.error?.message ||
            oiRes.error?.message ||
            cartRes.error?.message ||
            'Schema check failed';
          res.status(200).json({
            ok: false,
            connected: false,
            authAdminOk,
            categoriesOk,
            profilesOk,
            productsOk,
            ordersOk,
            orderItemsOk,
            cartItemsOk,
            error: `Database reachable, schema check returned: ${errMsg}`,
          });
          return;
        }

        res.json({
          ok: true,
          connected: true,
          authAdminOk: true,
          categoriesOk: true,
          profilesOk: true,
          productsOk: true,
          ordersOk: true,
          orderItemsOk: true,
          cartItemsOk: true,
          service: 'groove-archive',
        });
        return;
      } catch (err) {
        res.status(200).json({
          ok: false,
          connected: false,
          error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
        });
        return;
      }
    }

    res.json({
      ok: true,
      service: 'groove-archive',
      supabaseServerConfigured: serverReady,
    });
  });

  app.get('/api/config-status', (_req, res) => {
    try {
      const env = getServerSupabaseEnv();

      // Strictly expose ONLY public client keys (VITE_SUPABASE_URL + Publishable Key)
      // NEVER return SUPABASE_SERVICE_ROLE_KEY or ADMIN_BOOTSTRAP_EMAIL values.
      res.json({
        supabaseClientConfigured: env.hasUrl && env.hasAnonKey,
        supabaseServerConfigured: env.hasUrl && env.hasServiceRoleKey,
        adminBootstrapConfigured: env.hasAdminBootstrapEmail,
        envStatus: {
          VITE_SUPABASE_URL: env.hasUrl,
          VITE_SUPABASE_ANON_KEY: env.hasAnonKey,
          SUPABASE_SERVICE_ROLE_KEY: env.hasServiceRoleKey,
          ADMIN_BOOTSTRAP_EMAIL: env.hasAdminBootstrapEmail,
        },
        publicConfig:
          env.hasUrl && env.hasAnonKey ? { url: env.url, anonKey: env.anonKey } : null,
        storageBucket: STORAGE_BUCKET,
      });
    } catch (err) {
      console.error('Failed to read config status:', err);
      res.status(500).json({ error: 'Unable to evaluate server configuration status.' });
    }
  });

  // Sync authenticated profile & apply ADMIN_BOOTSTRAP_EMAIL elevation if matched
  app.post('/api/auth/sync-profile', requireSupabaseAuth, (req: AuthenticatedRequest, res) => {
    res.json({ profile: req.authUser?.profile ?? null });
  });

  // Serve SQL migration files so beginners can view & copy them from the Setup Guide
  app.get('/api/setup/sql', async (_req, res) => {
    try {
      const migrationsDir = await resolveMigrationsDir();
      const [schemaSql, rlsSql, seedSql] = await Promise.all([
        fs.readFile(path.join(migrationsDir, '001_initial_schema.sql'), 'utf-8'),
        fs.readFile(path.join(migrationsDir, '002_rls_policies.sql'), 'utf-8'),
        fs.readFile(path.join(migrationsDir, '003_seed_data.sql'), 'utf-8'),
      ]);
      res.json({ schemaSql, rlsSql, seedSql });
    } catch (err) {
      console.error('Failed to read SQL migration files:', err);
      res.status(500).json({ error: 'Unable to load SQL migration scripts.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Checkout & Authenticated Customer Orders Routes
  // ---------------------------------------------------------------------------
  app.post('/api/checkout', requireSupabaseAuth, async (req: AuthenticatedRequest, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin || !req.authUser) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }

    try {
      const {
        customerName,
        customerPhone,
        shippingAddress,
        shippingCity,
        postalCode,
        paymentMethod,
        notes = '',
        items,
      } = req.body ?? {};

      const validation = validateCheckoutForm({
        customerName,
        customerPhone,
        shippingAddress,
        shippingCity,
        postalCode,
        paymentMethod,
      });

      if (!validation.valid) {
        res.status(400).json({
          error: 'Please check your shipping and payment details.',
          fieldErrors: validation.fieldErrors,
        });
        return;
      }

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Your cart is empty.' });
        return;
      }

      // Deduplicate items by product_id and validate positive integer quantities
      const qtyByProductId = new Map<string, number>();
      for (const rawItem of items as Array<{ product_id?: unknown; quantity?: unknown }>) {
        const productId = String(rawItem?.product_id || '').trim();
        const qty = Math.floor(Number(rawItem?.quantity));
        if (!productId || !Number.isFinite(qty) || qty <= 0) {
          res.status(400).json({ error: 'Invalid product or quantity in cart.' });
          return;
        }
        qtyByProductId.set(productId, (qtyByProductId.get(productId) ?? 0) + qty);
      }

      const sanitizedItems = Array.from(qtyByProductId.entries()).map(([product_id, quantity]) => ({
        product_id,
        quantity,
      }));

      const orderNumber = generateOrderNumber(new Date());
      let createdOrderId: string | null = null;

      const { data: rpcOrderData, error: rpcError } = await supabaseAdmin.rpc(
        'create_order_atomic',
        {
          p_user_id: req.authUser.id,
          p_order_number: orderNumber,
          p_customer_name: String(customerName).trim(),
          p_customer_phone: String(customerPhone).trim(),
          p_shipping_address: String(shippingAddress).trim(),
          p_shipping_city: String(shippingCity).trim(),
          p_postal_code: String(postalCode).trim(),
          p_payment_method: paymentMethod,
          p_notes: String(notes || '').trim(),
          p_items: sanitizedItems,
        },
      );

      if (rpcOrderData && !rpcError) {
        createdOrderId = String((rpcOrderData as { id: string }).id);
      } else {
        const rpcMissing =
          rpcError?.code === 'PGRST202' ||
          rpcError?.code === '42883' ||
          /create_order_atomic|could not find the function/i.test(rpcError?.message || '');

        if (!rpcMissing) {
          res.status(400).json({
            error: rpcError?.message || 'Unable to complete order due to stock or validation error.',
          });
          return;
        }

        // Safe server-side transactional fallback if create_order_atomic RPC is not installed yet
        const productIds = sanitizedItems.map((i) => i.product_id);
        const { data: dbProducts, error: prodErr } = await supabaseAdmin
          .from('products')
          .select('id, title, format, price, stock, is_active')
          .in('id', productIds);

        if (prodErr || !dbProducts || dbProducts.length !== productIds.length) {
          res.status(400).json({
            error: prodErr?.message || 'One or more products in your cart could not be found.',
          });
          return;
        }

        const prodMap = new Map(dbProducts.map((p) => [p.id, p]));
        const lineSpecs: Array<{
          product_id: string;
          product_title: string;
          product_format: string;
          unit_price: number;
          quantity: number;
          line_total: number;
          prev_stock: number;
        }> = [];

        for (const item of sanitizedItems) {
          const prod = prodMap.get(item.product_id);
          if (!prod || !prod.is_active) {
            res.status(400).json({ error: 'Product not found or unavailable.' });
            return;
          }
          if (prod.stock < item.quantity) {
            res.status(400).json({
              error: `Insufficient stock for "${prod.title}". Available: ${prod.stock}, requested: ${item.quantity}.`,
            });
            return;
          }
          const unitPrice = Math.round(Number(prod.price));
          lineSpecs.push({
            product_id: prod.id,
            product_title: prod.title,
            product_format: prod.format,
            unit_price: unitPrice,
            quantity: item.quantity,
            line_total: unitPrice * item.quantity,
            prev_stock: Number(prod.stock),
          });
        }

        const totals = calculateCartTotals(
          lineSpecs.map((l) => ({ price: l.unit_price, quantity: l.quantity })),
        );
        const status = paymentMethod === 'bank_transfer' ? 'awaiting_payment' : 'pending';

        const { data: insertedOrder, error: orderInsertErr } = await supabaseAdmin
          .from('orders')
          .insert({
            order_number: orderNumber,
            user_id: req.authUser.id,
            customer_name: String(customerName).trim(),
            customer_phone: String(customerPhone).trim(),
            shipping_address: String(shippingAddress).trim(),
            shipping_city: String(shippingCity).trim(),
            postal_code: String(postalCode).trim(),
            payment_method: paymentMethod,
            status,
            subtotal: totals.subtotal,
            shipping_cost: totals.shippingCost,
            total_amount: totals.total,
            notes: String(notes || '').trim(),
          })
          .select('*')
          .single();

        if (orderInsertErr || !insertedOrder) {
          res.status(400).json({
            error: orderInsertErr?.message || 'Failed to save order in database.',
          });
          return;
        }

        const { error: itemsInsertErr } = await supabaseAdmin.from('order_items').insert(
          lineSpecs.map((l) => ({
            order_id: insertedOrder.id,
            product_id: l.product_id,
            product_title: l.product_title,
            product_format: l.product_format,
            unit_price: l.unit_price,
            quantity: l.quantity,
            line_total: l.line_total,
          })),
        );

        if (itemsInsertErr) {
          await supabaseAdmin.from('orders').delete().eq('id', insertedOrder.id);
          res.status(400).json({
            error: itemsInsertErr.message || 'Failed to save order items in database.',
          });
          return;
        }

        const decremented: Array<{ product_id: string; quantity: number }> = [];
        for (const l of lineSpecs) {
          const { data: updatedProd, error: stockErr } = await supabaseAdmin
            .from('products')
            .update({ stock: l.prev_stock - l.quantity })
            .eq('id', l.product_id)
            .gte('stock', l.quantity)
            .select('id')
            .maybeSingle();

          if (stockErr || !updatedProd) {
            for (const done of decremented) {
              const orig = prodMap.get(done.product_id);
              if (orig) {
                await supabaseAdmin
                  .from('products')
                  .update({ stock: orig.stock })
                  .eq('id', done.product_id);
              }
            }
            await supabaseAdmin.from('orders').delete().eq('id', insertedOrder.id);
            res.status(409).json({
              error: `Stock changed while placing order for "${l.product_title}". Please review your cart and try again.`,
            });
            return;
          }
          decremented.push({ product_id: l.product_id, quantity: l.quantity });
        }

        createdOrderId = String(insertedOrder.id);
      }

      if (!createdOrderId) {
        res.status(500).json({ error: 'Order record was not persisted.' });
        return;
      }

      // Verify order + order_items exist in database before clearing cart and returning success
      const { data: verifiedOrder, error: verifyErr } = await supabaseAdmin
        .from('orders')
        .select(
          '*, items:order_items(*, product:products(id, slug, catalog_number, images:product_images(*)))',
        )
        .eq('id', createdOrderId)
        .eq('user_id', req.authUser.id)
        .single();

      if (
        verifyErr ||
        !verifiedOrder ||
        !Array.isArray(verifiedOrder.items) ||
        verifiedOrder.items.length === 0
      ) {
        res.status(500).json({
          error: verifyErr?.message || 'Order verification failed after saving transaction.',
        });
        return;
      }

      // Clear user's cart strictly after transaction persistence is confirmed
      const { error: clearCartErr } = await supabaseAdmin
        .from('cart_items')
        .delete()
        .eq('user_id', req.authUser.id);

      if (clearCartErr) {
        console.error('Failed clearing cart_items after checkout:', clearCartErr);
      }

      res.status(201).json({ order: verifiedOrder });
    } catch (err) {
      console.error('Checkout failure:', err);
      res.status(500).json({ error: 'Checkout failed on the server. Please try again.' });
    }
  });

  app.get('/api/orders', requireSupabaseAuth, async (req: AuthenticatedRequest, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin || !req.authUser) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const { data, error } = await supabaseAdmin
        .from('orders')
        .select(
          '*, items:order_items(*, product:products(id, slug, catalog_number, images:product_images(*)))',
        )
        .eq('user_id', req.authUser.id)
        .order('created_at', { ascending: false });

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ orders: data ?? [] });
    } catch (err) {
      console.error('Fetch customer orders error:', err);
      res.status(500).json({ error: 'Failed to load order history.' });
    }
  });

  app.get('/api/orders/:id', requireSupabaseAuth, async (req: AuthenticatedRequest, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin || !req.authUser) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const { data, error } = await supabaseAdmin
        .from('orders')
        .select(
          '*, items:order_items(*, product:products(id, slug, catalog_number, images:product_images(*)))',
        )
        .eq('id', req.params.id)
        .eq('user_id', req.authUser.id)
        .maybeSingle();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (!data) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order: data });
    } catch (err) {
      console.error('Fetch customer order detail error:', err);
      res.status(500).json({ error: 'Failed to load order details.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Dashboard Routes (Strictly Protected by role === 'admin')
  // ---------------------------------------------------------------------------
  app.get('/api/admin/stats', requireSupabaseAdmin, async (_req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const [
        { data: ordersData, error: ordersErr },
        { count: totalProducts, error: prodErr },
        { count: totalCustomers, error: custErr },
        { data: lowStockData, error: lowErr },
      ] = await Promise.all([
        supabaseAdmin
          .from('orders')
          .select('*, items:order_items(*)')
          .order('created_at', { ascending: false }),
        supabaseAdmin.from('products').select('*', { count: 'exact', head: true }),
        supabaseAdmin
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .eq('role', 'customer'),
        supabaseAdmin
          .from('products')
          .select('*, artist:artists(*), category:categories(*), images:product_images(*)')
          .lte('stock', 5)
          .eq('is_active', true)
          .order('stock', { ascending: true }),
      ]);

      if (ordersErr || prodErr || custErr || lowErr) {
        throw ordersErr || prodErr || custErr || lowErr;
      }

      const orders = ordersData ?? [];
      const totalRevenue = orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);

      res.json({
        totalRevenue,
        totalProducts: totalProducts ?? 0,
        totalOrders: orders.length,
        totalCustomers: totalCustomers ?? 0,
        recentTransactions: orders.slice(0, 8),
        lowStockProducts: lowStockData ?? [],
      });
    } catch (err) {
      console.error('Admin stats query failed:', err);
      res.status(500).json({ error: 'Failed to load admin statistics.' });
    }
  });

  // Products CRUD
  app.post('/api/admin/products', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const body = req.body ?? {};
      const title = String(body.title || '').trim();
      if (!title) {
        res.status(400).json({ error: 'Product title is required.' });
        return;
      }

      const payload = {
        title,
        slug: body.slug
          ? slugify(String(body.slug))
          : `${slugify(title)}-${Date.now().toString().slice(-4)}`,
        catalog_number: String(body.catalog_number || `GA-${Date.now().toString().slice(-5)}`).trim(),
        artist_id: body.artist_id,
        category_id: body.category_id,
        format: body.format,
        edition: String(body.edition || 'Standard Pressing').trim(),
        release_year: body.release_year ? Number(body.release_year) : null,
        label: String(body.label || '').trim(),
        price: Math.max(0, Math.round(Number(body.price || 0))),
        stock: Math.max(0, Math.floor(Number(body.stock || 0))),
        description: String(body.description || '').trim(),
        tracklist: Array.isArray(body.tracklist) ? body.tracklist : [],
        is_featured: Boolean(body.is_featured),
        is_new_arrival: Boolean(body.is_new_arrival),
        is_best_seller: Boolean(body.is_best_seller),
        is_active: body.is_active !== false,
      };

      const { data, error } = await supabaseAdmin
        .from('products')
        .insert(payload)
        .select('*, artist:artists(*), category:categories(*), images:product_images(*)')
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      res.status(201).json({ product: data });
    } catch (err) {
      console.error('Create product error:', err);
      res.status(500).json({ error: 'Failed to create product.' });
    }
  });

  app.put('/api/admin/products/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const { id } = req.params;
      const body = req.body ?? {};
      const updates = {
        title: String(body.title || '').trim(),
        slug: body.slug ? slugify(String(body.slug)) : undefined,
        catalog_number: body.catalog_number ? String(body.catalog_number).trim() : undefined,
        artist_id: body.artist_id,
        category_id: body.category_id,
        format: body.format,
        edition: String(body.edition || '').trim(),
        release_year: body.release_year ? Number(body.release_year) : null,
        label: String(body.label || '').trim(),
        price: Math.max(0, Math.round(Number(body.price || 0))),
        stock: Math.max(0, Math.floor(Number(body.stock || 0))),
        description: String(body.description || '').trim(),
        tracklist: Array.isArray(body.tracklist) ? body.tracklist : [],
        is_featured: Boolean(body.is_featured),
        is_new_arrival: Boolean(body.is_new_arrival),
        is_best_seller: Boolean(body.is_best_seller),
        is_active: body.is_active !== false,
      };

      const { data, error } = await supabaseAdmin
        .from('products')
        .update(updates)
        .eq('id', id)
        .select('*, artist:artists(*), category:categories(*), images:product_images(*)')
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      res.json({ product: data });
    } catch (err) {
      console.error('Update product error:', err);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const { id } = req.params;
      const { error } = await supabaseAdmin.from('products').delete().eq('id', id);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      console.error('Delete product error:', err);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  // Categories CRUD
  app.post('/api/admin/categories', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const { data, error } = await supabaseAdmin
      .from('categories')
      .insert({
        name,
        slug: req.body?.slug ? slugify(String(req.body.slug)) : slugify(name),
        description: String(req.body?.description || '').trim(),
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ category: data });
  });

  app.put('/api/admin/categories/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const { data, error } = await supabaseAdmin
      .from('categories')
      .update({
        name,
        slug: req.body?.slug ? slugify(String(req.body.slug)) : slugify(name),
        description: String(req.body?.description || '').trim(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ category: data });
  });

  app.delete('/api/admin/categories/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const { error } = await supabaseAdmin.from('categories').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ deleted: true });
  });

  // Artists CRUD
  app.post('/api/admin/artists', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Artist name is required.' });
      return;
    }
    const { data, error } = await supabaseAdmin
      .from('artists')
      .insert({
        name,
        slug: req.body?.slug ? slugify(String(req.body.slug)) : slugify(name),
        country: String(req.body?.country || '').trim(),
        bio: String(req.body?.bio || '').trim(),
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ artist: data });
  });

  app.put('/api/admin/artists/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const { data, error } = await supabaseAdmin
      .from('artists')
      .update({
        name,
        slug: req.body?.slug ? slugify(String(req.body.slug)) : slugify(name),
        country: String(req.body?.country || '').trim(),
        bio: String(req.body?.bio || '').trim(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ artist: data });
  });

  app.delete('/api/admin/artists/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const { error } = await supabaseAdmin.from('artists').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ deleted: true });
  });

  // Orders Management
  app.get('/api/admin/orders', requireSupabaseAdmin, async (_req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('*, items:order_items(*)')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ orders: data ?? [] });
  });

  app.patch('/api/admin/orders/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const status = String(req.body?.status || '').trim();
    const { data, error } = await supabaseAdmin
      .from('orders')
      .update({ status })
      .eq('id', req.params.id)
      .select('*, items:order_items(*)')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ order: data });
  });

  // Customers Management
  app.get('/api/admin/customers', requireSupabaseAdmin, async (_req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ customers: data ?? [] });
  });

  app.patch('/api/admin/customers/:id', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    const role = req.body?.role === 'admin' ? 'admin' : 'customer';
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ role })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ customer: data });
  });

  // Supabase Storage Product Image Upload & Delete (Phase 9)
  app.post('/api/admin/storage/upload', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const { productId, fileName, contentType, base64Data, altText, isPrimary } = req.body ?? {};
      if (!productId || !fileName || !base64Data) {
        res.status(400).json({ error: 'productId, fileName, and base64Data are required.' });
        return;
      }

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(String(contentType))) {
        res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are permitted.' });
        return;
      }

      const safeFileName = path.basename(String(fileName)).replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `products/${String(productId).replace(/[^a-zA-Z0-9-]/g, '')}/${Date.now()}-${safeFileName}`;
      const buffer = Buffer.from(String(base64Data), 'base64');

      if (buffer.byteLength > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Image size must not exceed 5 MB.' });
        return;
      }

      const { error: uploadErr } = await supabaseAdmin.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buffer, {
          contentType: String(contentType),
          upsert: false,
        });

      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message });
        return;
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      if (isPrimary) {
        await supabaseAdmin
          .from('product_images')
          .update({ is_primary: false })
          .eq('product_id', productId);
      }

      const { data: imageRecord, error: dbErr } = await supabaseAdmin
        .from('product_images')
        .insert({
          product_id: productId,
          image_url: publicUrlData.publicUrl,
          storage_path: storagePath,
          alt_text: String(altText || safeFileName),
          is_primary: Boolean(isPrimary),
          sort_order: 0,
        })
        .select('*')
        .single();

      if (dbErr) {
        res.status(400).json({ error: dbErr.message });
        return;
      }

      res.status(201).json({ image: imageRecord });
    } catch (err) {
      console.error('Storage upload error:', err);
      res.status(500).json({ error: 'Failed to upload image to Supabase Storage.' });
    }
  });

  app.delete('/api/admin/storage/delete/:imageId', requireSupabaseAdmin, async (req, res) => {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'Database service is unavailable.' });
      return;
    }
    try {
      const { imageId } = req.params;
      const { data: imageRow, error: fetchErr } = await supabaseAdmin
        .from('product_images')
        .select('*')
        .eq('id', imageId)
        .single();

      if (fetchErr || !imageRow) {
        res.status(404).json({ error: 'Image record not found.' });
        return;
      }

      if (imageRow.storage_path) {
        await supabaseAdmin.storage.from(STORAGE_BUCKET).remove([imageRow.storage_path]);
      }

      const { error: delErr } = await supabaseAdmin
        .from('product_images')
        .delete()
        .eq('id', imageId);

      if (delErr) {
        res.status(400).json({ error: delErr.message });
        return;
      }

      res.json({ deleted: true });
    } catch (err) {
      console.error('Storage delete error:', err);
      res.status(500).json({ error: 'Failed to delete product image.' });
    }
  });

  // Catch unknown API endpoints cleanly with JSON 404 (without intercepting SPA HTML routes)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global Express error middleware so unhandled synchronous/async middleware errors return JSON 500 cleanly
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled Express API error:', err);
    if (res.headersSent) {
      res.end();
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error.',
    });
  });

  return app;
}
