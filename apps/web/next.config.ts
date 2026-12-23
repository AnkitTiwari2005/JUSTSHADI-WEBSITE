import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
// Vercel's preview toolbar (vercel.live + its websocket) is only needed on preview/dev builds, never on the live site.
const allowVercelToolbar = !isProd || process.env.VERCEL_ENV === "preview";
const VL = allowVercelToolbar ? " https://vercel.live" : "";
const PUSHER = allowVercelToolbar ? " wss://ws-us3.pusher.com" : "";

const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isProd ? "" : " 'unsafe-eval'"} https://checkout.razorpay.com https://www.googletagmanager.com${VL}`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com${VL}${PUSHER}`,
  `frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com${VL}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "form-action 'self' https://api.razorpay.com",
].join("; ");

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      canvas: false,
    };
    return config;
  },
  transpilePackages: [
    "@justshadi/shared",
    "@justshadi/db",
    "@justshadi/matching",
    "@justshadi/kundli",
  ],
  async redirects() {
    return [
      { source: "/index.php", destination: "/", permanent: true },
      { source: "/search.php", destination: "/search", permanent: true },
      { source: "/membership.php", destination: "/membership", permanent: true },
      { source: "/plans.php", destination: "/membership", permanent: true },
      { source: "/pricing.php", destination: "/membership", permanent: true },
      { source: "/elite.php", destination: "/elite", permanent: true },
      { source: "/elite-matchmaking.php", destination: "/elite", permanent: true },
      { source: "/about.php", destination: "/about", permanent: true },
      { source: "/how-it-works.php", destination: "/how-it-works", permanent: true },
      { source: "/success-stories.php", destination: "/success-stories", permanent: true },
      { source: "/stories.php", destination: "/success-stories", permanent: true },
      { source: "/safety.php", destination: "/safety", permanent: true },
      { source: "/faq.php", destination: "/faq", permanent: true },
      { source: "/contact.php", destination: "/contact", permanent: true },
      { source: "/careers.php", destination: "/careers", permanent: true },
      { source: "/blog.php", destination: "/blog", permanent: true },
      { source: "/services.php", destination: "/services", permanent: true },
      { source: "/matrimony.php", destination: "/matrimony", permanent: true },
      { source: "/kundli-matching.php", destination: "/kundli-matching", permanent: true },
      { source: "/kundli.php", destination: "/kundli-matching", permanent: true },
      { source: "/free-kundli.php", destination: "/free-kundli", permanent: true },
      { source: "/manglik-dosha.php", destination: "/manglik-dosha", permanent: true },
      { source: "/biodata-maker.php", destination: "/biodata-maker", permanent: true },
      { source: "/compatibility-quiz.php", destination: "/compatibility-quiz", permanent: true },
      { source: "/wedding-budget.php", destination: "/wedding-budget", permanent: true },
      { source: "/pandit-santosh-shastri.php", destination: "/pandit-ji", permanent: true },
      { source: "/privacy.php", destination: "/privacy", permanent: true },
      { source: "/privacy-policy.php", destination: "/privacy", permanent: true },
      { source: "/legal.php", destination: "/legal", permanent: true },
      { source: "/terms.php", destination: "/terms", permanent: true },
      { source: "/terms-and-conditions.php", destination: "/terms", permanent: true },
      { source: "/refunds.php", destination: "/refunds", permanent: true },
      { source: "/refund-policy.php", destination: "/refunds", permanent: true },
      { source: "/cookies.php", destination: "/cookies", permanent: true },
      { source: "/auth/login.php", destination: "/login", permanent: true },
      { source: "/login.php", destination: "/login", permanent: true },
      { source: "/auth/register.php", destination: "/register", permanent: true },
      { source: "/register.php", destination: "/register", permanent: true },
      { source: "/auth/forgot-password.php", destination: "/forgot-password", permanent: true },
      { source: "/app/upgrade.php", destination: "/app/upgrade", permanent: true },
      { source: "/app/index.php", destination: "/app", permanent: true },
      { source: "/matrimony/community/agrawal", destination: "/matrimony/community/agarwal", permanent: true },
      { source: "/matrimony/community/aggarwal", destination: "/matrimony/community/agarwal", permanent: true },
      { source: "/matrimony/community/varshney", destination: "/matrimony/community/baniya", permanent: true },
      { source: "/matrimony/community/varshey", destination: "/matrimony/community/baniya", permanent: true },
      { source: "/matrimony/community/vaishya", destination: "/matrimony/community/baniya", permanent: true },
      { source: "/matrimony/community/arora", destination: "/matrimony/language/punjabi", permanent: true },
      { source: "/matrimony/community/punjabi", destination: "/matrimony/language/punjabi", permanent: true },
      { source: "/matrimony/community/digambar", destination: "/matrimony/religion/jain", permanent: true },
      { source: "/matrimony/community/shwetambar", destination: "/matrimony/religion/jain", permanent: true },
      { source: "/matrimony/state/delhi", destination: "/matrimony/state/delhi-ncr", permanent: true },
      { source: "/matrimony/state/new-delhi", destination: "/matrimony/state/delhi-ncr", permanent: true },
      { source: "/matrimony/state/noida", destination: "/matrimony/state/uttar-pradesh", permanent: true },
      { source: "/matrimony/state/gurugram", destination: "/matrimony/state/haryana", permanent: true },
      { source: "/matrimony/state/gurgaon", destination: "/matrimony/state/haryana", permanent: true },
      { source: "/matrimony/state/mumbai", destination: "/matrimony/state/maharashtra", permanent: true },
      { source: "/matrimony/state/bengaluru", destination: "/matrimony/state/karnataka", permanent: true },
      { source: "/matrimony/state/chennai", destination: "/matrimony/state/tamil-nadu", permanent: true },
      { source: "/matrimony/state/hyderabad", destination: "/matrimony/state/telangana", permanent: true },
      { source: "/matrimony/state/kolkata", destination: "/matrimony/state/west-bengal", permanent: true },
      { source: "/matrimony/state/jaipur", destination: "/matrimony/state/rajasthan", permanent: true },
      { source: "/matrimony/profession/doctor", destination: "/matrimony/profession/doctors", permanent: true },
      { source: "/matrimony/profession/engineer", destination: "/matrimony/profession/engineers", permanent: true },
      { source: "/matrimony/profession/lawyer", destination: "/matrimony/profession/lawyers", permanent: true },
      { source: "/matrimony/profession/ias-ips", destination: "/matrimony/profession/civil-services", permanent: true },
      { source: "/matrimony/nri/dubai", destination: "/matrimony/nri/uae", permanent: true },
      { source: "/matrimony/nri/england", destination: "/matrimony/nri/uk", permanent: true },
      { source: "/matrimony/community/:slug.php", destination: "/matrimony/community/:slug", permanent: true },
      { source: "/matrimony/state/:slug.php", destination: "/matrimony/state/:slug", permanent: true },
      { source: "/matrimony/religion/:slug.php", destination: "/matrimony/religion/:slug", permanent: true },
      { source: "/matrimony/language/:slug.php", destination: "/matrimony/language/:slug", permanent: true },
      { source: "/matrimony/profession/:slug.php", destination: "/matrimony/profession/:slug", permanent: true },
      { source: "/matrimony/nri/:slug.php", destination: "/matrimony/nri/:slug", permanent: true },
      { source: "/matrimony/special/:slug.php", destination: "/matrimony/special/:slug", permanent: true },
      { source: "/services/:slug.php", destination: "/services/:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
