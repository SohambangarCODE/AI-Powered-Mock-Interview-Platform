const express = require("express");
require("dotenv").config();
require("./config/env").validateEnv();

const cors = require("cors");
const helmet = require("helmet");

const connectDB = require("./config/db");
const { generalLimiter } = require("./middleware/rateLimitMiddleware");

const authRoutes = require("./routes/authRoutes");
const interviewRoutes = require("./routes/interviewRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const readinessRoutes = require("./routes/readinessRoutes");
const companyRoutes = require("./routes/companyRoutes");
const arenaRoutes = require("./routes/arenaRoutes");
const adminRoutes = require("./routes/adminRoutes");
const mentorRoutes = require("./routes/mentorRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const { seedDailyChallenges, seedWeeklyChallenges } = require("./controllers/arenaController");

const app = express();

/* -------------------- Trust Proxy (for IP detection behind Vercel/Nginx) ---- */

app.set("trust proxy", 1);

/* -------------------- Security Middleware ------------------------------------ */

// Helmet: sets security-relevant HTTP headers
app.use(helmet());

// CORS — restrict to known frontend origins
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:3000")
  .split(",")
  // Browsers send Origin without a trailing slash; strip any so an entry like
  // "https://site.vercel.app/" still matches.
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server (no origin) and known origins
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        callback(null, true);
      } else {
        // Logged so a missing ALLOWED_ORIGINS entry is obvious in the host's logs.
        console.warn(
          `CORS blocked origin "${origin}". Allowed: ${allowedOrigins.join(", ")}. ` +
            "Add it to ALLOWED_ORIGINS.",
        );
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// Global rate limiter applied to all routes
app.use(generalLimiter);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

/* -------------------- Health Routes ----------------------------------------- */

app.get("/", (req, res) => {
  res.status(200).send("backend is alive");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is healthy",
    timestamp: new Date().toISOString(),
  });
});

/* -------------------- Database Middleware ------------------------------------ */

// connectDB() checks the live connection state on every call (cheap when
// already connected), so a connection dropped between serverless invocations
// is re-opened instead of being trusted forever via a cached promise.
const ensureDatabaseConnection = async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection failed:", error.message);

    res.status(503).json({
      success: false,
      message: "Database is unavailable. Please try again shortly.",
    });
  }
};

/* -------------------- API Routes -------------------------------------------- */

// authRateLimiter is applied per-route inside authRoutes.js (login/register only)
app.use("/api/auth",       ensureDatabaseConnection, authRoutes);
app.use("/api/interviews", ensureDatabaseConnection, interviewRoutes);
app.use("/api/resume",     ensureDatabaseConnection, resumeRoutes);
app.use("/api/readiness",  ensureDatabaseConnection, readinessRoutes);
app.use("/api/companies",  ensureDatabaseConnection, companyRoutes);
app.use("/api/arena",      ensureDatabaseConnection, arenaRoutes);
app.use("/api/admin",      ensureDatabaseConnection, adminRoutes);
app.use("/api/mentor",     ensureDatabaseConnection, mentorRoutes);
app.use("/api/feedback",   ensureDatabaseConnection, feedbackRoutes);

/* -------------------- Error Handler ----------------------------------------- */

app.use((err, req, res, next) => {
  // CORS rejections are already logged (with the origin) in the cors() callback.
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({ success: false, message: "CORS policy violation." });
  }

  console.error("Unhandled application error:", err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

/* -------------------- Arena Challenge Seeding -------------------------------- */
// Non-blocking: seed today's daily challenges and this week's weekly challenges
// on every cold start. If they already exist the seed is a no-op (idempotent).
// Failures are logged and tolerated — the arena still works once seeds exist.
connectDB()
  .then(() => Promise.all([seedDailyChallenges(), seedWeeklyChallenges()]))
  .then(([daily, weekly]) => {
    console.log(
      `Arena challenges seeded — daily: ${daily.created} new, weekly: ${weekly.created} new`,
    );
  })
  .catch((error) => {
    console.error("Arena challenge seed failed:", error.message);
  });

/* -------------------- Vercel Export ----------------------------------------- */
// Production runs on Vercel, which imports this module and serves `app` as a
// serverless function (see vercel.json). No app.listen() happens there.

module.exports = app;

/* -------------------- Local Development (`npm run dev` / `npm start`) -------- */

if (require.main === module) {
  const PORT = process.env.PORT || 5000;

  // Listen immediately and never exit on a database failure. The DB connection
  // is opened by the seed above and retried on every API request
  // (ensureDatabaseConnection), so a bad MONGO_URI gives a clear 503 JSON
  // response instead of a dead server.
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });

  // A stray rejected promise must not take the whole server down.
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
  });
}