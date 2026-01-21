/**
 * Redis Configuration
 * Handles connection to Redis for session management and caching
 */

import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// Parse Redis URL for connection options
const redisConfig = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || "0", 10),
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  enableOfflineQueue: false,
  // Connection timeout
  connectTimeout: 10000,
  // Keep-alive
  keepAlive: 30000,
};

// Create Redis client
const redis = new Redis(REDIS_URL, redisConfig);

// Error handling
redis.on("error", (err) => {
  console.error("❌ Redis connection error:", err.message);
});

redis.on("connect", () => {
  console.log("🔄 Connecting to Redis...");
});

redis.on("ready", () => {
  console.log("✅ Redis connected successfully");
});

redis.on("close", () => {
  console.log("⚠️  Redis connection closed");
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  await redis.quit();
});

process.on("SIGINT", async () => {
  await redis.quit();
});

export default redis;
