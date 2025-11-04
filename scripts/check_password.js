const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const path = require("path");
const dbPath = path.resolve(__dirname, "..", "database.db");
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY);

const username = process.argv[2] || "admin";
const password = process.argv[3] || "admin123";

db.get(
  "SELECT password FROM users WHERE username = ?",
  [username],
  (err, row) => {
    if (err) {
      console.error("DB error", err.message);
      process.exit(1);
    }
    if (!row) {
      console.error("No such user:", username);
      process.exit(2);
    }
    const hash = row.password;
    const ok = bcrypt.compareSync(password, hash);
    console.log("username:", username, "password match:", ok);
    db.close();
  }
);
