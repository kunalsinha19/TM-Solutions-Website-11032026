import type { MetadataRoute } from "next";
import { apiClient, type BlogPost } from "../lib/api-client";
import { SITE_URL } from "../lib/site-config";

// Rendered per request (API responses are still cached). A build-time sitemap
// was published without products because the API is not reachable then.
export const dynamic = "force-dynamic";

async function getAllPosts(): Promise<BlogPost[]> {
  const first = await apiClient.getBlogPosts();
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.pages - 1) }, (_, i) => apiClient.getBlogPosts({ page: i + 2 }))
  );
  return [first, ...rest].flatMap((r) => r.posts);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Products are deliberately not caught: an error response makes crawlers keep
  // the last good sitemap, whereas a short one tells them the pages are gone.
  const [products, categories, posts] = await Promise.all([
    apiClient.getProducts(),
    apiClient.getCategories(),
    getAllPosts().catch(() => []),
  ]);

  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/quote`, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/blog`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/youtube`, changeFrequency: "weekly", priority: 0.5 },
    ...categories.map((c) => ({
      // The products page filters by category name, not slug
      url: `${SITE_URL}/products?category=${encodeURIComponent(c.name)}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products
      .filter((p) => p.slug)
      .map((p) => {
        const { updatedAt } = p as { updatedAt?: string };
        return {
          url: `${SITE_URL}/products/${p.slug}`,
          ...(updatedAt ? { lastModified: new Date(updatedAt) } : {}),
          changeFrequency: "weekly" as const,
          priority: 0.85,
        };
      }),
    ...posts
      .filter((p) => p.slug)
      .map((p) => {
        const modified = p.updatedAt ?? p.publishedAt;
        return {
          url: `${SITE_URL}/blog/${p.slug}`,
          ...(modified ? { lastModified: new Date(modified) } : {}),
          changeFrequency: "monthly" as const,
          priority: 0.7,
        };
      }),
  ];
}
