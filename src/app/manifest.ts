import type { MetadataRoute } from "next";
import { ne } from "@/i18n";

/** Web app manifest: lets learners install the app; offline support comes from /sw.js. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: ne.app.name,
    short_name: "EPS कोरियाली",
    description: ne.app.description,
    lang: "ne",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#0b8c80",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
