const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const dbPath = path.resolve(__dirname, "..", "database.db");
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error("Failed to open DB:", err.message);
    process.exit(1);
  }
});

function getColumns(cb) {
  db.all("PRAGMA table_info('users')", [], (err, cols) => {
    if (err) return cb(err);
    const names = cols.map((c) => c.name);
    cb(null, names);
  });
}

getColumns((err, cols) => {
  if (err) {
    console.error("Error fetching columns:", err.message);
    process.exit(1);
  }
  console.log("users table columns:", cols.join(", "));
  const want = [
    "id",
    "username",
    "role",
    "password",
    "can_add",
    "can_edit",
    "can_remove",
  ];
  const sel = want.filter((c) => cols.includes(c)).join(", ");
  db.all(`SELECT ${sel} FROM users`, [], (err, rows) => {
    if (err) {
      console.error("Query error:", err.message);
      process.exit(1);
    }
    console.log("Users in DB:");
    rows.forEach((r) => console.log(JSON.stringify(r)));
    db.close();
  });
});
