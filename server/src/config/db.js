const mysql = require("mysql2/promise");
require("dotenv").config();

/**
 * Production MySQL 8.0+ Connection Pool
 * Connects to `hadiyaZoneAdministration` using environment variables.
 */
const DB_NAME = process.env.DB_NAME || "hadiyaZoneAdministration";

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  timezone: "Z",
  decimalNumbers: true,
});

/**
 * Verifies database connectivity on server startup.
 */
async function verifyDatabaseConnection() {
  let connection;
  try {
    connection = await pool.getConnection();
    console.log(`✅ MySQL Database connected successfully: ${DB_NAME}`);
  } catch (error) {
    console.error("❌ MySQL Database connection failed:", error.message);
    process.exit(1);
  } finally {
    if (connection) connection.release();
  }
}

/**
 * Runs an async callback inside an explicit MySQL transaction.
 * Automatically commits on success and rolls back on any thrown error.
 */
async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Ignore secondary rollback error
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  verifyDatabaseConnection,
  withTransaction,
};
