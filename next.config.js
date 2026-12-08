/** @type {import('next').NextConfig} */
//
// CherylCare is a fully client-side app: every page is a client component that
// talks to Firebase Auth/Firestore directly from the browser. Nothing needs a
// Node.js server, so we build a pure static export (`out/`). On Vercel this
// means pages are served straight from the CDN and no Serverless/Fluid
// function is deployed at all -> zero Fluid Active CPU, and bot traffic
// (404 scans, POST/Server-Action probes, RSC requests) can no longer wake a
// function.
//
// Things that are NOT available with `output: 'export'` and must not be added
// without revisiting this decision: middleware/proxy, API route handlers,
// Server Actions, `cookies()`/`headers()`, ISR/revalidate, next/image
// optimisation, and `headers`/`redirects`/`rewrites` in this file
// (security headers and redirects live in vercel.json instead).
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
}

module.exports = nextConfig
