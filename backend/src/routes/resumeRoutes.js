const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbacMiddleware");
const { acceptResume } = require("../middleware/resumeUpload");
const { analyzeResume } = require("../controllers/resumeController.js");

router.post(
  "/analyze",
  authMiddleware,
  requirePermission("resume.analyze"),
  acceptResume,
  analyzeResume,
);

module.exports = router;
