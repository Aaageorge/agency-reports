import webpackLib from "next/dist/compiled/webpack/webpack-lib.js";
const { NormalModuleReplacementPlugin } = webpackLib;
import { withSentryConfig } from "@sentry/nextjs/config";

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ["recharts", "lucide-react", "framer-motion"],
    instrumentationHook: true,
  },
  webpack: (config) => {
    // pptxgenjs dynamic-imports node: builtins (fs/https) on its Node.js
    // file-writing path, which is dead code in the browser. Webpack can't
    // resolve the node: scheme for client bundles, so strip the scheme —
    // the bare specifiers then resolve to false via fallback / browser field.
    config.plugins.push(
      new NormalModuleReplacementPlugin(/^node:/, (resource) => {
        resource.request = resource.request.replace(/^node:/, "");
      })
    );
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      https: false,
      http: false,
      os: false,
    };
    return config;
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      // Next.js injects inline bootstrap scripts; 'unsafe-eval' kept for dev HMR
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://embed.tawk.to https://js.stripe.com https://cdn.jsdelivr.net https://*.tawk.to",
      "style-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com https://embed.tawk.to https://*.tawk.to",
      "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://embed.tawk.to https://*.tawk.to",
      "img-src 'self' data: https: blob: https://*.tawk.to",
      "font-src 'self' https://fonts.gstatic.com https://*.tawk.to",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://embed.tawk.to https://*.tawk.to wss://*.tawk.to wss://tawk.to https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io",
      "frame-src https://js.stripe.com https://embed.tawk.to https://tawk.link https://*.tawk.to",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
      {
        // Hashed build assets — safe to cache forever
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  // Source-map upload only runs when SENTRY_AUTH_TOKEN is set (CI/Vercel).
  silent: !process.env.CI,
  telemetry: false,
});
