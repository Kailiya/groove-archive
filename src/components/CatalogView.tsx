import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { filterAndSortProducts } from '../lib/domain.ts';
import type { CatalogFilters, ProductFormat } from '../types/index.ts';
import { ProductCard } from './ProductCard.tsx';

type PriceBand = 'all' | 'under_300k' | '300k_700k' | 'over_700k';

export function CatalogView() {
  const {
    products,
    categories,
    catalogPresetGenre,
    catalogPresetFormat,
    catalogError,
    isLoading,
    isLiveSupabase,
    refreshAll,
    setSetupModalOpen,
  } = useStore();

  const [search, setSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState(catalogPresetGenre);
  const [format, setFormat] = useState<ProductFormat | 'all'>(catalogPresetFormat);
  const [priceBand, setPriceBand] = useState<PriceBand>('all');
  const [sort, setSort] = useState<CatalogFilters['sort']>('featured');

  useEffect(() => {
    setCategorySlug(catalogPresetGenre);
  }, [catalogPresetGenre]);

  useEffect(() => {
    setFormat(catalogPresetFormat);
  }, [catalogPresetFormat]);

  const filters = useMemo<CatalogFilters>(() => {
    let minPrice: number | null = null;
    let maxPrice: number | null = null;
    if (priceBand === 'under_300k') maxPrice = 300000;
    if (priceBand === '300k_700k') {
      minPrice = 300000;
      maxPrice = 700000;
    }
    if (priceBand === 'over_700k') minPrice = 700000;

    return {
      search,
      categorySlug,
      format,
      minPrice,
      maxPrice,
      sort,
    };
  }, [search, categorySlug, format, priceBand, sort]);

  const results = useMemo(
    () => filterAndSortProducts(products, filters),
    [products, filters],
  );

  const resetFilters = () => {
    setSearch('');
    setCategorySlug('all');
    setFormat('all');
    setPriceBand('all');
    setSort('featured');
  };

  const formatOptions: Array<{ value: ProductFormat | 'all'; label: string }> = [
    { value: 'all', label: 'All Formats' },
    { value: 'vinyl', label: 'Vinyl LP' },
    { value: 'cd', label: 'CD' },
    { value: 'cassette', label: 'Cassette' },
    { value: 'merch', label: 'Merch' },
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8">
      <div className="border-b border-[#F3EDE2]/10 pb-8">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
          Complete Archive
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold text-[#F3EDE2] sm:text-4xl">
            Record &amp; Edition Catalog
          </h1>
          <p className="font-mono text-sm text-[#B0A79A] tabular-nums">
            {results.length} {results.length === 1 ? 'release' : 'releases'} found
          </p>
        </div>

        {/* Search + Format Segmented Tabs + Dropdown Filters */}
        <div className="mt-8 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B0A79A]" />
              <label htmlFor="catalog-search" className="sr-only">
                Search catalog
              </label>
              <input
                id="catalog-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, artist, catalog number..."
                className="w-full border border-[#F3EDE2]/15 bg-[#1A1918] py-2.5 pl-10 pr-4 text-sm text-[#F3EDE2] placeholder:text-[#B0A79A]/60 focus:border-[#B8332A] focus:outline-none"
              />
            </div>

            {/* Format Segmented Control */}
            <div
              role="group"
              aria-label="Filter by format"
              className="flex flex-wrap items-center gap-1 border border-[#F3EDE2]/15 bg-[#1A1918] p-1"
            >
              {formatOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFormat(opt.value)}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    format === opt.value
                      ? 'bg-[#B8332A] text-[#F3EDE2]'
                      : 'text-[#B0A79A] hover:text-[#F3EDE2]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Genre, Price & Sort Row */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-[#B0A79A]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Refine:</span>
            </div>

            <div>
              <label htmlFor="genre-filter" className="sr-only">
                Genre
              </label>
              <select
                id="genre-filter"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="border border-[#F3EDE2]/15 bg-[#1A1918] px-3 py-2 text-xs text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
              >
                <option value="all">All Genres</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="price-filter" className="sr-only">
                Price range
              </label>
              <select
                id="price-filter"
                value={priceBand}
                onChange={(e) => setPriceBand(e.target.value as PriceBand)}
                className="border border-[#F3EDE2]/15 bg-[#1A1918] px-3 py-2 text-xs text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
              >
                <option value="all">All Prices (IDR)</option>
                <option value="under_300k">Under Rp 300.000</option>
                <option value="300k_700k">Rp 300.000 – Rp 700.000</option>
                <option value="over_700k">Above Rp 700.000</option>
              </select>
            </div>

            <div>
              <label htmlFor="sort-filter" className="sr-only">
                Sort by
              </label>
              <select
                id="sort-filter"
                value={sort}
                onChange={(e) => setSort(e.target.value as CatalogFilters['sort'])}
                className="border border-[#F3EDE2]/15 bg-[#1A1918] px-3 py-2 text-xs text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>

            {(search || categorySlug !== 'all' || format !== 'all' || priceBand !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 border border-[#F3EDE2]/15 px-3 py-2 text-xs text-[#B0A79A] hover:text-[#F3EDE2]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {!isLoading && (catalogError || products.length === 0) ? (
        <div className="my-12 border border-[#B8332A]/40 bg-[#1A1918] p-10 text-left">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#D67D6D]">
            {catalogError ? 'Supabase Catalog Error' : 'Empty Database Catalog'}
          </p>
          <p className="mt-2 font-display text-2xl text-[#F3EDE2]">
            {catalogError
              ? 'Unable to read products from Supabase yet'
              : 'No products exist in your Supabase products table yet'}
          </p>
          <p className="mt-2 max-w-2xl text-sm text-[#B0A79A]">
            {catalogError
              ? `Error: ${catalogError}. Open the Setup Guide to copy and run the non-destructive GRANT SQL in Supabase SQL Editor.`
              : isLiveSupabase
                ? 'Your Supabase connection works, but the products table returned 0 rows. Run 003_seed_data.sql or add items in Admin.'
                : 'No releases loaded.'}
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
              Retry Loading
            </button>
          </div>
        </div>
      ) : results.length === 0 ? (
        <div className="my-16 border border-[#F3EDE2]/10 bg-[#1A1918] p-12 text-center">
          <p className="font-display text-2xl text-[#F3EDE2]">
            No releases match your current filters
          </p>
          <p className="mt-2 text-sm text-[#B0A79A]">
            Try broadening your genre, format, or price selection.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
          >
            Reset Catalog Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {results.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}
