import type { Product } from "@tara-maa/shared-types";

// Cut-out friendly shots (pure white background, trimmed margins) in public/stage,
// one per category, named after the category.
const STAGE_PHOTOS = new Set([
  "paper-cutter",
  "glue-binder",
  "roll-laminator",
  "paper-creasing-machine",
  "die-cutting-machine",
  "folding-machine",
  "riding-stapler",
  "corner-cutter",
  "slitting-machine",
  "foil-stamp-machine",
]);

export function getProductImage(product: Product): { url: string; alt: string } | null {
  const first = product.images?.[0] as unknown;
  if (typeof first === "string") return first ? { url: first, alt: product.name } : null;
  const img = first as { url?: string; alt?: string } | undefined;
  return img?.url ? { url: img.url, alt: img.alt || product.name } : null;
}

export function isInCategory(product: Product, category: string): boolean {
  return (product.tags?.[0] ?? "").toLowerCase() === category.toLowerCase();
}

/** Stage photo URL, else the first product photo in that category (covers categories added later in admin). */
export function getCategoryPhoto(category: string, products: Product[]): string | null {
  const key = category.trim().toLowerCase().replace(/\s+/g, "-");
  if (STAGE_PHOTOS.has(key)) return `/stage/${key}.webp`;
  for (const p of products) {
    const img = isInCategory(p, category) ? getProductImage(p) : null;
    if (img) return img.url;
  }
  return null;
}

/** Category descriptions run to several sentences; banners only need the first. */
export function firstSentence(text: string | undefined): string {
  const t = (text ?? "").trim();
  return t.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? t;
}
