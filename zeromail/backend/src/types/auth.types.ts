/**
 * Authentication Types
 * Type definitions for auth-related operations
 */

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  publicKey: string;
  encryptedPrivateKey: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: {
    id: string;
    username: string;
    email: string;
    publicKey: string | null;
    twofaEnabled: boolean;
    createdAt: Date;
  };
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface TokenPayload {
  userId: string;
  email: string;
  jti: string; // JWT ID for revocation
  type: "access" | "refresh";
}

export interface SessionData {
  userId: string;
  email: string;
  ipAddress?: string;
  userAgent?: string;
}
