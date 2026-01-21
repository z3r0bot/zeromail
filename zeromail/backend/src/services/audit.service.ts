/**
 * Audit Service
 * Logs security events for compliance and monitoring
 */

import sequelize from "../config/database";

interface AuditLogData {
  userId?: string | null;
  eventType: string;
  eventAction?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Create audit log entry
 * @param data Audit log data
 */
export const createAuditLog = async (data: AuditLogData): Promise<void> => {
  try {
    await sequelize.query(
      `INSERT INTO audit_logs (user_id, event_type, event_action, metadata, ip_address, user_agent, created_at)
       VALUES (:userId, :eventType, :eventAction, :metadata::jsonb, :ipAddress, :userAgent, NOW())`,
      {
        replacements: {
          userId: data.userId || null,
          eventType: data.eventType,
          eventAction: data.eventAction || null,
          metadata: JSON.stringify(data.metadata || {}),
          ipAddress: data.ipAddress || null,
          userAgent: data.userAgent || null,
        },
      }
    );
  } catch (error) {
    // Don't throw - audit logging should never break the app
    console.error("Failed to create audit log:", error);
  }
};

/**
 * Extract IP address from request
 */
export const getIpAddress = (req: { ip?: string; headers?: Record<string, string | string[] | undefined> }): string | undefined => {
  // Check X-Forwarded-For header (if behind proxy)
  const forwarded = req.headers?.["x-forwarded-for"];
  if (forwarded) {
    const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    return ips?.split(",")[0]?.trim();
  }

  // Check X-Real-IP header
  const realIp = req.headers?.["x-real-ip"];
  if (realIp) {
    return Array.isArray(realIp) ? realIp[0] : realIp;
  }

  // Fallback to req.ip
  return req.ip;
};

/**
 * Extract User-Agent from request
 */
export const getUserAgent = (req: { headers?: Record<string, string | string[] | undefined> }): string | undefined => {
  const ua = req.headers?.["user-agent"];
  return ua ? (Array.isArray(ua) ? ua[0] : ua) : undefined;
};
