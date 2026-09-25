import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Question images are served from the Supabase Storage bucket
    // `question-images` (<project-ref>.supabase.co/storage/v1/...).
    remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co' }],
  },
  experimental: {
    // Bulk Figural mengirim CSV + ZIP (maks 50 MB) via Server Action.
    serverActions: { bodySizeLimit: '64mb' },
  },
};

export default nextConfig;
