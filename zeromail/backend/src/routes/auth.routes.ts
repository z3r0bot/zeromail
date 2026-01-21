/**
 * Auth Routes
 * Authentication endpoints
 */

import { Router } from "express";
import { register, login, logout, getMe } from "../controllers/auth.controller";
import { validate } from "../middleware/validation.middleware";
import { registerSchema, loginSchema } from "../middleware/validation.middleware";
import { authenticate } from "../middleware/auth.middleware";
import rateLimit from "express-rate-limit";

const router = Router();

// Stricter rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: "Too many authentication attempts, please try again later.",
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * POST /api/v1/auth/register
 * Register new user
 */
router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  register
);

/**
 * POST /api/v1/auth/login
 * Login user
 */
router.post(
  "/login",
  authLimiter,
  validate(loginSchema),
  login
);

/**
 * POST /api/v1/auth/logout
 * Logout user (revoke token)
 */
router.post(
  "/logout",
  authenticate,
  logout
);

/**
 * GET /api/v1/auth/me
 * Get current user profile
 */
router.get(
  "/me",
  authenticate,
  getMe
);

export default router;
