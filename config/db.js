// --- File: config/db.js ---
// Responsibility: Establish and manage the MongoDB connection via Mongoose.
// This module is imported once at application startup (server.js).
// It does NOT export a connection object; Mongoose manages the connection pool
// globally, so models can be used anywhere after this module runs.

const mongoose = require('mongoose');

/**
 * connectDB
 * Connects to MongoDB using the URI stored in the MONGO_URI environment variable.
 * - Uses async/await for clean error handling.
 * - Calls process.exit(1) on failure so the app does not silently start
 *   without a database connection (fail-fast principle).
 *
 * Mongoose options used:
 *   (none needed for Mongoose 7+; the legacy option flags are deprecated)
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);

    console.log(`✅  MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌  MongoDB Connection Error: ${error.message}`);
    // Exit with failure code — the process manager (e.g. PM2, Docker) can restart
    process.exit(1);
  }
};

module.exports = connectDB;
