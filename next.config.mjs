import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const storefrontPages = [
      "/", "/products", "/products/:slug", "/collections/:collection", "/about", "/contact", "/delivery", "/privacy", "/terms",
      "/cookies", "/occasions", "/cart", "/checkout", "/checkout/success", "/wishlist", "/track-order",
      "/account", "/account/orders", "/account/settings", "/auth/login", "/auth/register",
      "/auth/forgot-password", "/auth/reset-password", "/auth/verify", "/auth/verify-pending",
    ];
    return { beforeFiles: storefrontPages.map(source => ({
      source,
      destination: source === "/" ? "/en" : "/en" + source,
    })) };
  },
  ...(process.env.APP_DOCKER_BUILD === "1" && { output: "standalone" }),
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  webpack: (config) => {
    // This suppresses the "canvas" import error which is a dependency of react-pdf
    config.resolve.alias.canvas = false;
    return config;
  },
  eslint: { ignoreDuringBuilds: false },
  typescript: { ignoreBuildErrors: false },
  reactStrictMode: true,
  outputFileTracingIncludes: {
    '/api/dashboard-report': ['./public/fonts/**/*'],
  },
  serverExternalPackages: ["pdfkit", "argon2"],

  images: {
    unoptimized: false,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/*/image/upload/**",
      },
    ],
    formats: ["image/avif", "image/webp"], //  AVIF first for best compression
    deviceSizes: [320, 432, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000, //  Long cache for images
    dangerouslyAllowSVG: false, //  Disable for security unless absolutely needed
    contentSecurityPolicy:
      "default-src 'self'; img-src * data: blob:; media-src * data: blob:; style-src 'self' 'unsafe-inline'; font-src *; frame-src *; connect-src *; script-src 'self' 'unsafe-inline';",
  },

  experimental: {
    turbo: {
      rules: {
        "*.svg": ["@svgr/webpack"], //  Optimize inline SVGs
      },
    },
    optimizePackageImports: [
      "lucide-react",
      "react-icons",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-toast",
      "@radix-ui/react-scroll-area",
      "framer-motion",
      "sonner",
      "@tanstack/react-query",
      "@apollo/client",
      "zustand",
      "date-fns",
    ],
    scrollRestoration: true, //  Better navigation UX
  },

  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
    styledComponents: true, //  If you use styled-components
  },

  compress: true,
  poweredByHeader: false, //  Hide "X-Powered-By" header
  generateEtags: true, //  Better caching
  httpAgentOptions: { keepAlive: true }, //  Improves API performance
};

export default async function configureNext(phase) {
  if (phase === "phase-development-server") {
    const { assertDevelopmentDatabaseEnvironment } = await import("./scripts/verify-development-db.mjs");
    assertDevelopmentDatabaseEnvironment(process.env);
  }

  return nextConfig;
}
