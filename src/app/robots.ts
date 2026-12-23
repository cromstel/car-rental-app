/* eslint-disable no-restricted-exports */
import type { MetadataRoute } from 'next';

const robots = (): MetadataRoute.Robots => {
  const baseUrl = process.env.BETTER_AUTH_URL || 'https://citcarrentals.com';

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/customer/', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
};

export default robots;
