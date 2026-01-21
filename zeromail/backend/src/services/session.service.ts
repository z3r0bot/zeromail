/**
 * Session Service
 * Handles JWT token generation, validation, and Redis session management
 */

import jwt from "jsonwebtoken";
import crypto from "crypto";
import redis from "../config/redis";
import { TokenPayload, SessionData } from "../types/auth.types";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";
const REFRESH_TOKEN_EXPIRES_IN = "7d"; // 7 days for refresh tokens

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long");
}

/**
 * Generate JWT ID (jti) for token revocation
 */
const generateJti = (): string => {
  return crypto.randomBytes(16).toString("hex");
};

/**
 * Generate access token
 * @param userId User UUID
 * @param email User email
 * @returns Access token and JWT ID
 */
export const generateAccessToken = (
  userId: string,
  email: string
): { token: string; jti: string } => {
  const jti = generateJti();

  const payload: TokenPayload = {
    userId,
    email,
    jti,
    type: "access",
  };

  const token = jwt.sign(payload, JWT_SECRET as string, {
    expiresIn: JWT_EXPIRES_IN,
    issuer: "zeromail",
    audience: "zeromail-api",
  } as jwt.SignOptions);

  return { token, jti };
};

/**
 * Generate refresh token
 * @param userId User UUID
 * @param email User email
 * @returns Refresh token and JWT ID
 */
export const generateRefreshToken = (
  userId: string,
  email: string
): { token: string; jti: string } => {
  const jti = generateJti();

  const payload: TokenPayload = {
    userId,
    email,
    jti,
    type: "refresh",
  };

  const token = jwt.sign(payload, JWT_SECRET as string, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    issuer: "zeromail",
    audience: "zeromail-api",
  } as jwt.SignOptions);

  return { token, jti };
};

/**
 * Verify and decode JWT token
 * @param token JWT token
 * @returns Decoded payload or null if invalid
 */
export const verifyToken = (token: string): TokenPayload | null => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET as string, {
      issuer: "zeromail",
      audience: "zeromail-api",
    }) as TokenPayload;

    return decoded;
  } catch (error) {
    return null;
  }
};

/**
 * Store session in Redis
 * @param jti JWT ID
 * @param sessionData Session data
 * @param expiresIn Expiration time in seconds
 */
export const storeSession = async (
  jti: string,
  sessionData: SessionData,
  expiresIn: number
): Promise<void> => {
  const key = `session:${jti}`;
  await redis.setex(
    key,
    expiresIn,
    JSON.stringify(sessionData)
  );
};

/**
 * Get session from Redis
 * @param jti JWT ID
 * @returns Session data or null
 */
export const getSession = async (jti: string): Promise<SessionData | null> => {
  const key = `session:${jti}`;
  const data = await redis.get(key);

  if (!data) {
    return null;
  }

  try {
    return JSON.parse(data) as SessionData;
  } catch {
    return null;
  }
};

/**
 * Revoke session (logout)
 * @param jti JWT ID
 */
export const revokeSession = async (jti: string): Promise<void> => {
  const key = `session:${jti}`;
  await redis.del(key);
};

/**
 * Revoke all sessions for a user
 * @param userId User UUID
 */
export const revokeAllUserSessions = async (userId: string): Promise<void> => {
  // Get all session keys for this user
  const keys = await redis.keys(`session:*`);
  
  for (const key of keys) {
    const data = await redis.get(key);
    if (data) {
      try {
        const session = JSON.parse(data) as SessionData;
        if (session.userId === userId) {
          await redis.del(key);
        }
      } catch {
        // Skip invalid sessions
      }
    }
  }
};

/**
 * Check if token is revoked
 * @param jti JWT ID
 * @returns true if revoked
 */
export const isTokenRevoked = async (jti: string): Promise<boolean> => {
  const session = await getSession(jti);
  return session === null;
};

/**
 * Calculate expiration time in seconds
 * @param expiresIn JWT expiresIn string (e.g., "1d", "2h")
 * @returns Seconds until expiration
 */
export const getExpirationSeconds = (expiresIn: string): number => {
  const match = expiresIn.match(/^(\d+)([smhd])$/);
  if (!match) {
    return 86400; // Default 1 day
  }

  const value = parseInt(match[1] || "1", 10);
  const unit = match[2];

  switch (unit) {
    case "s":
      return value;
    case "m":
      return value * 60;
    case "h":
      return value * 60 * 60;
    case "d":
      return value * 24 * 60 * 60;
    default:
      return 86400;
  }
};
