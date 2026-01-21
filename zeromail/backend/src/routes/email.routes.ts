/**
 * Email Routes
 * Email management endpoints
 */

import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  createDraft,
  sendEmailEndpoint,
  listEmailsEndpoint,
  getEmail,
  updateEmailEndpoint,
  deleteEmailEndpoint,
  markEmailAsRead,
  toggleStar,
  getCounts,
} from "../controllers/email.controller";
import {
  validateCreateEmail,
  validateDraftEmail,
  validateUpdateEmail,
  validateSendEmail,
} from "../middleware/email-validation.middleware";

const router = Router();

// All email routes require authentication
router.use(authenticate);

/**
 * POST /api/v1/emails/draft
 * Create a draft email
 */
router.post("/draft", validateDraftEmail, createDraft);

/**
 * POST /api/v1/emails/send
 * Send an email
 */
router.post("/send", validateSendEmail, sendEmailEndpoint);

/**
 * GET /api/v1/emails
 * List emails with filtering and pagination
 */
router.get("/", listEmailsEndpoint);

/**
 * GET /api/v1/emails/counts
 * Get email counts by folder
 */
router.get("/counts", getCounts);

/**
 * GET /api/v1/emails/:id
 * Get a single email
 */
router.get("/:id", getEmail);

/**
 * PATCH /api/v1/emails/:id
 * Update email (folder, read status, starred)
 */
router.patch("/:id", validateUpdateEmail, updateEmailEndpoint);

/**
 * DELETE /api/v1/emails/:id
 * Delete email (moves to trash by default, use ?permanent=true for permanent delete)
 */
router.delete("/:id", deleteEmailEndpoint);

/**
 * POST /api/v1/emails/:id/read
 * Mark email as read
 */
router.post("/:id/read", markEmailAsRead);

/**
 * POST /api/v1/emails/:id/star
 * Toggle starred status
 */
router.post("/:id/star", toggleStar);

export default router;
