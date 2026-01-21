import express, { Application, NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import crypto from "crypto";
import sequelize, { initializeDatabase } from "./config/database";
import redis from "./config/redis";
import authRoutes from "./routes/auth.routes";
import emailRoutes from "./routes/email.routes";

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = [
  "PORT",
  "DATABASE_URL",
  "REDIS_URL",
  "JWT_SECRET",
  "CORS_ORIGIN",
] as const;

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    // eslint-disable-next-line no-console
    console.error(`❌ Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

// Security: Validate JWT_SECRET strength
if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  // eslint-disable-next-line no-console
  console.error(
    "❌ JWT_SECRET must be at least 32 characters long for security"
  );
  process.exit(1);
}

// Security: Warn if using default JWT_SECRET in production
if (
  process.env.NODE_ENV === "production" &&
  process.env.JWT_SECRET === "changeme"
) {
  // eslint-disable-next-line no-console
  console.error(
    "❌ CRITICAL: JWT_SECRET is set to default value. Change it immediately!"
  );
  process.exit(1);
}

const app: Application = express();
const PORT = process.env.PORT || "3000";

// ============================================================================
// MIDDLEWARE
// ============================================================================

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    // Additional security headers
    xContentTypeOptions: true,
    xFrameOptions: { action: "deny" },
    xXssProtection: true,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    // Don't expose server info
    hidePoweredBy: true,
  })
);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Trust proxy for accurate IP (if behind reverse proxy)
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Rate limiting - apply to ALL routes for security
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: "Too many requests from this IP, please try again later.",
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting globally
app.use(apiLimiter);

// Request ID middleware for audit trails (privacy: no sensitive data logged)
app.use((req: Request, res: Response, next: NextFunction) => {
  // Generate request ID for tracking (not tied to user identity)
  const requestId = crypto.randomUUID();
  (req as Request & { requestId: string }).requestId = requestId;
  res.setHeader("X-Request-ID", requestId);
  next();
});

// Request logging (development only, sanitized)
if (process.env.NODE_ENV === "development") {
  app.use((req: Request, _res: Response, next: NextFunction) => {
    // Log only method, path, and request ID - NO sensitive headers or body
    // eslint-disable-next-line no-console
    console.log(
      `${new Date().toISOString()} - ${req.method} ${req.path} [${(req as Request & { requestId: string }).requestId}]`
    );
    next();
  });
}

// ============================================================================
// ROUTES
// ============================================================================

app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: "0.1.0",
  });
});

app.get("/api/v1", (_req: Request, res: Response) => {
  res.status(200).json({
    message: "ZeroMail API v1",
    documentation: "/api/v1/docs",
    endpoints: {
      auth: "/api/v1/auth",
      emails: "/api/v1/emails",
      users: "/api/v1/user",
    },
  });
});

// ============================================================================
// API ROUTES
// ============================================================================

// Authentication routes
app.use("/api/v1/auth", authRoutes);

// Email routes
app.use("/api/v1/emails", emailRoutes);

// TODO: Future routes
// app.use('/api/v1/user', userRoutes);

// ============================================================================
// ERROR HANDLING
// ============================================================================

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  // Log error (sanitized - no sensitive data)
  const errorMessage = err.message || "Unknown error";
  // eslint-disable-next-line no-console
  console.error("❌ Error:", {
    message: errorMessage,
    name: err.name,
    // Never log stack traces or sensitive data in production
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });

  const isDevelopment = process.env.NODE_ENV === "development";

  // Sanitize error message - never expose internal details
  let sanitizedMessage = "An unexpected error occurred";
  if (isDevelopment) {
    sanitizedMessage = errorMessage;
  } else if (err.name === "ValidationError") {
    sanitizedMessage = "Invalid input provided";
  } else if (err.name === "UnauthorizedError") {
    sanitizedMessage = "Authentication required";
  }

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: sanitizedMessage,
      // Only expose stack in development
      ...(isDevelopment && { stack: err.stack }),
    },
  });
});

// ============================================================================
// SERVER INITIALIZATION
// ============================================================================

const startServer = async () => {
  try {
    // Initialize database connection
    // eslint-disable-next-line no-console
    console.log("🔄 Connecting to database...");
    await initializeDatabase();

    // Redis connection is handled automatically via event listeners
    // Just verify it's ready
    await redis.ping();

    const server = app.listen(Number(PORT), () => {
      // eslint-disable-next-line no-console
      console.log("");
      // eslint-disable-next-line no-console
      console.log(
        "╔════════════════════════════════════════════════════════════╗"
      );
      // eslint-disable-next-line no-console
      console.log(
        "║                    🚀 ZeroMail API Server                 ║"
      );
      // eslint-disable-next-line no-console
      console.log(
        "╚════════════════════════════════════════════════════════════╝"
      );
      // eslint-disable-next-line no-console
      console.log("");
      // eslint-disable-next-line no-console
      console.log(`  Environment:  ${process.env.NODE_ENV}`);
      // eslint-disable-next-line no-console
      console.log(`  Port:         ${PORT}`);
      // eslint-disable-next-line no-console
      console.log(`  Health:       http://localhost:${PORT}/health`);
      // eslint-disable-next-line no-console
      console.log(`  API:          http://localhost:${PORT}/api/v1`);
      // eslint-disable-next-line no-console
      console.log("");
      // eslint-disable-next-line no-console
      console.log("  Status:       ✅ READY FOR REQUESTS");
      // eslint-disable-next-line no-console
      console.log("");
      // eslint-disable-next-line no-console
      console.log("  Press CTRL+C to stop");
      // eslint-disable-next-line no-console
      console.log("");
    });

    const shutdown = async (signal: string) => {
      // eslint-disable-next-line no-console
      console.log(`\n🛑 Received ${signal}, shutting down gracefully...`);

      server.close(async () => {
        // eslint-disable-next-line no-console
        console.log("✅ HTTP server closed");

        try {
          await sequelize.close();
          // eslint-disable-next-line no-console
          console.log("✅ Database connection closed");
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error("❌ Error closing database:", error);
        }

        // Close Redis connection
        try {
          await redis.quit();
          // eslint-disable-next-line no-console
          console.log("✅ Redis connection closed");
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error("❌ Error closing Redis:", error);
        }

        // eslint-disable-next-line no-console
        console.log("👋 Shutdown complete");
        process.exit(0);
      });

      setTimeout(() => {
        // eslint-disable-next-line no-console
        console.error("⚠️  Forced shutdown after timeout");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

startServer();

export default app;
