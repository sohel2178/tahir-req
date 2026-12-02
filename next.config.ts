import nextPWA from "next-pwa";

const withPWA = nextPWA({
  dest: "public",
  register: true,
  skipWaiting: true,
  clientsClaim: true,
  disable: process.env.NODE_ENV === "development",
  // keep source maps / build manifests out of the precache so each deploy
  // re-downloads fewer files on every installed client
  buildExcludes: [/app-build-manifest\.json$/, /\.map$/],
  // FCM background + click handlers live inside the single /sw.js registration
  importScripts: ["/firebase-messaging-sw.js"],
});

const YEAR = "public, max-age=31536000, immutable";
const MONTH = "public, max-age=2592000";

const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // Vercel serves public/ files with max-age=0 by default, so every view
  // revalidates (and each 304 counts as a CDN request). Cache them in the browser.
  async headers() {
    return [
      { source: "/vehicles/:path*", headers: [{ key: "Cache-Control", value: YEAR }] },
      { source: "/icons/:path*", headers: [{ key: "Cache-Control", value: YEAR }] },
      { source: "/car.png", headers: [{ key: "Cache-Control", value: MONTH }] },
    ];
  },
};

export default withPWA(nextConfig);
