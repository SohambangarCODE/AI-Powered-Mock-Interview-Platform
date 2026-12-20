/**
 * Shared resume upload middleware for /api/resume/analyze and
 * /api/readiness/resume, so both endpoints accept the same files and return
 * the same JSON errors.
 */

const multer = require("multer");
const path = require("path");

// Vercel rejects request bodies over 4.5 MB (413 FUNCTION_PAYLOAD_TOO_LARGE)
// before Express sees them — with no CORS headers, so the browser would only
// report a CORS error. 4 MB leaves room for the multipart overhead.
const MAX_FILE_SIZE_MB = 4;

// Only formats the extraction pipeline can genuinely read: PDF, or plain text.
// A .docx would be accepted as a zip archive and analysed as binary garbage, so
// it is rejected with a clear message instead.
const ALLOWED_EXTENSIONS = [".pdf", ".txt"];
const ALLOWED_MIMETYPES = [
  "application/pdf",
  "text/plain",
  "application/octet-stream", // some browsers send this for a valid .pdf
];

const upload = multer({
  // Files are parsed in memory and never written to disk — nothing to clean up
  // and no path handling to get wrong.
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    // The extension is checked as well as the mimetype: mimetype is
    // client-supplied and trivially spoofed.
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return cb(
        new Error(
          `Unsupported file type. Upload a ${ALLOWED_EXTENSIONS.join(" or ")} file.`,
        ),
        false,
      );
    }
    if (!ALLOWED_MIMETYPES.includes(file.mimetype)) {
      return cb(new Error("Unsupported file type."), false);
    }
    cb(null, true);
  },
});

/**
 * Run multer with its errors turned into JSON. Without this, an oversized file
 * hits Express's default handler and the browser gets an error the upload UI
 * cannot display.
 */
const acceptResume = (req, res, next) => {
  upload.single("resume")(req, res, (err) => {
    if (!err) return next();

    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        error: `File is too large. Maximum size is ${MAX_FILE_SIZE_MB}MB.`,
      });
    }
    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
      return res
        .status(400)
        .json({ error: 'Upload a single file in the "resume" field.' });
    }
    return res.status(400).json({ error: err.message || "Upload failed." });
  });
};

module.exports = { acceptResume, MAX_FILE_SIZE_MB, ALLOWED_EXTENSIONS };
