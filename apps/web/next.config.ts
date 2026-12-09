import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@justshadi/shared",
    "@justshadi/db",
    "@justshadi/matching",
    "@justshadi/kundli",
  ],
  async redirects() {
    return [
      { source: "/search.php", destination: "/search", permanent: true },
      { source: "/membership.php", destination: "/membership", permanent: true },
      { source: "/elite.php", destination: "/elite", permanent: true },
      { source: "/about.php", destination: "/about", permanent: true },
      { source: "/how-it-works.php", destination: "/how-it-works", permanent: true },
      { source: "/success-stories.php", destination: "/success-stories", permanent: true },
      { source: "/safety.php", destination: "/safety", permanent: true },
      { source: "/faq.php", destination: "/faq", permanent: true },
      { source: "/contact.php", destination: "/contact", permanent: true },
      { source: "/careers.php", destination: "/careers", permanent: true },
      { source: "/kundli-matching.php", destination: "/kundli-matching", permanent: true },
      { source: "/free-kundli.php", destination: "/free-kundli", permanent: true },
      { source: "/manglik-dosha.php", destination: "/manglik-dosha", permanent: true },
      { source: "/biodata-maker.php", destination: "/biodata-maker", permanent: true },
      { source: "/compatibility-quiz.php", destination: "/compatibility-quiz", permanent: true },
      { source: "/wedding-budget.php", destination: "/wedding-budget", permanent: true },
      { source: "/pandit-santosh-shastri.php", destination: "/pandit-ji", permanent: true },
      { source: "/privacy.php", destination: "/privacy", permanent: true },
      { source: "/legal.php", destination: "/legal", permanent: true },
      { source: "/terms.php", destination: "/terms", permanent: true },
      { source: "/cookies.php", destination: "/cookies", permanent: true },
      { source: "/auth/login.php", destination: "/login", permanent: true },
      { source: "/auth/register.php", destination: "/register", permanent: true },
      { source: "/auth/forgot-password.php", destination: "/forgot-password", permanent: true },
      { source: "/app/upgrade.php", destination: "/app/upgrade", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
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
