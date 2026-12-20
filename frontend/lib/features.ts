/**
 * Feature switches read at build time. NEXT_PUBLIC_* values are baked into the
 * bundle, so redeploy after changing them on Vercel.
 */

/**
 * Email verification is kept in the code but switched off by default.
 * Must match EMAIL_VERIFICATION_ENABLED on the backend.
 */
export const EMAIL_VERIFICATION_ENABLED =
  process.env.NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED === "true";
