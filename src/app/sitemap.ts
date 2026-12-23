import type { MetadataRoute } from 'next';
import { getProducts } from '@/lib/data/catalog-service';

function getBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && raw.startsWith('http')) {
    return raw.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/boutique`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/look`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/a-propos`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/suivi`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/conditions-generales`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/confidentialite`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const products = await getProducts(false);
    productRoutes = products.map((p) => ({
      url: `${baseUrl}/boutique/${p.slug}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : now,
      changeFrequency: 'weekly',
      priority: 0.7,
    }));
  } catch {
    // Garde le sitemap valide même si la base n'est pas joignable au build
    productRoutes = [];
  }

  return [...staticRoutes, ...productRoutes];
}
