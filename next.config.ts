import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // small Docker image for the VPS
  async redirects() {
    return [{ source: "/benchmark", destination: "/", permanent: true }];
  },
  async headers() {
    const csp = [
      "default-src 'self'", "img-src 'self' data: https://*.paddle.com", "style-src 'self' 'unsafe-inline' https://cdn.paddle.com",
      "script-src 'self' 'unsafe-inline' https://cdn.paddle.com", "connect-src 'self' https://*.paddle.com",
      "frame-src https://*.paddle.com", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
    ].join("; ");
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        { key: "Strict-Transport-Security", value: "max-age=15552000; includeSubDomains" },
        ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: csp }] : []),
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
