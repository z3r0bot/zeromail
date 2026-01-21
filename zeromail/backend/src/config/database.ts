import { Sequelize } from "sequelize";
import dotenv from "dotenv";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is not set in environment variables");
}

// Parse DATABASE_URL to extract SSL requirements
const isProduction = process.env.NODE_ENV === "production";

const sequelize = new Sequelize(DATABASE_URL, {
  logging: false,
  dialectOptions: {
    // SSL for production connections
    ssl: isProduction
      ? {
          require: true,
          rejectUnauthorized: true,
        }
      : false,
  },
  pool: {
    max: 20,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
  // Prevent SQL injection via query logging
  benchmark: false,
});

/**
 * Attempt to connect to the database with retry logic.
 * @param maxAttempts number of attempts before giving up
 * @param delayMs delay between attempts in milliseconds
 */
export const initializeDatabase = async (
  maxAttempts = 5,
  delayMs = 2000
): Promise<Sequelize> => {
  let attempt = 0;

  while (attempt < maxAttempts) {
    try {
      await sequelize.authenticate();
      console.log("✅ Database connected successfully");
      return sequelize;
    } catch (err) {
      attempt += 1;
      console.error(
        `Database connection failed (attempt ${attempt}/${maxAttempts}):`,
        err
      );

      if (attempt >= maxAttempts) {
        console.error("❌ Max connection attempts reached. Exiting.");
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw new Error("Failed to initialize database"); // should be unreachable
};

export default sequelize;

