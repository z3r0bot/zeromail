/**
 * Authentication Middleware
 * JWT token verification and user authentication
 */

import { Request, Response, NextFunction } from "express";
import { verifyToken, isTokenRevoked } from "../services/session.service";
import { getUserById } from "../services/auth.service";

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
      };
      token?: {
        jti: string;
        type: string;
      };
    }
  }
}

/**
 * Authenticate JWT token middleware
 * Verifies token and attaches user to request
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication token required",
        },
      });
      return;
    }

    const token = authHeader.substring(7); // Remove "Bearer " prefix

    // Verify token
    const payload = verifyToken(token);

    if (!payload) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid or expired token",
        },
      });
      return;
    }

    // Check if token is revoked (logout)
    const revoked = await isTokenRevoked(payload.jti);

    if (revoked) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Token has been revoked",
        },
      });
      return;
    }

    // Verify token type (must be access token)
    if (payload.type !== "access") {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid token type",
        },
      });
      return;
    }

    // Get user from database
    const user = await getUserById(payload.userId);

    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "User not found or inactive",
        },
      });
      return;
    }

    // Attach user and token info to request
    req.user = {
      id: user.id,
      email: user.email,
    };

    req.token = {
      jti: payload.jti,
      type: payload.type,
    };

    next();
  } catch (error) {
    console.error("Authentication error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Authentication failed",
      },
    });
  }
};

/**
 * Optional authentication middleware
 * Attaches user if token is valid, but doesn't require it
 */
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      const payload = verifyToken(token);

      if (payload && payload.type === "access") {
        const revoked = await isTokenRevoked(payload.jti);
        if (!revoked) {
          const user = await getUserById(payload.userId);
          if (user && user.isActive) {
            req.user = {
              id: user.id,
              email: user.email,
            };
            req.token = {
              jti: payload.jti,
              type: payload.type,
            };
          }
        }
      }
    }

    next();
  } catch {
    // Ignore errors in optional auth
    next();
  }
};
