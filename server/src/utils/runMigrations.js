const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const mysql = require("mysql2/promise");

function splitSqlStatements(sql) {
  const statements = [];
  let buffer = "";
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (!inSingleQuote && !inDoubleQuote && ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }

    if (!inSingleQuote && !inDoubleQuote && ch === "/" && next === "*") {
      i += 2;
      while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i++;
      i++;
      continue;
    }

    if (!inDoubleQuote && ch === "'" && sql[i - 1] !== "\\") {
      if (inSingleQuote && next === "'") {
        buffer += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
    } else if (!inSingleQuote && ch === '"' && sql[i - 1] !== "\\") {
      inDoubleQuote = !inDoubleQuote;
    }

    if (!inSingleQuote && !inDoubleQuote && ch === ";") {
      const trimmed = buffer.trim();
      if (trimmed) statements.push(trimmed);
      buffer = "";
      continue;
    }

    buffer += ch;
  }

  const tail = buffer.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function ensureMigrationsTable(connection) {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(120) PRIMARY KEY,
      checksum VARCHAR(64) NOT NULL,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function applyMigrationFile(connection, filePath) {
  const sql = fs.readFileSync(filePath, "utf8");
  const checksum = crypto.createHash("sha256").update(sql).digest("hex");
  const version = path.basename(filePath);

  const [existing] = await connection.query(
    `SELECT version, checksum FROM schema_migrations WHERE version = ? LIMIT 1`,
    [version],
  );

  if (existing.length > 0 && existing[0].checksum === checksum) {
    console.log(`⏭️  Skipping already-applied migration: ${version}`);
    return false;
  }

  const statements = splitSqlStatements(sql);
  for (const stmt of statements) {
    await connection.query(stmt);
  }

  await connection.query(
    `INSERT INTO schema_migrations (version, checksum)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE checksum = VALUES(checksum), applied_at = CURRENT_TIMESTAMP`,
    [version, checksum],
  );
  return true;
}

async function run() {
  const dbName = process.env.DB_NAME || "hadiyaZoneAdministration";
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: dbName,
  });

  try {
    await ensureMigrationsTable(connection);
    const migrationsDir = path.resolve(__dirname, "../../../database/migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      console.log(`Checking migration ${file} on ${dbName}...`);
      const applied = await applyMigrationFile(connection, filePath);
      if (applied) {
        console.log(`✅ Applied ${file}`);
      }
    }
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  run()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Migration failed:", err.message);
      process.exit(1);
    });
}

module.exports = { run };
