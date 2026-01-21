/**
 * Email Validation Middleware
 * Zod schemas for email endpoints
 */

import { z } from "zod";
import { validate } from "./validation.middleware";

const emailFolderSchema = z.enum([
  "inbox",
  "sent",
  "drafts",
  "trash",
  "spam",
  "archive",
]);

const attachmentSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
  size: z.number().int().positive().max(50 * 1024 * 1024), // Max 50MB
  encryptedData: z.string().min(1),
  encryptionKeyId: z.string().optional(),
});

/**
 * Create email schema
 */
export const createEmailSchema = z.object({
  to: z
    .array(z.string().email())
    .min(1, "At least one recipient is required")
    .max(100, "Maximum 100 recipients"),
  cc: z.array(z.string().email()).max(100).optional(),
  bcc: z.array(z.string().email()).max(100).optional(),
  subjectEncrypted: z.string().min(1, "Encrypted subject is required"),
  bodyEncrypted: z.string().min(1, "Encrypted body is required"),
  attachments: z.array(attachmentSchema).max(10).optional(),
  folder: emailFolderSchema.optional(),
});

/**
 * Draft email schema (all fields optional)
 */
export const draftEmailSchema = z.object({
  to: z.array(z.string().email()).max(100).optional(),
  cc: z.array(z.string().email()).max(100).optional(),
  bcc: z.array(z.string().email()).max(100).optional(),
  subjectEncrypted: z.string().optional(),
  bodyEncrypted: z.string().optional(),
  attachments: z.array(attachmentSchema).max(10).optional(),
});

/**
 * Update email schema
 */
export const updateEmailSchema = z.object({
  folder: emailFolderSchema.optional(),
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
});

/**
 * Send email schema
 */
export const sendEmailSchema = z.object({
  to: z
    .array(z.string().email())
    .min(1, "At least one recipient is required")
    .max(100, "Maximum 100 recipients"),
  cc: z.array(z.string().email()).max(100).optional(),
  bcc: z.array(z.string().email()).max(100).optional(),
  subjectEncrypted: z.string().min(1, "Encrypted subject is required"),
  bodyEncrypted: z.string().min(1, "Encrypted body is required"),
  attachments: z.array(attachmentSchema).max(10).optional(),
});

/**
 * Query parameters schema
 */
export const emailQuerySchema = z.object({
  folder: emailFolderSchema.optional(),
  isRead: z
    .string()
    .transform((val) => val === "true")
    .optional(),
  isStarred: z
    .string()
    .transform((val) => val === "true")
    .optional(),
  page: z
    .string()
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val > 0, "Page must be a positive number")
    .optional(),
  limit: z
    .string()
    .transform((val) => parseInt(val, 10))
    .refine(
      (val) => !isNaN(val) && val > 0 && val <= 100,
      "Limit must be between 1 and 100"
    )
    .optional(),
  search: z.string().max(255).optional(),
});

/**
 * Validation middleware exports
 */
export const validateCreateEmail = validate(createEmailSchema);
export const validateDraftEmail = validate(draftEmailSchema);
export const validateUpdateEmail = validate(updateEmailSchema);
export const validateSendEmail = validate(sendEmailSchema);
export const validateEmailQuery = validate(emailQuerySchema);
