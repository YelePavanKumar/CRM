import type { NextConfig } from "next";

// next.config.js
const nextConfig: import("next").NextConfig = {
  /** Hide the bottom-left Next.js / Turbopack dev badge (route info, issue count). */
  devIndicators: false,
  experimental: {
    allowedOrigins: ['http://192.168.1.90:3000'],
  },
};

module.exports = nextConfig;

export default nextConfig;
