"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Product } from "@tara-maa/shared-types";
import type { BackendCategory } from "../../lib/api-client";
import { firstSentence, getCategoryPhoto, isInCategory } from "../../lib/category-media";
import { CategoryBanner } from "./category-banner";
import { ProductCard } from "./product-card";

const PAGE_SIZE = 12;
const ALL = "All";

function getPaginationItems(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const first = 0, last = total - 1;
  const leftEdge = Math.max(first + 1, current - 1);
  const rightEdge = Math.min(last - 1, current + 1);
  const items: (number | "...")[] = [first];
  if (leftEdge > first + 1) items.push("...");
  for (let i = leftEdge; i <= rightEdge; i++) items.push(i);
  if (rightEdge < last - 1) items.push("...");
  items.push(last);
  return items;
}

export function ProductsClient({
  products,
  categories: categoryInfo,
}: {
  products: Product[];
  categories: BackendCategory[];
}) {
  // The URL owns the category, so links, refresh and Back all land on the same view.
  const requested = useSearchParams().get("category") ?? ALL;
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const resultsRef = useRef<HTMLDivElement>(null);

  const { categories, counts } = useMemo(() => {
    const counts: Record<string, number> = { [ALL]: products.length };
    for (const p of products) {
      const cat = p.tags?.[0];
      if (cat) counts[cat] = (counts[cat] ?? 0) + 1;
    }
    const order = (name: string) => {
      const i = categoryInfo.findIndex((c) => c.name.toLowerCase() === name.toLowerCase());
      return i === -1 ? Infinity : i;
    };
    const names = Object.keys(counts)
      .filter((c) => c !== ALL)
      .sort((a, b) => order(a) - order(b) || 0);
    return { categories: [ALL, ...names], counts };
  }, [products, categoryInfo]);

  const selected = categories.find((c) => c.toLowerCase() === requested.toLowerCase()) ?? requested;

  // Back/Forward and header links change the category without going through selectCategory
  const [pagedFor, setPagedFor] = useState(selected);
  if (pagedFor !== selected) {
    setPagedFor(selected);
    setPage(0);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // "All" follows the admin's category order rather than upload order
    const rank = (p: Product) => categories.indexOf(p.tags?.[0] ?? "") >>> 0;
    return products
      .filter(
        (p) =>
          (selected === ALL || isInCategory(p, selected)) &&
          (!q || `${p.name} ${p.tags?.join(" ")} ${p.sku}`.toLowerCase().includes(q))
      )
      .sort((a, b) => rank(a) - rank(b));
  }, [products, categories, selected, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  function selectCategory(cat: string) {
    const url = cat === ALL ? "/products" : `/products?category=${encodeURIComponent(cat)}`;
    window.history.pushState(null, "", url);
  }

  function goToPage(next: number) {
    setPage(next);
    resultsRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  const info = categoryInfo.find((c) => c.name.toLowerCase() === selected.toLowerCase());
  const banner =
    selected === ALL
      ? {
          title: "Our Products",
          description: "Browse our catalog, filter by category, and request a quote for any product in minutes.",
          photo: getCategoryPhoto(categories[1] ?? "", products),
        }
      : {
          title: selected,
          description: firstSentence(info?.description) || `Browse ${selected} products and request a quote for any of them.`,
          photo: getCategoryPhoto(selected, products),
        };

  return (
    <div>
      <CategoryBanner {...banner} count={counts[selected] ?? 0} />

      <div ref={resultsRef} className="my-8 flex scroll-mt-24 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        {/* One swipeable row on phones, wrapped on desktop */}
        <div
          role="group"
          aria-label="Filter by category"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((cat) => {
            const active = selected === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => selectCategory(cat)}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.97] ${
                  active
                    ? "border-transparent bg-[var(--color-action)] text-[var(--color-on-action)]"
                    : "border-border bg-panel text-text hover:border-accent/60"
                }`}
              >
                {cat}
                <span className={`text-xs font-medium tabular-nums ${active ? "" : "text-muted"}`}>{counts[cat] ?? 0}</span>
              </button>
            );
          })}
        </div>
        <div className="relative shrink-0">
          <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="16" height="16" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M10 10l2.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <input
            type="search"
            aria-label="Search products"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(0); }}
            placeholder="Search by name or model"
            className="h-11 w-full rounded-xl border border-border bg-panel pl-10 pr-4 text-base outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 sm:text-sm lg:w-64"
          />
        </div>
      </div>

      <p className="mb-5 text-sm text-muted" role="status">
        {filtered.length === products.length
          ? `${products.length} product${products.length !== 1 ? "s" : ""}`
          : `${filtered.length} of ${products.length} product${products.length !== 1 ? "s" : ""}`}
      </p>

      {paged.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {paged.map((product, i) => (
            <ProductCard key={product.slug} product={product} priority={page === 0 && i < 3} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-panel px-6 py-16 text-center">
          <p className="font-semibold">No products match your search.</p>
          <button type="button" onClick={() => { setQuery(""); setPage(0); selectCategory(ALL); }} className="btn btn-secondary">
            Clear filters
          </button>
        </div>
      )}

      {pageCount > 1 && (
        <nav aria-label="Product pages" className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
          <PageButton label="Previous page" disabled={page === 0} onClick={() => goToPage(page - 1)}>
            <Chevron d="M10 3L5 8l5 5" />
          </PageButton>
          {getPaginationItems(page, pageCount).map((item, idx) =>
            item === "..." ? (
              <span key={`ellipsis-${idx}`} className="flex h-10 w-6 select-none items-center justify-center text-sm text-muted">…</span>
            ) : (
              <PageButton key={item} label={`Page ${item + 1}`} current={item === page} onClick={() => goToPage(item)}>
                {item + 1}
              </PageButton>
            )
          )}
          <PageButton label="Next page" disabled={page + 1 >= pageCount} onClick={() => goToPage(page + 1)}>
            <Chevron d="M6 3l5 5-5 5" />
          </PageButton>
        </nav>
      )}
    </div>
  );
}

function Chevron({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function PageButton({
  label, current = false, disabled, onClick, children,
}: {
  label: string; current?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={current ? "page" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold tabular-nums transition-[transform,border-color] duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
        current
          ? "border-transparent bg-[var(--color-action)] text-[var(--color-on-action)]"
          : "border-border bg-panel hover:border-accent/60"
      }`}
    >
      {children}
    </button>
  );
}
