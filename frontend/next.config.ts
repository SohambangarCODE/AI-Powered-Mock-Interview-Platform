import type { NextConfig } from "next";

// Email verification is kept in the code but switched off by default
// (see lib/features.ts). While it is off, the /verify-email page is
// unreachable — old links land on the login page instead.
const emailVerificationEnabled =
  process.env.NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED === "true";

const nextConfig: NextConfig = {
  async redirects() {
    if (emailVerificationEnabled) return [];
    return [
      {
        source: "/verify-email",
        destination: "/login",
        // Temporary: the page comes back if the feature is switched on.
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
