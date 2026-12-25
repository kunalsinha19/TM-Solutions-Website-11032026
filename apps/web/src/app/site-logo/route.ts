import { apiClient } from "../../lib/api-client";

// The admin stores the uploaded logo as a base64 data URI. Serving it from its
// own URL keeps ~1.3 MB of text out of every page.
export async function GET() {
  const dataUri = await apiClient.getSiteLogo();
  const match = dataUri?.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,/);
  if (!dataUri || !match) return new Response("Not found", { status: 404 });

  return new Response(Buffer.from(dataUri.slice(match[0].length), "base64"), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
