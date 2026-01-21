/**
 * Email Controller
 * Handles email-related HTTP requests
 */

import { Request, Response } from "express";
import {
  createEmail,
  getEmailById,
  listEmails,
  updateEmail,
  deleteEmail,
  markAsRead,
  markAsUnread,
  toggleStarred,
  moveToFolder,
  getEmailCounts,
} from "../services/email.service";
import { sendEmail } from "../services/smtp.service";
import { getUserByEmail } from "../services/auth.service";
import { createAuditLog, getIpAddress, getUserAgent } from "../services/audit.service";
import {
  CreateEmailRequest,
  UpdateEmailRequest,
  EmailQueryParams,
} from "../types/email.types";

/**
 * Create draft email
 * POST /api/v1/emails/draft
 */
export const createDraft = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const data: CreateEmailRequest = {
      to: req.body.to || [],
      cc: req.body.cc,
      bcc: req.body.bcc,
      subjectEncrypted: req.body.subjectEncrypted || "",
      bodyEncrypted: req.body.bodyEncrypted || "",
      attachments: req.body.attachments,
      folder: "drafts",
    };

    const email = await createEmail(req.user.id, data);

    await createAuditLog({
      userId: req.user.id,
      eventType: "email_created",
      eventAction: "draft_created",
      metadata: {
        emailId: email.id,
        folder: email.folder,
      },
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
    });

    res.status(201).json({
      success: true,
      data: { email },
    });
  } catch (error) {
    console.error("Create draft error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create draft",
      },
    });
  }
};

/**
 * Send email
 * POST /api/v1/emails/send
 */
export const sendEmailEndpoint = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const { to, cc, bcc, subjectEncrypted, bodyEncrypted, attachments } =
      req.body;

    // Get sender email from user
    const user = await getUserByEmail(req.user.email);
    if (!user) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "User not found",
        },
      });
      return;
    }

    // Create email record
    const emailData: CreateEmailRequest = {
      to,
      cc,
      bcc,
      subjectEncrypted,
      bodyEncrypted,
      attachments,
      folder: "sent",
    };

    const email = await createEmail(req.user.id, {
      ...emailData,
      folder: "sent",
    });

    // Update from address
    await updateEmail(req.user.id, email.id, {
      folder: "sent",
    });

    // Send via SMTP
    try {
      const smtpResult = await sendEmail(
        to,
        subjectEncrypted,
        bodyEncrypted,
        user.email,
        attachments?.map((att: { encryptedData: string; filename: string; contentType: string }) => ({
          filename: att.filename,
          content: att.encryptedData,
          contentType: att.contentType,
        }))
      );

      // Update email with sent timestamp
      await updateEmail(req.user.id, email.id, {
        folder: "sent",
      });

      await createAuditLog({
        userId: req.user.id,
        eventType: "email_sent",
        eventAction: "email_delivered",
        metadata: {
          emailId: email.id,
          recipients: to,
          messageId: smtpResult.messageId,
        },
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      });

      res.status(200).json({
        success: true,
        data: {
          email,
          smtp: {
            messageId: smtpResult.messageId,
            accepted: smtpResult.accepted,
            rejected: smtpResult.rejected,
          },
        },
      });
    } catch (smtpError) {
      // Email created but sending failed
      await createAuditLog({
        userId: req.user.id,
        eventType: "email_send_failed",
        eventAction: "smtp_error",
        metadata: {
          emailId: email.id,
          error: smtpError instanceof Error ? smtpError.message : "Unknown error",
        },
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      });

      res.status(500).json({
        success: false,
        error: {
          code: "SMTP_ERROR",
          message: "Email created but failed to send",
        },
        data: { email },
      });
    }
  } catch (error) {
    console.error("Send email error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to send email",
      },
    });
  }
};

/**
 * List emails
 * GET /api/v1/emails
 */
export const listEmailsEndpoint = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const params: EmailQueryParams = {
      folder: req.query.folder as EmailQueryParams["folder"],
      isRead:
        req.query.isRead === "true"
          ? true
          : req.query.isRead === "false"
          ? false
          : undefined,
      isStarred:
        req.query.isStarred === "true"
          ? true
          : req.query.isStarred === "false"
          ? false
          : undefined,
      page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
      limit: req.query.limit
        ? parseInt(req.query.limit as string, 10)
        : undefined,
      search: req.query.search as string | undefined,
    };

    const result = await listEmails(req.user.id, params);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("List emails error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to list emails",
      },
    });
  }
};

/**
 * Get single email
 * GET /api/v1/emails/:id
 */
export const getEmail = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const emailId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!emailId) {
      res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Email ID is required",
        },
      });
      return;
    }
    const email = await getEmailById(req.user.id, emailId);

    if (!email) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { email },
    });
  } catch (error) {
    console.error("Get email error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get email",
      },
    });
  }
};

/**
 * Update email
 * PATCH /api/v1/emails/:id
 */
export const updateEmailEndpoint = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const emailIdParam = req.params.id;
    const emailId = Array.isArray(emailIdParam) ? emailIdParam[0] : emailIdParam;
    if (!emailId || typeof emailId !== "string") {
      res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Email ID is required",
        },
      });
      return;
    }

    const data: UpdateEmailRequest = {
      folder: req.body.folder,
      isRead: req.body.isRead,
      isStarred: req.body.isStarred,
    };

    const email = await updateEmail(req.user.id, emailId, data);

    if (!email) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { email },
    });
  } catch (error) {
    console.error("Update email error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update email",
      },
    });
  }
};

/**
 * Delete email
 * DELETE /api/v1/emails/:id
 */
export const deleteEmailEndpoint = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const emailId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!emailId) {
      res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Email ID is required",
        },
      });
      return;
    }
    const permanent = req.query.permanent === "true";
    const deleted = await deleteEmail(req.user.id, emailId, permanent);

    if (!deleted) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
      return;
    }

    await createAuditLog({
      userId: req.user.id,
      eventType: "email_deleted",
      eventAction: permanent ? "permanent_delete" : "moved_to_trash",
      metadata: {
        emailId: emailId,
        permanent,
      },
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
    });

    res.status(200).json({
      success: true,
      message: permanent ? "Email permanently deleted" : "Email moved to trash",
    });
  } catch (error) {
    console.error("Delete email error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to delete email",
      },
    });
  }
};

/**
 * Mark email as read
 * POST /api/v1/emails/:id/read
 */
export const markEmailAsRead = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const emailId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!emailId) {
      res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Email ID is required",
        },
      });
      return;
    }
    const email = await markAsRead(req.user.id, emailId);

    if (!email) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { email },
    });
  } catch (error) {
    console.error("Mark as read error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to mark email as read",
      },
    });
  }
};

/**
 * Toggle starred status
 * POST /api/v1/emails/:id/star
 */
export const toggleStar = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const emailId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!emailId) {
      res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Email ID is required",
        },
      });
      return;
    }
    const email = await toggleStarred(req.user.id, emailId);

    if (!email) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Email not found",
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { email },
    });
  } catch (error) {
    console.error("Toggle star error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to toggle star",
      },
    });
  }
};

/**
 * Get email counts by folder
 * GET /api/v1/emails/counts
 */
export const getCounts = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
      return;
    }

    const counts = await getEmailCounts(req.user.id);

    res.status(200).json({
      success: true,
      data: { counts },
    });
  } catch (error) {
    console.error("Get counts error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get email counts",
      },
    });
  }
};
