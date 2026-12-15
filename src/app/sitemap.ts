import type { MetadataRoute } from "next";
import { site } from "@/data/site";
import { getProjects } from "@/data/projects";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = site.siteUrl;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base,                              priority: 1.0, changeFrequency: "monthly", lastModified: now },
    { url: `${base}/about`,                   priority: 0.8, changeFrequency: "monthly", lastModified: now },
    { url: `${base}/process`,                 priority: 0.7, changeFrequency: "monthly", lastModified: now },
    { url: `${base}/portfolio/residential`,   priority: 0.9, changeFrequency: "weekly",  lastModified: now },
    { url: `${base}/portfolio/commercial`,    priority: 0.9, changeFrequency: "weekly",  lastModified: now },
    { url: `${base}/portfolio/maintenance`,   priority: 0.8, changeFrequency: "weekly",  lastModified: now },
    { url: `${base}/location`,                priority: 0.6, changeFrequency: "yearly",  lastModified: now },
    { url: `${base}/contact`,                 priority: 0.8, changeFrequency: "monthly", lastModified: now },
    { url: `${base}/for-ai`,                  priority: 0.5, changeFrequency: "monthly", lastModified: now },
  ];

  const portfolioRoutes: MetadataRoute.Sitemap = (await getProjects()).map((p) => ({
    url: `${base}/portfolio/${p.category}/${p.id}`,
    priority: 0.7,
    changeFrequency: "monthly",
    lastModified: now,
  }));

  return [...staticRoutes, ...portfolioRoutes];
}
