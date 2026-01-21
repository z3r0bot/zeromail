/**
 * Email Service
 * Handles email CRUD operations and folder management
 */

import Email from "../models/email.model";
import {
  CreateEmailRequest,
  UpdateEmailRequest,
  EmailQueryParams,
  EmailResponse,
  EmailListResponse,
  EmailFolder,
} from "../types/email.types";
import { Op } from "sequelize";
import sequelize from "../config/database";

/**
 * Create a new email (draft or sent)
 */
export const createEmail = async (
  userId: string,
  data: CreateEmailRequest
): Promise<EmailResponse> => {
  const email = await Email.create({
    userId,
    folder: data.folder || "drafts",
    isRead: false,
    isStarred: false,
    fromAddress: null, // Will be set when sending
    toAddresses: data.to.join(","),
    ccAddresses: data.cc?.join(",") || null,
    bccAddresses: data.bcc?.join(",") || null,
    subject: null, // Plaintext subject not stored (privacy)
    sentAt: data.folder === "sent" ? new Date() : null,
    encryptionVersion: "v1",
    encryptedSubject: data.subjectEncrypted,
    encryptedBody: data.bodyEncrypted,
    encryptedHeaders: null,
    encryptedAttachments: data.attachments
      ? (data.attachments as unknown as Record<string, unknown>)
      : null,
    encryptionKeyId: null,
    iv: null,
    authTag: null,
  });

  return emailToResponse(email);
};

/**
 * Get email by ID (user must own it)
 */
export const getEmailById = async (
  userId: string,
  emailId: string
): Promise<EmailResponse | null> => {
  const email = await Email.findOne({
    where: {
      id: emailId,
      userId,
    },
  });

  if (!email) {
    return null;
  }

  return emailToResponse(email);
};

/**
 * List emails with filtering and pagination
 */
export const listEmails = async (
  userId: string,
  params: EmailQueryParams
): Promise<EmailListResponse> => {
  const page = params.page || 1;
  const limit = Math.min(params.limit || 50, 100); // Max 100 per page
  const offset = (page - 1) * limit;

  const where: Record<string, unknown> = {
    userId,
  };

  if (params.folder) {
    where.folder = params.folder;
  }

  if (params.isRead !== undefined) {
    where.isRead = params.isRead;
  }

  if (params.isStarred !== undefined) {
    where.isStarred = params.isStarred;
  }

  // Basic search (searches in encrypted fields - limited functionality)
  if (params.search) {
    const searchCondition = {
      [Op.or]: [
        { encryptedSubject: { [Op.like]: `%${params.search}%` } },
        { encryptedBody: { [Op.like]: `%${params.search}%` } },
      ],
    };
    Object.assign(where, searchCondition);
  }

  const { rows, count } = await Email.findAndCountAll({
    where,
    limit,
    offset,
    order: [["sent_at", "DESC"], ["created_at", "DESC"]],
  });

  return {
    emails: rows.map(emailToResponse),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit),
  };
};

/**
 * Update email (folder, read status, starred)
 */
export const updateEmail = async (
  userId: string,
  emailId: string,
  data: UpdateEmailRequest
): Promise<EmailResponse | null> => {
  const email = await Email.findOne({
    where: {
      id: emailId,
      userId,
    },
  });

  if (!email) {
    return null;
  }

  if (data.folder !== undefined) {
    email.folder = data.folder;
  }

  if (data.isRead !== undefined) {
    email.isRead = data.isRead;
  }

  if (data.isStarred !== undefined) {
    email.isStarred = data.isStarred;
  }

  await email.save();

  return emailToResponse(email);
};

/**
 * Delete email (move to trash or permanent delete)
 */
export const deleteEmail = async (
  userId: string,
  emailId: string,
  permanent = false
): Promise<boolean> => {
  const email = await Email.findOne({
    where: {
      id: emailId,
      userId,
    },
  });

  if (!email) {
    return false;
  }

  if (permanent) {
    await email.destroy();
  } else {
    // Move to trash
    email.folder = "trash";
    await email.save();
  }

  return true;
};

/**
 * Mark email as read
 */
export const markAsRead = async (
  userId: string,
  emailId: string
): Promise<EmailResponse | null> => {
  return updateEmail(userId, emailId, { isRead: true });
};

/**
 * Mark email as unread
 */
export const markAsUnread = async (
  userId: string,
  emailId: string
): Promise<EmailResponse | null> => {
  return updateEmail(userId, emailId, { isRead: false });
};

/**
 * Toggle starred status
 */
export const toggleStarred = async (
  userId: string,
  emailId: string
): Promise<EmailResponse | null> => {
  const email = await Email.findOne({
    where: {
      id: emailId,
      userId,
    },
  });

  if (!email) {
    return null;
  }

  email.isStarred = !email.isStarred;
  await email.save();

  return emailToResponse(email);
};

/**
 * Move email to folder
 */
export const moveToFolder = async (
  userId: string,
  emailId: string,
  folder: EmailFolder
): Promise<EmailResponse | null> => {
  return updateEmail(userId, emailId, { folder });
};

/**
 * Get email count by folder
 */
export const getEmailCounts = async (
  userId: string
): Promise<Record<EmailFolder, number>> => {
  const result: Record<string, number> = {
    inbox: 0,
    sent: 0,
    drafts: 0,
    trash: 0,
    spam: 0,
    archive: 0,
  };

  // Get counts for each folder
  const folders: EmailFolder[] = ["inbox", "sent", "drafts", "trash", "spam", "archive"];
  
  for (const folder of folders) {
    const count = await Email.count({
      where: {
        userId,
        folder,
      },
    });
    result[folder] = count;
  }

  return result as Record<EmailFolder, number>;
};

/**
 * Convert Email model to response format
 */
const emailToResponse = (email: Email): EmailResponse => {
  return {
    id: email.id,
    userId: email.userId,
    folder: email.folder as EmailFolder,
    isRead: email.isRead,
    isStarred: email.isStarred,
    fromAddress: email.fromAddress,
    toAddresses: email.toAddresses,
    ccAddresses: email.ccAddresses,
    bccAddresses: email.bccAddresses,
    subject: email.subject,
    encryptedSubject: email.encryptedSubject,
    encryptedBody: email.encryptedBody,
    encryptedHeaders: email.encryptedHeaders,
    encryptedAttachments: email.encryptedAttachments as
      | EmailResponse["encryptedAttachments"]
      | null,
    sentAt: email.sentAt,
    createdAt: email.createdAt,
    updatedAt: email.updatedAt,
  };
};
