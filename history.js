const db = require("./database");

db.exec(`
  CREATE TABLE IF NOT EXISTS sales_archive (
    id INTEGER, product_id INTEGER, quantity INTEGER, amount INTEGER, created_at TEXT,
    employee TEXT, payment TEXT, receipt TEXT, voided TEXT,
    archived_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

const columns = "id, product_id, quantity, amount, created_at, employee, payment, receipt, voided";

function erase(where, value) {
  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO sales_archive (" + columns + ") SELECT " + columns + " FROM sales WHERE " + where).run(value);
    const result = db.prepare("DELETE FROM sales WHERE " + where).run(value);
    db.exec("COMMIT");
    return result.changes;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function eraseOld() {
  erase("datetime(created_at) < datetime('now', ?)", "-6 months");
}

module.exports = function (app, ownerOnly) {
  eraseOld();
  setInterval(eraseOld, 24 * 60 * 60 * 1000);

  app.get("/api/history", ownerOnly, function (req, res) {
    res.json(db.prepare(`
      SELECT sales.id, products.name, sales.quantity, sales.amount, sales.employee,
             sales.payment, sales.voided,
             datetime(sales.created_at, '+3 hours') AS time
      FROM sales JOIN products ON products.id = sales.product_id
      ORDER BY sales.created_at DESC
    `).all());
  });

  app.delete("/api/history/sale/:id", ownerOnly, function (req, res) {
    const count = erase("id = ?", Number(req.params.id));
    res.json({ message: count + " sale erased" });
  });

  app.delete("/api/history/month/:month", ownerOnly, function (req, res) {
    const count = erase("strftime('%Y-%m', created_at, '+3 hours') = ?", req.params.month);
    res.json({ message: count + " sales erased" });
  });
};