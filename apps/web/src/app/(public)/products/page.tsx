import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiClient } from "../../../lib/api-client";
import { CategoryBanner } from "../../../components/products/category-banner";
import { ProductsClient } from "../../../components/products/products-client";
import {
  ProductGridSkeleton,
  CategoryFilterSkeleton,
} from "../../../components/products/product-grid-skeleton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}): Promise<Metadata> {
  const { category } = await searchParams;
  // Only real categories get their own canonical; any other value falls back to /products
  const match =
    typeof category === "string" && category
      ? (await apiClient.getCategories()).find((c) => c.name.toLowerCase() === category.toLowerCase())
      : undefined;

  if (match) {
    return {
      title: match.name,
      description: match.description || `Browse ${match.name} products from Tara Maa Solutions and request a quote.`,
      alternates: { canonical: `/products?category=${encodeURIComponent(match.name)}` },
    };
  }
  return {
    title: "Products",
    description:
      "Browse post-press and print finishing machines from Tara Maa Solutions: paper cutters, glue binders, laminators, creasing, folding and more.",
  };
}

// Async inner component — streamed in behind a Suspense boundary so the
// page shell (hero, CTA) renders instantly while data is fetched.
async function ProductsContent() {
  const [products, categories] = await Promise.all([
    apiClient.getProducts().catch(() => []),
    apiClient.getCategories(),
  ]);

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-[2rem] border border-dashed border-border py-24 text-center">
        <h1 className="text-xl font-semibold">No products yet</h1>
        <p className="max-w-xs text-sm text-muted">
          The catalog is being populated. Come back shortly or send us your requirement directly.
        </p>
        <Link
          href="/quote"
          className="btn btn-primary mt-2"
        >
          Request a specific product
        </Link>
      </div>
    );
  }

  return <ProductsClient products={products} categories={categories} />;
}

// The shell renders synchronously — no loading delay for the page itself.
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const { category } = await searchParams;
  const pendingTitle = typeof category === "string" && category ? category : "Our Products";
  return (
    <div className="relative">
      {/* ── PRODUCT GRID — streams in behind skeleton ── */}
      <section className="px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-7xl">
          <Suspense
            fallback={
              <div>
                <CategoryBanner title={pendingTitle} description="Loading products…" />
                <CategoryFilterSkeleton />
                <ProductGridSkeleton count={6} />
              </div>
            }
          >
            <ProductsContent />
          </Suspense>
        </div>
      </section>

      {/* ── BOTTOM CTA ── */}
      <section className="border-t border-border/60 bg-panel px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-bold">Can&apos;t Find What You Need?</h2>
          <p className="mt-3 text-sm text-muted sm:text-base">
            Our catalog is growing. If you need a specific product, part number, or custom
            specification — describe it and our team will source it.
          </p>
          <Link
            href="/quote"
            className="btn btn-primary mt-6"
          >
            Request a Custom Product
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M1 7h12M7 1l6 6-6 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
      </section>
    </div>
  );
}
