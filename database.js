const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync("store.db");

// Create the products table if it doesn't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    name TEXT UNIQUE,
    price INTEGER,
    stock INTEGER
  )
`);

// Add our starting drinks (skips any already there)
const add = db.prepare(
  "INSERT OR IGNORE INTO products (name, price, stock) VALUES (?, ?, ?)"
);
add.run("Martell", 8000, 20);
add.run("Captain Morgan", 1200, 15);
add.run("Dallas", 120, 8);
add.run("Don Julio", 6500, 10);
db.exec(`
  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY,
    product_id INTEGER,
    quantity INTEGER,
    amount INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);
db.exec(`
  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY, username TEXT UNIQUE, salt TEXT, hash TEXT
  )
`);
try {
  db.exec("ALTER TABLE sales ADD COLUMN employee TEXT");
} catch (error) {} // the column already exists
module.exports = db;