const express = require("express");
const session = require("express-session");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
const port = 3000;

// Database setup
const db = new sqlite3.Database("database.db");

// Create tables
db.serialize(() => {
  // Users table with roles
  db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT,
        role TEXT CHECK(role IN ('admin', 'moderator', 'viewer'))
    )`);

  // Punishments table
  db.run(`CREATE TABLE IF NOT EXISTS punishments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        target_user TEXT,
        punishment_type TEXT,
        reason TEXT,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

  // Insert default admin user (password: admin123)
  const defaultAdmin = {
    username: "admin",
    password: bcrypt.hashSync("admin123", 10),
    role: "admin",
  };

  db.run(
    "INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)",
    [defaultAdmin.username, defaultAdmin.password, defaultAdmin.role]
  );
});

// Middleware
app.use(express.json());
app.use(express.static("public"));
app.use(
  session({
    secret: "your-secret-key",
    resave: false,
    saveUninitialized: false,
  })
);

// Authentication middleware
const auth = (req, res, next) => {
  if (req.session.user) {
    next();
  } else {
    res.status(401).json({ error: "Unauthorized" });
  }
};

// Login route
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  console.log("Login request for:", username);
  db.get("SELECT * FROM users WHERE username = ?", [username], (err, user) => {
    if (err) {
      console.error("DB error during login:", err);
      return res.status(500).json({ error: "Database error" });
    }
    if (!user) {
      console.log("Login failed: user not found for", username);
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const match = bcrypt.compareSync(password, user.password);
    console.log("Password match for", username, ":", match);
    if (!match) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
    };
    console.log("Login success for", username, "role", user.role);
    res.json({ username: user.username, role: user.role });
  });
});

// Get punishments
app.get("/api/punishments", (req, res) => {
  db.all(
    "SELECT * FROM punishments ORDER BY created_at DESC",
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }
      res.json(rows);
    }
  );
});

// Add punishment (requires authentication)
app.post("/api/punishments", auth, (req, res) => {
  const { target_user, punishment_type, reason } = req.body;
  const created_by = req.session.user.username;

  db.run(
    "INSERT INTO punishments (target_user, punishment_type, reason, created_by) VALUES (?, ?, ?, ?)",
    [target_user, punishment_type, reason, created_by],
    function (err) {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }
      res.json({ id: this.lastID });
    }
  );
});

// Edit punishment (admin only)
app.put("/api/punishments/:id", auth, (req, res) => {
  if (req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }

  const { target_user, punishment_type, reason } = req.body;

  db.run(
    "UPDATE punishments SET target_user = ?, punishment_type = ?, reason = ? WHERE id = ?",
    [target_user, punishment_type, reason, req.params.id],
    (err) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }
      res.json({ success: true });
    }
  );
});

// Delete punishment (admin only)
app.delete("/api/punishments/:id", auth, (req, res) => {
  if (req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }

  db.run("DELETE FROM punishments WHERE id = ?", [req.params.id], (err) => {
    if (err) {
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ success: true });
  });
});

// Add new user (admin only)
app.post("/api/users", auth, (req, res) => {
  if (req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }

  const { username, password, role } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
    [username, hashedPassword, role],
    (err) => {
      if (err) {
        return res.status(500).json({ error: "Database error" });
      }
      res.json({ success: true });
    }
  );
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
