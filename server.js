const session = require("express-session");
const express = require("express");
const crypto = require("crypto");
const db = require("./database");
require("./backup");
const app = express(); 

app.set("trust proxy", 1);
app.use(express.static("public"));
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { sameSite: "strict" }
}));

const attempts = new Map();
function limitTries(req, res, next) {
  const key = req.path + req.ip;
  const now = Date.now();
  let entry = attempts.get(key);
  if (!entry || now - entry.start > 15 * 60 * 1000) {
    entry = { count: 0, start: now };
    attempts.set(key, entry);
  }
  if (entry.count >= 5) {
    return res.status(429).json({ message: "Too many tries. Wait 15 minutes." });
  }
  entry.count++;
  res.on("finish", function () {
    if (res.statusCode === 200) attempts.delete(key);
  });
  next();
}

function scramble(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}
function ownerOnly(req, res, next) {
  if (req.session.isOwner) return next();
  res.status(401).json({ message: "Please log in" });
}
function employeeOnly(req, res, next) {
  if (req.session.employee) return next();
  res.status(401).json({ message: "Please log in as an employee" });
}
function goodNumbers(a, b) {
  return Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0;
}

app.post("/api/login", limitTries, function (req, res) {
  if (process.env.OWNER_PASSWORD && req.body.password === process.env.OWNER_PASSWORD) {
    req.session.isOwner = true;
    res.json({ message: "Logged in" });
  } else {
    res.status(401).json({ message: "Wrong password" });
  }
});

app.post("/api/employee-login", limitTries, function (req, res) {
  const { username, password } = req.body;
  const user = db.prepare("SELECT * FROM employees WHERE username = ?").get(String(username));
  if (user && scramble(String(password), user.salt) === user.hash) {
    req.session.employee = user.username;
    res.json({ message: "Logged in" });
  } else {
    res.status(401).json({ message: "Wrong username or password" });
  }
});

app.get("/api/me", employeeOnly, function (req, res) {
  res.json({ username: req.session.employee });
});

app.post("/api/logout", function (req, res) {
  req.session.destroy(function () {
    res.json({ message: "Logged out" });
  });
});

app.post("/api/employees", ownerOnly, function (req, res) {
  const { username, password } = req.body;
  if (!username || !password || password.length < 8) {
    return res.status(400).json({ message: "Enter a username and 8+ character password" });
  }
  const salt = crypto.randomBytes(16).toString("hex");
  try {
    db.prepare("INSERT INTO employees (username, salt, hash) VALUES (?, ?, ?)")
      .run(username, salt, scramble(password, salt));
    res.json({ message: "Employee added" });
  } catch (error) {
    res.status(400).json({ message: "That username is taken" });
  }
});

app.get("/api/products", function (req, res) {
  res.json(db.prepare("SELECT * FROM products").all());
});

app.post("/api/products", ownerOnly, function (req, res) {
  const { name, price, stock } = req.body;
  if (!name || !goodNumbers(price, stock)) {
    return res.status(400).json({ message: "Fill in all boxes correctly" });
  }
  try {
    db.prepare("INSERT INTO products (name, price, stock) VALUES (?, ?, ?)")
      .run(name, price, stock);
    res.json({ message: "Product added" });
  } catch (error) {
    res.status(400).json({ message: "That product already exists" });
  }
});

app.put("/api/products/:id", ownerOnly, function (req, res) {
  const { price, stock } = req.body;
  if (!goodNumbers(price, stock)) {
    return res.status(400).json({ message: "Use whole numbers, 0 or more" });
  }
  db.prepare("UPDATE products SET price = ?, stock = ? WHERE id = ?")
    .run(price, stock, req.params.id);
  res.json({ message: "Saved" });
});

app.post("/api/sales", employeeOnly, function (req, res) {
  const { items, payment } = req.body;
  if (payment !== "Cash" && payment !== "M-Pesa") {
    return res.status(400).json({ message: "Choose a payment method" });
  }
  const find = db.prepare("SELECT * FROM products WHERE id = ?");
  const reduce = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
  const record = db.prepare(
    "INSERT INTO sales (product_id, quantity, amount, employee, payment, receipt) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const receipt = {
    number: "R" + Date.now(),
    date: new Date().toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }),
    employee: req.session.employee,
    payment: payment,
    lines: [],
    total: 0
  };
  db.exec("BEGIN");
  try {
    items.forEach(function (item) {
      const product = find.get(item.id);
      const q = item.quantity;
      if (!product || !Number.isInteger(q) || q < 1 || q > product.stock) {
        throw new Error("Invalid quantity or not enough stock");
      }
      const amount = q * product.price;
      reduce.run(q, product.id);
      record.run(product.id, q, amount, receipt.employee, payment, receipt.number);
      receipt.lines.push({ name: product.name, quantity: q, amount: amount });
      receipt.total += amount;
    });
    db.exec("COMMIT");
    res.json({ message: "Sale recorded", receipt: receipt });
  } catch (error) {
    db.exec("ROLLBACK");
    res.status(400).json({ message: error.message });
  }
});

app.get("/api/sales", ownerOnly, function (req, res) {
  res.json(db.prepare(`
    SELECT products.name, sales.quantity, sales.amount, sales.employee, sales.payment, sales.receipt, sales.voided
    FROM sales JOIN products ON products.id = sales.product_id
    WHERE date(sales.created_at, '+3 hours') = date('now', '+3 hours')
  `).all());
});
app.post("/api/void", ownerOnly, function (req, res) {
  const receipt = String(req.body.receipt);
  const rows = db.prepare("SELECT * FROM sales WHERE receipt = ? AND voided IS NULL").all(receipt);
  if (rows.length === 0) {
    return res.status(400).json({ message: "Nothing to void" });
  }
  const restore = db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?");
  db.exec("BEGIN");
  try {
    rows.forEach(function (row) {
      restore.run(row.quantity, row.product_id);
    });
    db.prepare("UPDATE sales SET voided = CURRENT_TIMESTAMP WHERE receipt = ?").run(receipt);
    db.exec("COMMIT");
    res.json({ message: "Sale voided and stock returned" });
  } catch (error) {
    db.exec("ROLLBACK");
    res.status(400).json({ message: error.message });
  }
});
require("./history")(app, ownerOnly);
app.listen(process.env.PORT || 3000, function (error) {
  if (error) throw error;
  console.log("Server running at http://localhost:3000");
});