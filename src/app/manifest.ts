import type { MetadataRoute } from "next";
import { STORE } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: STORE.name,
    short_name: "paranour",
    description:
      "Paranour à Tétouan — parapharmacie, bien-être et essentiels. Paiement à la livraison au Maroc.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "browser"],
    orientation: "portrait-primary",
    background_color: "#f7f4ef",
    theme_color: "#2f4f44",
    lang: "fr",
    id: "/",
    categories: ["shopping", "lifestyle", "health"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
