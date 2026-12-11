/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Photo names are unique per upload, so a cached copy can be kept a month
    // (fewer trips to Blob storage).
    minimumCacheTTL: 2678400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
  },
};

module.exports = nextConfig;
