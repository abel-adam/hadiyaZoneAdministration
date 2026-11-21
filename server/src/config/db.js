const mysql = require("mysql2/promise");
require("dotenv").config();

/**
 * Production MySQL 8.0+ Connection Pool
 * Connects to `hadiyaZoneAdministration` using environment variables.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "hadiyaZoneAdministration",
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
    console.log(
      "✅ MySQL Database connected successfully: hadiyaZoneAdministration",
    );
  } catch (error) {
    console.error("❌ MySQL Database connection failed:", error.message);
    process.exit(1);
  } finally {
    if (connection) connection.release();
  }
}

module.exports = {
  pool,
  verifyDatabaseConnection,
};
