import { useState } from 'react';
import { ArrowRight, Disc, Headphones, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { ProductCard } from './ProductCard.tsx';

export function HomeView() {
  const {
    products,
    categories,
    catalogError,
    isLoading,
    isLiveSupabase,
    navigate,
    notify,
    refreshAll,
    setSetupModalOpen,
  } = useStore();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const featuredVinyl = products
    .filter((p) => p.is_active && p.is_featured)
    .slice(0, 3);
  const newArrivals = products
    .filter((p) => p.is_active && p.is_new_arrival)
    .slice(0, 3);
  const bestSellers = products
    .filter((p) => p.is_active && p.is_best_seller)
    .slice(0, 3);

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
      notify('Please enter a valid email address.', 'error');
      return;
    }
    setSubscribed(true);
    setNewsletterEmail('');
    notify('Welcome to the GROOVE ARCHIVE dispatch.', 'success');
  };

  return (
    <main>
      {/* 1. Hero Banner: EVERY RECORD HAS A STORY. */}
      <section className="relative border-b border-[#F3EDE2]/10 bg-[#121211]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between px-4 py-14 sm:px-8 lg:col-span-6 lg:py-20 lg:pr-12">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#B8332A]">
                Jakarta Listening Room &amp; Analog Pressings
              </p>
              <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#F3EDE2] text-balance sm:text-5xl lg:text-[3.5rem]">
                EVERY RECORD HAS A STORY.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#B0A79A]">
                Curated Japanese City Pop pressings, archival Blue Note mono LPs,
                chrome-tape cassettes, and Nusantara heritage reissues—inspected
                by hand and shipped in rigid archival mailers across Indonesia.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('catalog')}
                  className="inline-flex items-center gap-2.5 bg-[#B8332A] px-6 py-3.5 text-sm font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3EDE2]"
                >
                  <span>Explore Catalog</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('catalog', { format: 'vinyl' })}
                  className="inline-flex items-center gap-2 border border-[#F3EDE2]/20 px-6 py-3.5 text-sm font-medium text-[#F3EDE2] transition-colors hover:border-[#F3EDE2]/50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8332A]"
                >
                  Browse Vinyl LPs
                </button>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-3 gap-6 border-t border-[#F3EDE2]/10 pt-6">
              <div>
                <p className="font-mono text-lg font-medium text-[#F3EDE2] tabular-nums">
                  {products.length}+
                </p>
                <p className="mt-1 text-xs text-[#B0A79A]">Curated Editions</p>
              </div>
              <div>
                <p className="font-mono text-lg font-medium text-[#F3EDE2] tabular-nums">
                  Rp 750K
                </p>
                <p className="mt-1 text-xs text-[#B0A79A]">Free Domestic Shipping</p>
              </div>
              <div>
                <p className="font-mono text-lg font-medium text-[#F3EDE2] tabular-nums">
                  100%
                </p>
                <p className="mt-1 text-xs text-[#B0A79A]">Ultrasonically Graded</p>
              </div>
            </div>
          </div>

          <div className="relative min-h-[320px] lg:col-span-6 lg:min-h-[540px]">
            <img
              src="/src/assets/images/hero_vinyl_archive_1796873090598.jpg"
              alt="Groove Archive vinyl listening room with wooden turntable and tube amplifier"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121211]/85 via-[#121211]/20 to-transparent lg:bg-gradient-to-r lg:from-[#121211]/60 lg:via-transparent lg:to-transparent" />
          </div>
        </div>
      </section>

      {/* 2. Featured Vinyl */}
      <section className="border-b border-[#F3EDE2]/10 py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
                Curator Selection
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
                Featured Vinyl
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalog', { format: 'vinyl' })}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F3EDE2] underline underline-offset-4 hover:text-[#B8332A]"
            >
              <span>View all vinyl</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {!isLoading && (catalogError || products.length === 0) ? (
            <div className="mt-8 border border-[#B8332A]/40 bg-[#1A1918] p-8">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#D67D6D]">
                {catalogError ? 'Supabase Database Access Blocked' : 'No Releases Found in Database'}
              </p>
              <h3 className="mt-2 font-display text-2xl font-medium text-[#F3EDE2]">
                {catalogError
                  ? 'Catalog records and artwork cannot load until PostgreSQL table permissions are granted.'
                  : 'Your Supabase catalog is connected, but the products table currently has 0 active releases.'}
              </h3>
              <p className="mt-2 max-w-2xl text-sm text-[#B0A79A]">
                {catalogError
                  ? `Supabase returned: "${catalogError}". Open the SQL Permissions Guide to copy the non-destructive GRANT SQL (your existing tables and data stay intact).`
                  : isLiveSupabase
                    ? 'Add vinyls, CDs, and artwork via the Admin Dashboard, or run 003_seed_data.sql from the Setup Guide if your tables are empty.'
                    : 'Unable to load preview catalog.'}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setSetupModalOpen(true)}
                  className="bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
                >
                  Open SQL Permissions &amp; Guide
                </button>
                <button
                  type="button"
                  onClick={() => void refreshAll()}
                  className="border border-[#F3EDE2]/20 px-5 py-2.5 text-xs font-medium text-[#F3EDE2] hover:border-[#F3EDE2]/50"
                >
                  Retry Loading Catalog
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredVinyl.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. New Arrivals */}
      <section className="border-b border-[#F3EDE2]/10 bg-[#151413] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B0A79A]">
                Fresh Crates
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
                New Arrivals
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F3EDE2] underline underline-offset-4 hover:text-[#B8332A]"
            >
              <span>Browse latest pressings</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Best Sellers */}
      <section className="border-b border-[#F3EDE2]/10 py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
                Collector Favorites
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
                Best Sellers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F3EDE2] underline underline-offset-4 hover:text-[#B8332A]"
            >
              <span>Explore full archive</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Browse Music Genres */}
      <section id="genres-section" className="border-b border-[#F3EDE2]/10 bg-[#151413] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B0A79A]">
              By Sound &amp; Era
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
              Browse Music Genres
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat, idx) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('catalog', { genre: cat.slug })}
                className="group flex flex-col justify-between border border-[#F3EDE2]/10 bg-[#1A1918] p-6 text-left transition-colors hover:border-[#B8332A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8332A]"
              >
                <div>
                  <span className="font-mono text-xs text-[#B8332A] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <h3 className="mt-2 font-display text-xl font-medium text-[#F3EDE2] group-hover:text-[#B8332A] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                    {cat.description}
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-2 text-xs font-medium text-[#F3EDE2]">
                  <span>Open shelf</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. About Groove Archive */}
      <section id="about-section" className="border-b border-[#F3EDE2]/10 py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-12 px-4 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
              Our Philosophy
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-[#F3EDE2] text-balance">
              About Groove Archive
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#B0A79A]">
              Founded by audio preservationists in South Jakarta, GROOVE ARCHIVE
              bridges physical sound culture and collector-grade curation. Every
              pressing is visually inspected under halogen light, cleaned with
              archival fluid, and cataloged with transparent edition notes.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
            <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
              <Disc className="h-5 w-5 text-[#B8332A]" />
              <h3 className="mt-4 font-display text-lg font-medium text-[#F3EDE2]">
                Verified Analog Pressings
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                Authentic matrix runouts, heavyweight 180g sleeves, and documented
                label provenance across vinyl, CD, and cassette formats.
              </p>
            </div>
            <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
              <Truck className="h-5 w-5 text-[#B8332A]" />
              <h3 className="mt-4 font-display text-lg font-medium text-[#F3EDE2]">
                Archival Mailer Protection
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                Records ship outside outer jackets in anti-static rice-paper
                sleeves inside reinforced corner-guard corrugated mailers.
              </p>
            </div>
            <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
              <ShieldCheck className="h-5 w-5 text-[#B8332A]" />
              <h3 className="mt-4 font-display text-lg font-medium text-[#F3EDE2]">
                Bank Transfer &amp; COD
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                Flexible Indonesian checkout via BCA/Mandiri manual transfer or
                Cash on Delivery for Jabodetabek and major cities.
              </p>
            </div>
            <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
              <Headphones className="h-5 w-5 text-[#B8332A]" />
              <h3 className="mt-4 font-display text-lg font-medium text-[#F3EDE2]">
                Listening Room Standard
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                Every used or vintage archival edition is play-tested on a
                calibrated belt-drive reference deck before listing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Newsletter */}
      <section className="border-b border-[#F3EDE2]/10 bg-[#151413] py-16">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-8 px-4 sm:px-8 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
              Weekly Crate Dispatch
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#F3EDE2]">
              Receive early notice on Japanese Obi drops and limited pressings.
            </h2>
          </div>

          <form onSubmit={handleNewsletter} className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="collector@domain.com"
              className="flex-1 border border-[#F3EDE2]/15 bg-[#121211] px-4 py-3 text-sm text-[#F3EDE2] placeholder:text-[#B0A79A]/60 focus:border-[#B8332A] focus:outline-none"
            />
            <button
              type="submit"
              className="bg-[#B8332A] px-6 py-3 text-sm font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] whitespace-nowrap shrink-0"
            >
              {subscribed ? 'Subscribed' : 'Join Dispatch'}
            </button>
          </form>
        </div>
      </section>

      {/* 8. Footer */}
      <footer className="bg-[#121211] py-12">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-8 px-4 sm:px-8 md:grid-cols-4">
          <div>
            <p className="font-display text-base font-semibold tracking-[0.14em] text-[#F3EDE2] uppercase">
              GROOVE ARCHIVE
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#B0A79A]">
              Jl. Kemang Selatan No. 42, Jakarta Selatan 12730, Indonesia.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
              Formats
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[#B0A79A]">
              <li>
                <button type="button" onClick={() => navigate('catalog', { format: 'vinyl' })} className="hover:text-[#F3EDE2]">
                  Vinyl LPs
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('catalog', { format: 'cd' })} className="hover:text-[#F3EDE2]">
                  Compact Discs
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('catalog', { format: 'cassette' })} className="hover:text-[#F3EDE2]">
                  Cassette Tapes
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('catalog', { format: 'merch' })} className="hover:text-[#F3EDE2]">
                  Archival Merch
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
              Account &amp; Store
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[#B0A79A]">
              <li>
                <button type="button" onClick={() => navigate('orders')} className="hover:text-[#F3EDE2]">
                  Order History
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('checkout')} className="hover:text-[#F3EDE2]">
                  Checkout
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setSetupModalOpen(true)} className="hover:text-[#F3EDE2]">
                  Supabase Setup Guide
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
              Payment Methods
            </p>
            <p className="mt-3 text-sm text-[#B0A79A]">
              Manual Bank Transfer (BCA / Mandiri) &amp; Cash on Delivery (COD). All prices in Indonesian Rupiah (IDR).
            </p>
          </div>
        </div>
        <div className="mx-auto mt-10 flex max-w-[1280px] flex-wrap items-center justify-between gap-4 border-t border-[#F3EDE2]/10 px-4 pt-6 text-xs text-[#B0A79A] sm:px-8">
          <p>© 2026 GROOVE ARCHIVE. Every Record Has a Story.</p>
          <p>Curated Music &amp; Analog Editions</p>
        </div>
      </footer>
    </main>
  );
}
