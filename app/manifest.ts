import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WePAX",
    short_name: "WePAX",
    description: "Sistema operativo del ristorante",
    start_url: "/admin/mobile",
    scope: "/",
    display: "standalone",
    background_color: "#F7F3EA",
    theme_color: "#155E63",
    orientation: "portrait",
    icons: [
      {
        src: "/brand/wepax-mark-mobile.png",
        sizes: "1024x1024",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}