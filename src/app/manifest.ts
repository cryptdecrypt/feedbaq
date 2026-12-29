import type { MetadataRoute } from "next";

/** Lets the app be added to a phone's home screen and open full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Feedbaq",
    short_name: "Feedbaq",
    description: "Echora reviews, Kasora cashier and booking, Crewora staff and pay.",
    start_url: "/home",
    display: "standalone",
    background_color: "#f3f6f9",
    theme_color: "#ffffff",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
