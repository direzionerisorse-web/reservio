import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    // ⛔ Non bloccare il build se ci sono errori ESLint
    ignoreDuringBuilds: true,
  },

  typescript: {
    // opzionale — blocca il build se ci sono errori TS
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
