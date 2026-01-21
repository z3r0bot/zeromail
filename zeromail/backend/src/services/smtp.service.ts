/**
 * SMTP Service
 * Handles sending emails via SMTP (MailHog for development)
 */

import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

// SMTP configuration
const SMTP_HOST = process.env.SMTP_HOST || "localhost";
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "1025", 10);
const SMTP_SECURE = process.env.SMTP_SECURE === "true";
const SMTP_USER = process.env.SMTP_USER || undefined;
const SMTP_PASS = process.env.SMTP_PASS || undefined;
const SMTP_FROM = process.env.SMTP_FROM || "noreply@zerodomain.co";

// Create transporter
const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_SECURE, // true for 465, false for other ports
  auth: SMTP_USER && SMTP_PASS
    ? {
        user: SMTP_USER,
        pass: SMTP_PASS,
      }
    : undefined,
  // For development with MailHog
  ignoreTLS: true,
});

/**
 * Send email via SMTP
 * @param to Recipient email addresses
 * @param subject Email subject (encrypted)
 * @param body Email body (encrypted)
 * @param from Sender email address
 * @param attachments Optional attachments
 */
export const sendEmail = async (
  to: string[],
  subject: string,
  body: string,
  from: string,
  attachments?: Array<{
    filename: string;
    content: string;
    contentType: string;
  }>
): Promise<{ messageId: string; accepted: string[]; rejected: string[] }> => {
  try {
    const mailOptions = {
      from: `${from} <${SMTP_FROM}>`,
      to: to.join(", "),
      subject: `[Encrypted] ${subject.substring(0, 50)}...`, // Truncated for SMTP
      text: body, // Encrypted body
      html: `<pre>${body}</pre>`, // Encrypted body in HTML
      attachments: attachments?.map((att) => ({
        filename: att.filename,
        content: att.content,
        contentType: att.contentType,
      })),
    };

    const info = await transporter.sendMail(mailOptions);

    return {
      messageId: info.messageId || "",
      accepted: (info.accepted || []).map((addr) =>
        typeof addr === "string" ? addr : addr.address
      ),
      rejected: (info.rejected || []).map((addr) =>
        typeof addr === "string" ? addr : addr.address
      ),
    };
  } catch (error) {
    console.error("SMTP send error:", error);
    throw new Error(`Failed to send email: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
};

/**
 * Verify SMTP connection
 */
export const verifySMTPConnection = async (): Promise<boolean> => {
  try {
    await transporter.verify();
    return true;
  } catch (error) {
    console.error("SMTP verification failed:", error);
    return false;
  }
};

/**
 * Get SMTP configuration info (for debugging)
 */
export const getSMTPInfo = () => {
  return {
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    from: SMTP_FROM,
    authenticated: !!(SMTP_USER && SMTP_PASS),
  };
};
