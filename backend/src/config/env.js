/**
 * Startup check for environment variables.
 *
 * Logs what is missing instead of letting it surface later as an opaque 500
 * (e.g. jsonwebtoken's "secretOrPrivateKey must have a value" on first login).
 * It does not exit the process: on Vercel that would turn a config mistake
 * into a crash loop with no useful response.
 */

const REQUIRED = {
  MONGO_URI: "MongoDB connection string — nothing works without it",
  JWT_SECRET: "secret used to sign login tokens — login/register will fail",
  GROQ_API_KEY: "Groq API key — interviews, resume analysis and readiness AI will fail",
};

const OPTIONAL_GROUPS = [
  {
    keys: ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"],
    note: "SMTP not configured — verification/reset emails are printed to the console instead of sent",
  },
];

function validateEnv() {
  const missing = Object.keys(REQUIRED).filter((key) => !process.env[key]);

  for (const key of missing) {
    console.error(`[env] Missing ${key}: ${REQUIRED[key]}`);
  }

  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    console.warn("[env] JWT_SECRET is shorter than 32 characters — use a long random value.");
  }

  for (const group of OPTIONAL_GROUPS) {
    if (group.keys.some((key) => !process.env[key])) {
      console.warn(`[env] ${group.note}`);
    }
  }

  if (process.env.ALLOW_ROLE_SWITCH === "true") {
    console.warn(
      "[env] ALLOW_ROLE_SWITCH=true — any user can make themselves Administrator. Never enable in production.",
    );
  }

  return missing;
}

module.exports = { validateEnv };
