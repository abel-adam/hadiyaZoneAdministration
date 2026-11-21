const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");

/**
 * One-Time Secure CLI Seeder for the Initial Hadiya Zone Super Administrator.
 * Run in terminal inside `server/`:
 *   node src/utils/seedAdmins.js
 *
 * Required environment variables (in `server/.env`) for first initialization:
 *   SEED_ADMIN_NAME, SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
 */
async function seedInitialSuperAdmin() {
  try {
    console.log("🔐 Checking initial Super Administrator status...");

    // 1. Fetch SUPER_ADMIN Role ID
    const [roles] = await pool.execute(
      `SELECT id FROM roles WHERE role_name = 'SUPER_ADMIN' LIMIT 1`,
    );
    const superAdminRoleId = roles[0]?.id;

    if (!superAdminRoleId) {
      throw new Error(
        "SUPER_ADMIN role is missing. Please run database/hadiya_zone_administration.sql in MySQL first.",
      );
    }

    // 2. Check whether an initial SUPER_ADMIN already exists (never overwrite existing accounts)
    const [existingAdmins] = await pool.execute(
      `SELECT id, email, username FROM users WHERE role_id = ? LIMIT 1`,
      [superAdminRoleId],
    );

    if (existingAdmins.length > 0) {
      console.log(
        `ℹ️  Super Administrator already exists (${existingAdmins[0].email}). Skipping initialization without modifying existing accounts.`,
      );
      process.exit(0);
    }

    // 3. Require explicit environment variables (no hardcoded default credentials)
    const fullName = process.env.SEED_ADMIN_NAME?.trim();
    const username = process.env.SEED_ADMIN_USERNAME?.trim();
    const email = process.env.SEED_ADMIN_EMAIL?.trim();
    const password = process.env.SEED_ADMIN_PASSWORD;

    if (!fullName || !username || !email || !password) {
      throw new Error(
        "Missing required Super Admin seed environment variables (SEED_ADMIN_NAME, SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD).",
      );
    }

    // 4. Ensure at least one Department exists
    const [deptRows] = await pool.execute(`SELECT id FROM departments LIMIT 1`);
    let defaultDeptId = deptRows[0]?.id || null;

    if (!defaultDeptId) {
      const [insDept] = await pool.execute(
        `INSERT INTO departments (office_name, slug, sector_category, head_name, address, phone, email, status)
         VALUES ('Zone Communication Affairs', 'zone-communication-affairs', 'Administrative Sector',
                 'W/ro Tigist Lombo', 'Main Administration Plaza, Hosaena', '+251 46 555 2000', 'info@hadiyazone.gov.et', 'ACTIVE')`,
      );
      defaultDeptId = insDept.insertId;
      console.log("✅ Created default department: Zone Communication Affairs");
    }

    // 5. Check if email or username is already taken before inserting
    const [duplicateRows] = await pool.execute(
      `SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1`,
      [email, username],
    );
    if (duplicateRows.length > 0) {
      console.log(
        `ℹ️  An account with email "${email}" or username "${username}" already exists. Skipping creation.`,
      );
      process.exit(0);
    }

    // 6. Hash initial password and insert the initial SUPER_ADMIN
    const passwordHash = await bcrypt.hash(password, 10);

    await pool.execute(
      `INSERT INTO users (full_name, username, email, password_hash, role_id, department_id, status)
       VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')`,
      [fullName, username, email, passwordHash, superAdminRoleId, defaultDeptId],
    );

    console.log(`✅ Initialized SUPER_ADMIN account: ${email} (@${username})`);
    console.log(
      "🎉 Initial Super Administrator created. You can now remove SEED_ADMIN_PASSWORD from server/.env and sign in.",
    );
    process.exit(0);
  } catch (error) {
    console.error("❌ Seeding failed:", error.message);
    process.exit(1);
  }
}

seedInitialSuperAdmin();
