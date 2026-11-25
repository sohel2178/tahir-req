import nextPWA from "next-pwa";

const withPWA = nextPWA({
  dest: "public",
  register: true,
  skipWaiting: true,
  clientsClaim: true,
  // FCM background + click handlers live inside the single /sw.js registration
  importScripts: ["/firebase-messaging-sw.js"],
});

const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default withPWA(nextConfig);
