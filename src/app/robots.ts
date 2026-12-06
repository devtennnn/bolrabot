import type { MetadataRoute } from "next";
import { config } from "@/lib/config";

// Built per request so the links follow APP_URL as set on the server.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api", "/invoice"] },
    sitemap: `${config.appUrl()}/sitemap.xml`,
  };
}
