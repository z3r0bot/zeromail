/**
 * Database Verification Script
 * Verifies that all tables exist and test data is present
 */

import { initializeDatabase } from "../config/database";
import dotenv from "dotenv";

dotenv.config();

const verifyDatabase = async () => {
  try {
    console.log("🔄 Connecting to database...");
    const sequelize = await initializeDatabase();

    console.log("\n📊 Verifying database schema...\n");

    // Get all tables
    const [tables] = await sequelize.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);

    const tableNames = (tables as { table_name: string }[]).map(
      (t) => t.table_name
    );

    console.log("✅ Tables found:", tableNames.join(", "));

    // Expected tables
    const expectedTables = ["users", "emails", "sessions", "audit_logs"];
    const missingTables = expectedTables.filter(
      (t) => !tableNames.includes(t)
    );

    if (missingTables.length > 0) {
      console.error("❌ Missing tables:", missingTables.join(", "));
      process.exit(1);
    }

    // Check row counts
    console.log("\n📈 Row counts:");
    for (const table of expectedTables) {
      const [result] = await sequelize.query(
        `SELECT COUNT(*) as count FROM ${table};`
      );
      const count = (result as { count: string }[])[0]?.count || "0";
      console.log(`  ${table}: ${count} rows`);
    }

    // Verify test user exists
    console.log("\n👤 Verifying test user...");
    const [users] = await sequelize.query(
      `SELECT id, username, email, is_active FROM users WHERE email = 'test@zerodomain.co';`
    );

    if (users.length === 0) {
      console.error("❌ Test user not found!");
      process.exit(1);
    }

    const user = users[0] as {
      id: string;
      username: string;
      email: string;
      is_active: boolean;
    };

    console.log("✅ Test user found:");
    console.log(`   ID: ${user.id}`);
    console.log(`   Username: ${user.username}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Active: ${user.is_active}`);

    // Check indexes
    console.log("\n🔍 Verifying indexes...");
    const [indexes] = await sequelize.query(`
      SELECT indexname, tablename 
      FROM pg_indexes 
      WHERE schemaname = 'public' 
      ORDER BY tablename, indexname;
    `);

    const indexCount = (indexes as { indexname: string }[]).length;
    console.log(`✅ Found ${indexCount} indexes`);

    console.log("\n✅ Database verification complete!");
    console.log("   All tables present");
    console.log("   Test user exists");
    console.log("   Indexes created\n");

    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error("❌ Database verification failed:", error);
    process.exit(1);
  }
};

verifyDatabase();
