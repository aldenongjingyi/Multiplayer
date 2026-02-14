import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "sunwaymalls.indoorcms.com",
      },
    ],
  },
};

export default nextConfig;
