import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nourish Loop",
    short_name: "Nourish Loop",
    description:
      "Discover recipes, organize meals and make everyday food choices easier with Nourish Loop.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f8f2",
    theme_color: "#194c3b",
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
