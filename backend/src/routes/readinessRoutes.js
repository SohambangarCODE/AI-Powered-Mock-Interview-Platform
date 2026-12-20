const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/rbacMiddleware");
const {
  getConfig,
  uploadResume,
  getLatest,
  generateAssessment,
  getHistory,
  getSkillAssessments,
  startSkillAssessment,
  submitSkillAssessment,
} = require("../controllers/readinessController");

const { acceptResume } = require("../middleware/resumeUpload");

// Every route requires a valid token — same middleware as the rest of the app.
router.use(authMiddleware);

// All readiness routes require readiness.read permission (Student role)
router.get("/config",              requirePermission("readiness.read"),  getConfig);
router.get("/latest",              requirePermission("readiness.read"),  getLatest);
router.get("/history",             requirePermission("readiness.read"),  getHistory);
router.post("/resume",             requirePermission("readiness.read"),  acceptResume, uploadResume);
router.post("/generate",           requirePermission("readiness.read"),  generateAssessment);

router.get("/assessment",          requirePermission("readiness.read"),  getSkillAssessments);
router.post("/assessment/start",   requirePermission("readiness.read"),  startSkillAssessment);
router.post("/assessment/submit",  requirePermission("readiness.read"),  submitSkillAssessment);

module.exports = router;
