const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const path = require("path");

// Usage: node scripts/add_user.js <username> <password> [role]
// role defaults to 'viewer' and can be 'admin', 'moderator' or 'viewer'

const username = process.argv[2];
const password = process.argv[3];
const role = process.argv[4] || "viewer";

if (!username || !password) {
  console.error("Usage: node scripts/add_user.js <username> <password> [role]");
  process.exit(1);
}

if (!["admin", "moderator", "viewer"].includes(role)) {
  console.error("Role must be one of: 'admin', 'moderator', 'viewer'");
  process.exit(1);
}

const dbPath = path.resolve(__dirname, "..", "database.db");
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Failed to open database:", err.message);
    process.exit(1);
  }
});

const hashed = bcrypt.hashSync(password, 10);

const sql =
  "INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)";

db.run(sql, [username, hashed, role], function (err) {
  if (err) {
    console.error("Error inserting user:", err.message);
    process.exit(1);
  }
  if (this.changes === 0) {
    console.log("User already exists (no changes):", username);
  } else {
    console.log("User created:", username, "role:", role);
  }
  db.close();
});
