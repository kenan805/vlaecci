/** @type {import('next').NextConfig} */
const nextConfig = {
  // Retired form URLs: a real 308 (instead of the old 200 + meta refresh, which chained
  // /konsultasiya -> /quiz -> /analiz) so links and search signals land on the analysis page.
  async redirects() {
    return [
      { source: '/konsultasiya', destination: '/analiz', permanent: true },
      { source: '/quiz', destination: '/analiz', permanent: true },
    ]
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'placehold.co', pathname: '/**' },
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
      { protocol: 'http', hostname: 'localhost', pathname: '/**' },
      { protocol: 'https', hostname: '**.public.blob.vercel-storage.com', pathname: '/**' },
      { protocol: 'https', hostname: 'files.catbox.moe', pathname: '/**' },
      { protocol: 'https', hostname: 'i.imgur.com', pathname: '/**' },
      { protocol: 'https', hostname: '**.public.blob.vercel-storage.com', pathname: '/**' },
    ],
  },
}

module.exports = nextConfig
