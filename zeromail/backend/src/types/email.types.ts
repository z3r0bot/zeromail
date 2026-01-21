/**
 * Email Types
 * Type definitions for email operations
 */

export type EmailFolder = "inbox" | "sent" | "drafts" | "trash" | "spam" | "archive";

export interface CreateEmailRequest {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subjectEncrypted: string;
  bodyEncrypted: string;
  attachments?: AttachmentData[];
  folder?: EmailFolder;
}

export interface DraftEmailRequest {
  to?: string[];
  cc?: string[];
  bcc?: string[];
  subjectEncrypted?: string;
  bodyEncrypted?: string;
  attachments?: AttachmentData[];
}

export interface UpdateEmailRequest {
  folder?: EmailFolder;
  isRead?: boolean;
  isStarred?: boolean;
}

export interface AttachmentData {
  filename: string;
  contentType: string;
  size: number;
  encryptedData: string;
  encryptionKeyId?: string;
}

export interface EmailResponse {
  id: string;
  userId: string;
  folder: EmailFolder;
  isRead: boolean;
  isStarred: boolean;
  fromAddress: string | null;
  toAddresses: string | null;
  ccAddresses: string | null;
  bccAddresses: string | null;
  subject: string | null;
  encryptedSubject: string | null;
  encryptedBody: string | null;
  encryptedHeaders: string | null;
  encryptedAttachments: AttachmentData[] | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailListResponse {
  emails: EmailResponse[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SendEmailRequest {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subjectEncrypted: string;
  bodyEncrypted: string;
  attachments?: AttachmentData[];
}

export interface EmailQueryParams {
  folder?: EmailFolder;
  isRead?: boolean;
  isStarred?: boolean;
  page?: number;
  limit?: number;
  search?: string;
}
