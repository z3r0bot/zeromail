/**
 * Auth Controller
 * Handles registration and login requests
 */

import { Request, Response } from "express";
import {
  registerUser,
  authenticateUser,
} from "../services/auth.service";
import {
  generateAccessToken,
  generateRefreshToken,
  storeSession,
  revokeSession,
  getExpirationSeconds,
} from "../services/session.service";
import { createAuditLog, getIpAddress, getUserAgent } from "../services/audit.service";
import { AuthResponse } from "../types/auth.types";

/**
 * Register new user
 * POST /api/v1/auth/register
 */
export const register = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { username, email, password, publicKey, encryptedPrivateKey } =
      req.body;

    // Register user
    const user = await registerUser({
      username,
      email,
      password,
      publicKey,
      encryptedPrivateKey,
    });

    // Generate tokens
    const { token: accessToken, jti: accessJti } = generateAccessToken(
      user.id,
      user.email
    );
    const { token: refreshToken, jti: refreshJti } = generateRefreshToken(
      user.id,
      user.email
    );

    // Store sessions in Redis
    const expiresIn = getExpirationSeconds(
      process.env.JWT_EXPIRES_IN || "1d"
    );
    const refreshExpiresIn = getExpirationSeconds("7d");

    await storeSession(
      accessJti,
      {
        userId: user.id,
        email: user.email,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      },
      expiresIn
    );

    await storeSession(
      refreshJti,
      {
        userId: user.id,
        email: user.email,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      },
      refreshExpiresIn
    );

    // Create audit log
    await createAuditLog({
      userId: user.id,
      eventType: "user_registered",
      eventAction: "registration_success",
      metadata: {
        username: user.username,
        email: user.email,
      },
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
    });

    // Response
    const response: AuthResponse = {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        publicKey: user.publicKey || null,
        twofaEnabled: user.twofaEnabled || false,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken,
      expiresIn,
    };

    res.status(201).json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error("Registration error:", error);

    // Create audit log for failed registration
    await createAuditLog({
      eventType: "user_registration_failed",
      eventAction: "registration_error",
      metadata: {
        error: error instanceof Error ? error.message : "Unknown error",
        email: req.body.email,
      },
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
    });

    if (error instanceof Error) {
      if (
        error.message === "User with this email already exists" ||
        error.message === "Username already taken"
      ) {
        res.status(409).json({
          success: false,
          error: {
            code: "CONFLICT",
            message: error.message,
          },
        });
        return;
      }

      if (error.message.includes("Password")) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: error.message,
          },
        });
        return;
      }
    }

    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Registration failed",
      },
    });
  }
};

/**
 * Login user
 * POST /api/v1/auth/login
 */
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Authenticate user
    const user = await authenticateUser({ email, password });

    if (!user) {
      // Create audit log for failed login
      await createAuditLog({
        eventType: "login_failed",
        eventAction: "authentication_failed",
        metadata: {
          email: email.toLowerCase().trim(),
          reason: "invalid_credentials",
        },
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      });

      // Don't reveal if email exists (security best practice)
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Invalid email or password",
        },
      });
      return;
    }

    // Generate tokens
    const { token: accessToken, jti: accessJti } = generateAccessToken(
      user.id,
      user.email
    );
    const { token: refreshToken, jti: refreshJti } = generateRefreshToken(
      user.id,
      user.email
    );

    // Store sessions in Redis
    const expiresIn = getExpirationSeconds(
      process.env.JWT_EXPIRES_IN || "1d"
    );
    const refreshExpiresIn = getExpirationSeconds("7d");

    await storeSession(
      accessJti,
      {
        userId: user.id,
        email: user.email,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      },
      expiresIn
    );

    await storeSession(
      refreshJti,
      {
        userId: user.id,
        email: user.email,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      },
      refreshExpiresIn
    );

    // Create audit log for successful login
    await createAuditLog({
      userId: user.id,
      eventType: "login_success",
      eventAction: "authentication_success",
      metadata: {
        email: user.email,
      },
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
    });

    // Response
    const response: AuthResponse = {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        publicKey: user.publicKey || null,
        twofaEnabled: user.twofaEnabled || false,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken,
      expiresIn,
    };

    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error("Login error:", error);

    // Create audit log for failed login
    await createAuditLog({
      eventType: "login_failed",
      eventAction: "login_error",
      metadata: {
        error: error instanceof Error ? error.message : "Unknown error",
        email: req.body.email,
      },
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
    });

    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Login failed",
      },
    });
  }
};

/**
 * Logout user
 * POST /api/v1/auth/logout
 */
export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.token?.jti) {
      // Revoke session
      await revokeSession(req.token.jti);

      // Create audit log
      await createAuditLog({
        userId: req.user?.id,
        eventType: "logout",
        eventAction: "session_revoked",
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req),
      });
    }

    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Logout failed",
      },
    });
  }
};

/**
 * Get current user profile
 * GET /api/v1/auth/me
 */
export const getMe = async (req: Request, res: Response): Promise<void> => {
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

    // Get fresh user data from database
    const { getUserById } = await import("../services/auth.service");
    const user = await getUserById(req.user.id);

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

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          publicKey: user.publicKey || null,
          twofaEnabled: user.twofaEnabled || false,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (error) {
    console.error("Get me error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to get user profile",
      },
    });
  }
};
