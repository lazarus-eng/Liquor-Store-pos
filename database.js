const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync("store.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY, name TEXT UNIQUE, price INTEGER, stock INTEGER
  );
  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY, product_id INTEGER, quantity INTEGER, amount INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY, username TEXT UNIQUE, salt TEXT, hash TEXT
  );
`);

["employee", "payment", "receipt", "voided"].forEach(function (column) {
  try {
    db.exec("ALTER TABLE sales ADD COLUMN " + column + " TEXT");
  } catch (error) {} // the column already exists
});

const add = db.prepare("INSERT OR IGNORE INTO products (name, price, stock) VALUES (?, ?, ?)");
add.run("Martell", 8000, 20);
add.run("Captain Morgan", 1200, 15);
add.run("Dallas", 120, 8);
add.run("Don Julio", 6500, 10);

module.exports = db;