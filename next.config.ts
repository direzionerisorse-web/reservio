import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/preview", destination: "/admin" },
        { source: "/preview/calendar", destination: "/admin/calendar" },
        { source: "/preview/reservations/new", destination: "/admin/form" },
        { source: "/preview/reservations", destination: "/admin/reservations" },
        { source: "/preview/reservations/manage", destination: "/admin/reservations/manage" },
        { source: "/preview/events/new", destination: "/admin/events/new" },
        { source: "/preview/events", destination: "/admin/events" },
        { source: "/preview/customers", destination: "/admin/customers" },
        { source: "/preview/slots", destination: "/admin/time-slots" },
        { source: "/preview/:path*", destination: "/admin/:path*" },
      ],
    };
  },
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
