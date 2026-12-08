import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-08");
  return ["/", "/termos", "/privacidade"].map((path) => ({
    url: `https://app.linyo.forjacorp.com${path}`,
    lastModified,
    changeFrequency: path === "/" ? "monthly" : "yearly",
    priority: path === "/" ? 1 : 0.3,
  }));
}
