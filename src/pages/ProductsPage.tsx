import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useAppSettings } from '../context/AppSettingsContext';
import { StoreRegionSelector } from '../components/ui/StoreRegionSelector';
import { getRegionalStore, type ProductCategory } from '../data/elefitProducts';

export function ProductsPage() {
  const { storeRegion, setStoreRegion } = useAppSettings();
  const [category, setCategory] = useState<'all' | ProductCategory>('all');

  const store = getRegionalStore(storeRegion);

  // Reset category filter cleanly when switching regions so non-existent categories don't show empty
  useEffect(() => {
    setCategory('all');
  }, [storeRegion]);

  const availableCategories = useMemo(() => {
    const map = new Map<ProductCategory, string>();
    for (const p of store.products) {
      if (!map.has(p.category)) map.set(p.category, p.categoryLabel);
    }
    return Array.from(map.entries());
  }, [store.products]);

  const filtered = useMemo(() => {
    if (category === 'all') return store.products;
    return store.products.filter((p) => p.category === category);
  }, [store.products, category]);

  return (
    <div className="pb-10">
      {/* Dark Charcoal Header with Region Selector */}
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {store.flag} Official {store.label} Store · {store.storeLabel}
                </span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Explore EleFit Products
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Switch between the official <strong>India</strong> ({' '}
                <code className="font-mono text-xs text-[#9AE62E]">in.theelefit.com</code> · INR)
                and <strong>International</strong> ({' '}
                <code className="font-mono text-xs text-[#9AE62E]">theelefit.com</code> · USD)
                catalogs. Every price, image, and product link comes directly from its regional
                official store.
              </p>

              <div className="mt-5">
                <StoreRegionSelector
                  region={storeRegion}
                  onChange={setStoreRegion}
                  variant="on-dark"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Challenge
              </Link>
              <a
                href={store.allProductsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="elefit-neon-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold transition sm:text-sm"
              >
                View All {store.label} Products
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Category Filter Pills (Dynamically derived from active regional store) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                category === 'all'
                  ? 'bg-[#111619] text-[#9AE62E]'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-[#8BE024]'
              }`}
            >
              All {store.label} ({store.products.length})
            </button>
            {availableCategories.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                  category === key
                    ? 'bg-[#111619] text-[#9AE62E]'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-[#8BE024]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Store className="h-3.5 w-3.5 text-[#4D9E15]" />
            Verified {store.currencyLabel} pricing · {store.storeLabel}
          </span>
        </div>

        {/* Authentic Regional Product Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((product) => (
            <article
              key={product.id}
              className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-[#8BE024] hover:shadow-md"
            >
              <div>
                <a
                  href={product.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative flex h-48 items-center justify-center overflow-hidden rounded-2xl bg-[#F8FAF6] p-4"
                >
                  {product.onSale && (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#111619] px-2.5 py-0.5 text-[10px] font-extrabold text-[#9AE62E]">
                      On Sale
                    </span>
                  )}
                  <img
                    src={product.imageUrl}
                    alt={product.officialTitle}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                  />
                </a>

                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <span className="inline-block rounded-full bg-[#EEF9E1] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2E7D1B]">
                    {product.categoryLabel}
                  </span>
                  {product.inStock ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#357A12]">
                      <CheckCircle2 className="h-3 w-3" />
                      In Stock
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-rose-600">Sold Out</span>
                  )}
                </div>

                <h2 className="mt-2 font-display text-base font-extrabold text-[#111619]">
                  {product.shortTitle}
                </h2>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                  {product.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                <div className="min-w-0">
                  <span className="font-display text-base font-extrabold text-[#2E7D1B] tabular-nums">
                    {product.priceDisplay}
                  </span>
                  {product.compareAtPriceDisplay && (
                    <p className="font-mono text-[11px] text-slate-400 line-through tabular-nums">
                      {product.compareAtPriceDisplay}
                    </p>
                  )}
                </div>
                <a
                  href={product.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#111619] px-3.5 py-1.5 text-xs font-bold text-[#9AE62E] transition hover:bg-[#1E252A]"
                >
                  Shop Now
                  <ArrowRight className="h-3 w-3" />
                </a>
              </div>
            </article>
          ))}
        </div>

        {/* Regional Store CTA Strip */}
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-[#111619] p-6 text-white sm:flex-row sm:items-center sm:p-7">
          <div>
            <h2 className="font-display text-lg font-extrabold">
              Explore the complete EleFit {store.label} catalog
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              View all gear, training bundles, sizes, and checkout directly on{' '}
              <strong className="text-white">{store.storeLabel}</strong> ({store.currencyLabel}).
            </p>
          </div>
          <a
            href={store.allProductsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="elefit-neon-btn inline-flex shrink-0 items-center gap-2 rounded-full px-6 py-3 text-xs font-extrabold sm:text-sm"
          >
            View All Products ({store.storeLabel})
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
