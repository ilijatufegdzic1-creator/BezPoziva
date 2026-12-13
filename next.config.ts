import type { NextConfig } from "next";

const supabaseImagePattern = () => {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return [];
  try {
    const url = new URL(raw);
    const protocol = url.protocol.replace(":", "");
    if (protocol !== "http" && protocol !== "https") return [];
    return [
      {
        protocol,
        hostname: url.hostname,
        ...(url.port ? { port: url.port } : {}),
        pathname: "/storage/v1/object/public/**",
      },
    ] as const;
  } catch {
    return [];
  }
};

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Salon font files carry a content hash in their name.
        source: "/fonts/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [...supabaseImagePattern()],
    qualities: [70, 75, 90],
    // AVIF is about 20% smaller than WebP; browsers without it get WebP.
    formats: ["image/avif", "image/webp"],
    // Uploaded images get a new file name on every change, so a URL never
    // points at different content and optimized copies can live for 30 days.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
};

export default nextConfig;
