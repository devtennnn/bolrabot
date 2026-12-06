import type { MetadataRoute } from "next";
import { GUIDES } from "@/content/guides";
import { config } from "@/lib/config";

// Built per request so the links follow APP_URL as set on the server.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = config.appUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/signup`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/guides`, changeFrequency: "weekly", priority: 0.8 },
    ...GUIDES.map((g) => ({ url: `${base}/guides/${g.slug}`, lastModified: g.updated, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${base}/login`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
