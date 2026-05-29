import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nora WePAX",
    short_name: "Nora",
    description: "Nora mobile per il servizio del ristorante",
    start_url: "/admin/mobile/nora",
    scope: "/admin/mobile/",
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