/**
 * Authentication Service
 * Handles password hashing with Argon2id (state-of-the-art)
 * and user authentication logic
 */

import argon2 from "argon2";
import User from "../models/user.model";
import { RegisterRequest, LoginRequest } from "../types/auth.types";

/**
 * Argon2id configuration - Production-grade security
 * Memory: 64MB (prevents GPU attacks)
 * Time: 3 iterations (balance between security and performance)
 * Parallelism: 4 threads
 */
const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id, // Best resistance to both GPU and side-channel attacks
  memoryCost: 65536, // 64MB
  timeCost: 3, // 3 iterations
  parallelism: 4, // 4 threads
  hashLength: 32, // 32 bytes output
};

/**
 * Hash password with Argon2id
 * @param password Plain text password
 * @returns Object with hash and salt (salt is embedded in Argon2 hash)
 */
export const hashPassword = async (
  password: string
): Promise<{ hash: string; salt: string }> => {
  if (!password || password.length < 8) {
    throw new Error("Password must be at least 8 characters long");
  }

  try {
    // Argon2id automatically generates and embeds salt
    const hash = await argon2.hash(password, ARGON2_OPTIONS);

    // For compatibility with schema, we extract a "salt" identifier
    // In reality, Argon2 embeds salt in the hash string
    const salt = hash.substring(0, 29); // First 29 chars are version/salt info

    return { hash, salt };
  } catch (error) {
    console.error("Password hashing error:", error);
    throw new Error("Failed to hash password");
  }
};

/**
 * Verify password against hash
 * @param password Plain text password
 * @param hash Argon2id hash
 * @returns true if password matches
 */
export const verifyPassword = async (
  password: string,
  hash: string
): Promise<boolean> => {
  try {
    return await argon2.verify(hash, password);
  } catch (error) {
    console.error("Password verification error:", error);
    return false;
  }
};

/**
 * Register a new user
 * @param data Registration data
 * @returns Created user (without sensitive fields)
 */
export const registerUser = async (
  data: RegisterRequest
): Promise<ReturnType<User["toJSON"]>> => {
  // Check if user already exists
  const existingUser = await User.findOne({
    where: {
      email: data.email.toLowerCase().trim(),
    },
  });

  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  // Check username uniqueness
  const existingUsername = await User.findOne({
    where: {
      username: data.username.toLowerCase().trim(),
    },
  });

  if (existingUsername) {
    throw new Error("Username already taken");
  }

  // Hash password
  const { hash, salt } = await hashPassword(data.password);

  // Create user
  const user = await User.create({
    username: data.username.toLowerCase().trim(),
    email: data.email.toLowerCase().trim(),
    passwordHash: hash,
    salt,
    publicKey: data.publicKey || null,
    encryptedPrivateKey: data.encryptedPrivateKey || null,
    twofaEnabled: false,
    isActive: true,
  });

  // Return user without sensitive data (toJSON already removes them)
  return user.toJSON();
};

/**
 * Authenticate user with email and password
 * @param data Login credentials
 * @returns User if authenticated, null otherwise
 */
export const authenticateUser = async (
  data: LoginRequest
): Promise<User | null> => {
  // Find user by email
  const user = await User.findOne({
    where: {
      email: data.email.toLowerCase().trim(),
    },
  });

  if (!user) {
    // Don't reveal if email exists (security best practice)
    return null;
  }

  // Check if account is active
  if (!user.isActive) {
    return null;
  }

  // Verify password
  const isValid = await verifyPassword(data.password, user.passwordHash);

  if (!isValid) {
    return null;
  }

  return user;
};

/**
 * Get user by ID (for token verification)
 * @param userId User UUID
 * @returns User or null
 */
export const getUserById = async (userId: string): Promise<User | null> => {
  return User.findByPk(userId);
};

/**
 * Get user by email
 * @param email User email
 * @returns User or null
 */
export const getUserByEmail = async (email: string): Promise<User | null> => {
  return User.findOne({
    where: {
      email: email.toLowerCase().trim(),
    },
  });
};
