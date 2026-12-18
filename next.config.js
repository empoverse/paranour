/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async headers() {
    // next.config can evaluate with NODE_ENV=production even under `next dev`
    // in some setups — treat anything non-production as uncacheable for /_next.
    const isProd = process.env.NODE_ENV === "production";
    // Immutable year-long /_next/static in local/dev caused webpack
    // "Cannot read properties of undefined (reading 'call')" when RSC
    // payloads referenced module ids missing from stale browser chunks.
    const nextAssetCache = isProd
      ? "public, max-age=31536000, immutable"
      : "no-store, must-revalidate";

    return [
      {
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/_next/:path*",
        headers: [{ key: "Cache-Control", value: nextAssetCache }],
      },
      {
        source: "/favicon.png",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        // Static PWA manifest (public/) — avoid on-demand route compile in
        // `next dev` that races RSC Lazy hydration under webpack HMR.
        source: "/manifest.webmanifest",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600" },
          { key: "Content-Type", value: "application/manifest+json" },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Dev HTML must not be cached either — stale documents pin old chunk maps.
      ...(!isProd
        ? [
            {
              source: "/:path*",
              headers: [
                { key: "Cache-Control", value: "no-store, must-revalidate" },
              ],
            },
          ]
        : []),
    ];
  },
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client", "prisma", "bcryptjs"],
    // lucide barrel optimize caused flaky HMR module ids (factory undefined)
    // when Fast Refresh was disrupted — leave icons as normal imports.
  },
};

module.exports = nextConfig;
