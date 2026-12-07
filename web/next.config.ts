import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
// connect-src 'self' is what keeps artwork on the user's machine: the page has nowhere else to send it.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "font-src 'self'", "worker-src 'self' blob:",
  `connect-src 'self' data:${dev ? " ws:" : ""}`, "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/(.*)", headers: [{ key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "no-referrer" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] },
    { source: "/vendor/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
  ],
};
export default config;
