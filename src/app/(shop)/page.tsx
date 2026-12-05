import { HomeView } from "@/components/home/HomeView";
import { publishedHome } from "@/lib/site-content";

/**
 * Rendered per request, not prerendered at build time.
 *
 * D1 is only reachable through the Cloudflare request context. At build time
 * `getCloudflareContext()` throws and the catalogue falls back to the seed
 * JSON, which has no photographs and no live stock — so a prerendered page
 * would bake in the seed forever. The data has to be read where the binding
 * exists, so the render has to happen there too.
 */
export const dynamic = "force-dynamic";

/** The homepage, as published in Admin → Homepage. */
export default async function Home() {
  return <HomeView cfg={await publishedHome()} />;
}
