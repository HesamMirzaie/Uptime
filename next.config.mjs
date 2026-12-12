/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.UPTIMEHQ_STANDALONE === "1" ? "standalone" : undefined,
  experimental: { goRoutes: true },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
};

export default nextConfig;
