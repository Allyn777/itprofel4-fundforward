import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "18mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "mtncpvdrtpevtybsmlrp.supabase.co",
        pathname: "/storage/v1/object/sign/**",
      },
    ],
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
