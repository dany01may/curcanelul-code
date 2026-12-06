import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async rewrites() {
    return [
      // Ruta dinamica /api/images/[id] nu este inclusa constant de build-ul
      // de productie Turbopack/standalone de pe Vercel; rescriem cererile
      // catre ruta colectie cu query ?id=, care serveste imaginile identic.
      // Rewrite ruleaza dupa rutele din filesystem, deci nu intrerapeste
      // niciodata ruta dinamica cand aceasta exista (ex. local).
      { source: "/api/images/:id", destination: "/api/images?id=:id" },
    ];
  },
};

export default nextConfig;
