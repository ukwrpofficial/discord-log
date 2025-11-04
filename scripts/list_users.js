const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const dbPath = path.resolve(__dirname, "..", "database.db");
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error("Failed to open DB:", err.message);
    process.exit(1);
  }
});

db.all(
  "SELECT id, username, role, can_add, can_edit, can_remove, password FROM users",
  [],
  (err, rows) => {
    if (err) {
      console.error("Query error:", err.message);
      process.exit(1);
    }
    console.log("Users in DB:");
    rows.forEach((r) => {
      console.log(JSON.stringify(r));
    });
    db.close();
  }
);
